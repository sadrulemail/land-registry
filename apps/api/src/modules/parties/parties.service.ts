import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, type EntityManager, Repository } from 'typeorm';
import type { AuthUser } from '../../common/auth/auth-user';
import { identityIndex, partyReference } from '../../common/crypto';
import { escapeLike, lockRow } from '../../common/db';
import { conflict, forbidden, notFound, unprocessable } from '../../common/http-errors';
import { type Page, toPage } from '../../common/pagination.dto';
import { actorOf, type RequestContext } from '../../common/request-context';
import type { Env } from '../../config/env';
import { AuditService } from '../audit/audit.service';
import { Parcel } from '../parcels/parcel.entity';
import { Transfer, TransferStatus } from '../transfers/transfer.entity';
import type { CreatePartyDto, PartyListQueryDto } from './parties.dto';
import { canSeeContactDetails, type PartyView, toPartyView } from './parties.views';
import { Party, PartyIdType, PartyKind } from './party.entity';

const PERSONAL_ID_TYPES: readonly PartyIdType[] = [
  PartyIdType.Nid,
  PartyIdType.BirthRegistration,
  PartyIdType.Passport,
];

/** Identity details that do not fit the kind of party: a company has no father, a person no RJSC number. */
export function partyIdentityProblem(dto: CreatePartyDto): { code: string; message: string } | null {
  const person = dto.kind === PartyKind.Person;
  if (!person && dto.guardianName !== undefined) {
    return {
      code: 'GUARDIAN_FOR_PEOPLE_ONLY',
      message: "A father's, mother's or husband's name can be given for a person only.",
    };
  }
  if (!person && dto.idType !== undefined && PERSONAL_ID_TYPES.includes(dto.idType)) {
    return {
      code: 'PERSONAL_ID_FOR_PEOPLE_ONLY',
      message: 'An NID, birth registration or passport number identifies a person, not an organisation.',
    };
  }
  if (person && dto.idType === PartyIdType.CompanyRegistration) {
    return {
      code: 'COMPANY_ID_FOR_ORGANISATIONS',
      message: 'A company registration number identifies an organisation, not a person.',
    };
  }
  return null;
}

/** Postgres unique_violation on the identity index: another request recorded the same number first. */
function isDuplicateIdentity(error: unknown): boolean {
  const driverError = error as { code?: string; constraint?: string };
  return driverError.code === '23505' && driverError.constraint === 'parties_id_number_index_key';
}

@Injectable()
export class PartiesService {
  private readonly pepper: string;

  constructor(
    @InjectRepository(Party) private readonly parties: Repository<Party>,
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
    config: ConfigService<Env, true>,
  ) {
    this.pepper = config.get('PARTY_REF_PEPPER', { infer: true });
  }

  async create(dto: CreatePartyDto, context: RequestContext): Promise<PartyView> {
    const problem = partyIdentityProblem(dto);
    if (problem) throw unprocessable(problem.code, problem.message);
    const idNumberIndex =
      dto.idType && dto.idNumber ? identityIndex(this.pepper, dto.idType, dto.idNumber) : null;
    if (idNumberIndex && (await this.parties.existsBy({ idNumberIndex }))) throw duplicateIdentity();

    const id = randomUUID();
    const party = await this.dataSource
      .transaction(async (manager) => {
        const created = await manager.save(
          manager.create(Party, {
            id,
            kind: dto.kind,
            displayName: dto.displayName,
            nameBn: dto.nameBn ?? null,
            guardianName: dto.guardianName ?? null,
            guardianRelation: dto.guardianRelation ?? null,
            idType: dto.idType ?? null,
            idNumber: dto.idNumber ?? null,
            idNumberIndex,
            tin: dto.tin ?? null,
            phone: dto.phone ?? null,
            postalAddress: dto.postalAddress ?? null,
            contactEmail: dto.contactEmail ?? null,
            ref: partyReference(this.pepper, id),
            erasedAt: null,
            createdById: context.user.id,
          }),
        );
        // Only the kind and which identifiers exist: the audit log is permanent and holds no personal data.
        await this.audit.record(
          manager,
          {
            action: 'PARTY_CREATED',
            entityType: 'PARTY',
            entityId: id,
            details: { kind: dto.kind, idType: dto.idType ?? null },
          },
          actorOf(context),
        );
        return created;
      })
      .catch((error: unknown) => {
        throw isDuplicateIdentity(error) ? duplicateIdentity() : error;
      });
    return toPartyView(party, context.user.role);
  }

  async list(query: PartyListQueryDto, viewer: AuthUser): Promise<Page<PartyView>> {
    const builder = this.parties
      .createQueryBuilder('party')
      .orderBy('party.displayName', 'ASC', 'NULLS LAST')
      .addOrderBy('party.createdAt', 'ASC')
      .skip(query.skip)
      .take(query.pageSize);
    if (query.search) {
      builder.andWhere('(party.displayName ILIKE :search OR party.nameBn ILIKE :search)', {
        search: `%${escapeLike(query.search)}%`,
      });
    }
    if (query.kind) builder.andWhere('party.kind = :kind', { kind: query.kind });
    const idNumber = query.idNumber;
    if (idNumber) {
      if (!canSeeContactDetails(viewer.role)) {
        throw forbidden('IDENTITY_SEARCH_NOT_ALLOWED', 'Your role cannot search parties by identity number.');
      }
      const indexes = Object.values(PartyIdType).map((type) => identityIndex(this.pepper, type, idNumber));
      builder.andWhere('party.idNumberIndex IN (:...indexes)', { indexes });
    }
    const [parties, total] = await builder.getManyAndCount();
    return toPage(
      parties.map((party) => toPartyView(party, viewer.role)),
      total,
      query,
    );
  }

  async get(id: string, viewer: AuthUser): Promise<PartyView> {
    const party = await this.parties.findOneBy({ id });
    if (!party) throw notFound('The party');
    return toPartyView(party, viewer.role);
  }

  /** The party, refusing erased ones: new records cannot be made against someone who has been erased. */
  async requireActive(id: string, manager: EntityManager = this.dataSource.manager): Promise<Party> {
    const party = await manager.findOneBy(Party, { id });
    if (!party) throw notFound('The party');
    if (party.erasedAt) throw conflict('PARTY_ERASED', 'This party has been erased and cannot be used.');
    return party;
  }

  /**
   * Clears a party's personal data. Their pseudonymous ledger reference stays, so ownership history is
   * kept without identifying anyone. Refused while the party owns a parcel or is in a pending transfer.
   */
  async erase(id: string, context: RequestContext): Promise<PartyView> {
    const party = await this.dataSource.transaction(async (manager) => {
      if (!(await lockRow(manager, 'parties', id))) throw notFound('The party');
      const current = await manager.findOneByOrFail(Party, { id });
      if (current.erasedAt) throw conflict('PARTY_ALREADY_ERASED', 'This party has already been erased.');

      const ownsParcel = await manager.existsBy(Parcel, { currentOwnerId: id });
      const inPendingTransfer = await manager.exists(Transfer, {
        where: [
          { fromPartyId: id, status: TransferStatus.Pending },
          { toPartyId: id, status: TransferStatus.Pending },
        ],
      });
      if (ownsParcel || inPendingTransfer) {
        throw conflict(
          'PARTY_IN_USE',
          'This party currently owns a parcel or is part of a pending transfer, so the registry must keep their details.',
        );
      }

      const erasedAt = new Date();
      const cleared = {
        displayName: null,
        nameBn: null,
        guardianName: null,
        guardianRelation: null,
        idType: null,
        idNumber: null,
        idNumberIndex: null,
        tin: null,
        phone: null,
        postalAddress: null,
        contactEmail: null,
      };
      await manager.update(Party, { id }, { ...cleared, erasedAt });
      await this.audit.record(
        manager,
        { action: 'PARTY_ERASED', entityType: 'PARTY', entityId: id },
        actorOf(context),
      );
      return { ...current, ...cleared, erasedAt };
    });
    return toPartyView(party, context.user.role);
  }
}

function duplicateIdentity() {
  return conflict(
    'DUPLICATE_IDENTITY',
    'A party with this identity number is already recorded. Search for them instead of adding them again.',
  );
}

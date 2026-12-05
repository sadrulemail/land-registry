import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, type EntityManager, Repository } from 'typeorm';
import type { AuthUser } from '../../common/auth/auth-user';
import { partyReference } from '../../common/crypto';
import { escapeLike, lockRow } from '../../common/db';
import { conflict, notFound } from '../../common/http-errors';
import { type Page, toPage } from '../../common/pagination.dto';
import { actorOf, type RequestContext } from '../../common/request-context';
import type { Env } from '../../config/env';
import { AuditService } from '../audit/audit.service';
import { Parcel } from '../parcels/parcel.entity';
import { Transfer, TransferStatus } from '../transfers/transfer.entity';
import type { CreatePartyDto, PartyListQueryDto } from './parties.dto';
import { type PartyView, toPartyView } from './parties.views';
import { Party } from './party.entity';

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
    const id = randomUUID();
    const party = await this.dataSource.transaction(async (manager) => {
      const created = await manager.save(
        manager.create(Party, {
          id,
          kind: dto.kind,
          displayName: dto.displayName,
          contactEmail: dto.contactEmail ?? null,
          ref: partyReference(this.pepper, id),
          erasedAt: null,
          createdById: context.user.id,
        }),
      );
      await this.audit.record(
        manager,
        { action: 'PARTY_CREATED', entityType: 'PARTY', entityId: id, details: { kind: dto.kind } },
        actorOf(context),
      );
      return created;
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
      builder.andWhere('party.displayName ILIKE :search', { search: `%${escapeLike(query.search)}%` });
    }
    if (query.kind) builder.andWhere('party.kind = :kind', { kind: query.kind });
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
      await manager.update(Party, { id }, { displayName: null, contactEmail: null, erasedAt });
      await this.audit.record(
        manager,
        { action: 'PARTY_ERASED', entityType: 'PARTY', entityId: id },
        actorOf(context),
      );
      return { ...current, displayName: null, contactEmail: null, erasedAt };
    });
    return toPartyView(party, context.user.role);
  }
}

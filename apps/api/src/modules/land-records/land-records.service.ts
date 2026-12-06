import { type DocumentType, LEGAL_NOTICE } from '@landreg/contracts';
import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, type EntityManager, IsNull, Repository } from 'typeorm';
import type { AuthUser } from '../../common/auth/auth-user';
import { asBytes32 } from '../../common/crypto';
import { lockRow } from '../../common/db';
import { conflict, notFound, unprocessable } from '../../common/http-errors';
import { persistAfterLedger, requireSigner } from '../../common/ledger-write';
import { actorOf, type RequestContext } from '../../common/request-context';
import { todayIso } from '../../common/validation';
import { AuditService } from '../audit/audit.service';
import { ChainService } from '../chain/chain.service';
import { toDocumentView } from '../documents/documents.views';
import { RegistryDocument } from '../documents/registry-document.entity';
import { OwnershipRecord } from '../parcels/ownership-record.entity';
import { parcelMetadataHash } from '../parcels/parcel-metadata';
import { Parcel } from '../parcels/parcel.entity';
import { ParcelsService } from '../parcels/parcels.service';
import { PartiesService } from '../parties/parties.service';
import { Transfer, TransferStatus } from '../transfers/transfer.entity';
import { Encumbrance } from './encumbrance.entity';
import {
  BLOCKS_TRANSFER_BY_DEFAULT,
  dueDiligenceFindings,
  dueDiligenceVerdict,
  fiscalYearOf,
  landTaxStatus,
  MutationStatus,
} from './land-record-status';
import type {
  ApplyMutationDto,
  ApproveMutationDto,
  RecordEncumbranceDto,
  RecordLandTaxDto,
  RejectMutationDto,
  ReleaseEncumbranceDto,
  VoidLandTaxDto,
} from './land-records.dto';
import {
  type ChainOfTitleEntryView,
  type DueDiligenceReportView,
  type EncumbranceView,
  type LandTaxPaymentView,
  type LandTaxView,
  type MutationView,
  toEncumbranceView,
  toLandTaxPaymentView,
  toMutationView,
} from './land-records.views';
import { LandTaxPayment } from './land-tax-payment.entity';
import { Mutation } from './mutation.entity';

/** Postgres unique_violation on the named index or constraint. */
function isUniqueViolation(error: unknown, constraint: string): boolean {
  const driverError = error as { code?: string; constraint?: string };
  return driverError.code === '23505' && driverError.constraint === constraint;
}

function notInFuture(date: string, what: string): void {
  if (date > todayIso()) throw unprocessable('DATE_IN_FUTURE', `${what} cannot be in the future.`);
}

/**
 * The Bangladeshi land records kept beside each parcel: mutation (namjari) cases, land development tax
 * receipts and encumbrances, and the due-diligence report that brings everything together. Every change is
 * written with an audit entry in the same transaction; the audit log is checkpointed on the ledger.
 */
@Injectable()
export class LandRecordsService {
  private readonly logger = new Logger(LandRecordsService.name);

  constructor(
    @InjectRepository(Mutation) private readonly mutations: Repository<Mutation>,
    @InjectRepository(LandTaxPayment) private readonly payments: Repository<LandTaxPayment>,
    @InjectRepository(Encumbrance) private readonly encumbrances: Repository<Encumbrance>,
    @InjectRepository(RegistryDocument) private readonly documents: Repository<RegistryDocument>,
    @InjectRepository(Transfer) private readonly transfers: Repository<Transfer>,
    private readonly dataSource: DataSource,
    private readonly chain: ChainService,
    private readonly audit: AuditService,
    private readonly parcels: ParcelsService,
    private readonly parties: PartiesService,
  ) {}

  /* ── Mutation (namjari) ───────────────────────────────────────────────────────────────────────────── */

  async listMutations(parcelId: string): Promise<MutationView[]> {
    await this.requireParcel(parcelId);
    const mutations = await this.mutations.find({
      where: { parcelId },
      order: { appliedOn: 'DESC', createdAt: 'DESC' },
    });
    return mutations.map(toMutationView);
  }

  /** Records the current owner's application to be entered in the khatian. */
  async applyMutation(
    parcelId: string,
    dto: ApplyMutationDto,
    context: RequestContext,
  ): Promise<MutationView> {
    notInFuture(dto.appliedOn, 'The application date');
    const id = await this.dataSource
      .transaction(async (manager) => {
        if (!(await lockRow(manager, 'parcels', parcelId))) throw notFound('The parcel');
        const parcel = await manager.findOneByOrFail(Parcel, { id: parcelId });
        const current = await manager.findOneByOrFail(OwnershipRecord, { parcelId, supersededAt: IsNull() });
        if (dto.appliedOn < current.effectiveFrom) {
          throw unprocessable(
            'MUTATION_BEFORE_OWNERSHIP',
            `The application date is before the current owner's title began (${current.effectiveFrom}).`,
          );
        }
        if (await manager.existsBy(Mutation, { parcelId, status: MutationStatus.Applied })) {
          throw mutationAlreadyOpen();
        }
        const owner = await this.parties.requireActive(parcel.currentOwnerId, manager);
        const created = await manager.save(
          manager.create(Mutation, {
            parcelId,
            partyId: owner.id,
            transferId: current.transferId,
            caseNumber: dto.caseNumber,
            office: dto.office,
            appliedOn: dto.appliedOn,
            status: MutationStatus.Applied,
            decidedOn: null,
            newKhatianNumber: null,
            dcrNumber: null,
            decisionNote: null,
            decidedTxHash: null,
            recordedById: context.user.id,
            decidedById: null,
          }),
        );
        await this.audit.record(
          manager,
          {
            action: 'MUTATION_APPLIED',
            entityType: 'MUTATION',
            entityId: created.id,
            details: {
              parcelId,
              partyId: owner.id,
              transferId: current.transferId,
              caseNumber: dto.caseNumber,
              office: dto.office,
              appliedOn: dto.appliedOn,
            },
          },
          actorOf(context),
        );
        return created.id;
      })
      .catch((error: unknown) => {
        throw isUniqueViolation(error, 'mutations_one_open_per_parcel') ? mutationAlreadyOpen() : error;
      });
    return this.getMutation(id);
  }

  /**
   * Approves a mutation: the khatian now names the owner. The parcel's khatian number changes, so its
   * fingerprint is re-anchored on the ledger with the registrar's key.
   */
  async approveMutation(id: string, dto: ApproveMutationDto, context: RequestContext): Promise<MutationView> {
    const signer = requireSigner(context.user);
    notInFuture(dto.decidedOn, 'The decision date');
    await this.dataSource.transaction(async (manager) => {
      const mutation = await this.lockOpenMutation(manager, id, dto.decidedOn);
      if (!(await lockRow(manager, 'parcels', mutation.parcelId))) throw notFound('The parcel');
      const parcel = await manager.findOneByOrFail(Parcel, { id: mutation.parcelId });
      if (parcel.currentOwnerId !== mutation.partyId) {
        throw unprocessable(
          'MUTATION_PARTY_NOT_OWNER',
          "The applicant no longer owns this parcel. Reject this case and record the new owner's application.",
        );
      }

      const khatianChanges = dto.newKhatianNumber !== parcel.khatianNumber;
      const metadataHash = khatianChanges
        ? parcelMetadataHash({ ...parcel, khatianNumber: dto.newKhatianNumber })
        : parcel.metadataHash;
      const receipt = khatianChanges
        ? await this.chain.updateParcelMetadata(
            signer.ref,
            asBytes32(parcel.onchainId),
            asBytes32(metadataHash),
          )
        : null;

      const persist = async (): Promise<void> => {
        await manager.update(
          Mutation,
          { id },
          {
            status: MutationStatus.Approved,
            decidedOn: dto.decidedOn,
            newKhatianNumber: dto.newKhatianNumber,
            dcrNumber: dto.dcrNumber ?? null,
            decisionNote: dto.note || null,
            decidedTxHash: receipt?.txHash ?? null,
            decidedById: context.user.id,
          },
        );
        if (khatianChanges) {
          await manager.update(
            Parcel,
            { id: parcel.id },
            { khatianNumber: dto.newKhatianNumber, metadataHash },
          );
        }
        await this.audit.record(
          manager,
          {
            action: 'MUTATION_APPROVED',
            entityType: 'MUTATION',
            entityId: id,
            details: {
              parcelId: parcel.id,
              partyId: mutation.partyId,
              caseNumber: mutation.caseNumber,
              decidedOn: dto.decidedOn,
              previousKhatianNumber: parcel.khatianNumber,
              newKhatianNumber: dto.newKhatianNumber,
              dcrNumber: dto.dcrNumber ?? null,
              metadataHash,
              txHash: receipt?.txHash ?? null,
            },
          },
          actorOf(context),
        );
      };
      await (receipt ? persistAfterLedger(this.logger, receipt.txHash, persist) : persist());
    });
    return this.getMutation(id);
  }

  async rejectMutation(id: string, dto: RejectMutationDto, context: RequestContext): Promise<MutationView> {
    notInFuture(dto.decidedOn, 'The decision date');
    await this.dataSource.transaction(async (manager) => {
      const mutation = await this.lockOpenMutation(manager, id, dto.decidedOn);
      await manager.update(
        Mutation,
        { id },
        {
          status: MutationStatus.Rejected,
          decidedOn: dto.decidedOn,
          decisionNote: dto.note || null,
          decidedById: context.user.id,
        },
      );
      // The note stays on the case only: it may name people, and the audit log is permanent.
      await this.audit.record(
        manager,
        {
          action: 'MUTATION_REJECTED',
          entityType: 'MUTATION',
          entityId: id,
          details: { parcelId: mutation.parcelId, caseNumber: mutation.caseNumber, decidedOn: dto.decidedOn },
        },
        actorOf(context),
      );
    });
    return this.getMutation(id);
  }

  private async getMutation(id: string): Promise<MutationView> {
    const mutation = await this.mutations.findOneBy({ id });
    if (!mutation) throw notFound('The mutation case');
    return toMutationView(mutation);
  }

  private async lockOpenMutation(manager: EntityManager, id: string, decidedOn: string): Promise<Mutation> {
    if (!(await lockRow(manager, 'mutations', id))) throw notFound('The mutation case');
    const mutation = await manager.findOneByOrFail(Mutation, { id });
    if (mutation.status !== MutationStatus.Applied) {
      throw conflict('MUTATION_NOT_OPEN', 'This mutation case has already been decided.');
    }
    if (decidedOn < mutation.appliedOn) {
      throw unprocessable(
        'DECISION_BEFORE_APPLICATION',
        `The decision date is before the application date (${mutation.appliedOn}).`,
      );
    }
    return mutation;
  }

  /* ── Land development tax ─────────────────────────────────────────────────────────────────────────── */

  async landTax(parcelId: string): Promise<LandTaxView> {
    await this.requireParcel(parcelId);
    const payments = await this.payments.find({
      where: { parcelId },
      order: { fiscalYear: 'DESC', createdAt: 'DESC' },
    });
    const covered = payments
      .filter((payment) => payment.voidedAt === null)
      .map((payment) => payment.fiscalYear);
    return { status: landTaxStatus(covered, todayIso()), payments: payments.map(toLandTaxPaymentView) };
  }

  /** Records a land development tax receipt (dakhila), or an exemption, for one fiscal year. */
  async recordLandTax(
    parcelId: string,
    dto: RecordLandTaxDto,
    context: RequestContext,
  ): Promise<LandTaxPaymentView> {
    await this.requireParcel(parcelId);
    notInFuture(dto.paidOn, 'The payment date');
    if (dto.fiscalYear > fiscalYearOf(dto.paidOn)) {
      throw unprocessable(
        'PAID_BEFORE_FISCAL_YEAR',
        'The payment date is before the fiscal year it pays for began (1 July).',
      );
    }
    const exempt = dto.exempt ?? false;
    if (exempt && dto.amount !== 0) {
      throw unprocessable('EXEMPT_WITH_AMOUNT', 'An exemption records an amount of zero.');
    }
    if (!exempt && dto.amount <= 0) {
      throw unprocessable('AMOUNT_REQUIRED', 'Give the amount paid, or record an exemption.');
    }
    if (!exempt && !dto.receiptNumber) {
      throw unprocessable('RECEIPT_REQUIRED', 'Give the receipt (dakhila) number.');
    }
    if (dto.documentId) await this.requireParcelDocument(parcelId, dto.documentId, ['LAND_TAX_RECEIPT']);

    const payment = await this.dataSource
      .transaction(async (manager) => {
        if (
          await manager.existsBy(LandTaxPayment, { parcelId, fiscalYear: dto.fiscalYear, voidedAt: IsNull() })
        ) {
          throw landTaxYearRecorded();
        }
        const created = await manager.save(
          manager.create(LandTaxPayment, {
            parcelId,
            fiscalYear: dto.fiscalYear,
            amount: dto.amount,
            exempt,
            receiptNumber: dto.receiptNumber ?? null,
            paidOn: dto.paidOn,
            documentId: dto.documentId ?? null,
            recordedById: context.user.id,
            voidedAt: null,
            voidedById: null,
            voidReason: null,
          }),
        );
        await this.audit.record(
          manager,
          {
            action: 'LAND_TAX_RECORDED',
            entityType: 'LAND_TAX',
            entityId: created.id,
            details: {
              parcelId,
              fiscalYear: dto.fiscalYear,
              amount: dto.amount,
              exempt,
              receiptNumber: dto.receiptNumber ?? null,
              paidOn: dto.paidOn,
              documentId: dto.documentId ?? null,
            },
          },
          actorOf(context),
        );
        return created;
      })
      .catch((error: unknown) => {
        throw isUniqueViolation(error, 'land_tax_one_valid_per_year') ? landTaxYearRecorded() : error;
      });
    return toLandTaxPaymentView(payment);
  }

  /** Voids a mistaken record. It stays visible, with the reason, so the history is never rewritten. */
  async voidLandTax(id: string, dto: VoidLandTaxDto, context: RequestContext): Promise<LandTaxPaymentView> {
    return this.dataSource.transaction(async (manager) => {
      if (!(await lockRow(manager, 'land_tax_payments', id))) throw notFound('The land tax record');
      const payment = await manager.findOneByOrFail(LandTaxPayment, { id });
      if (payment.voidedAt) throw conflict('ALREADY_VOIDED', 'This record has already been voided.');
      const voidedAt = new Date();
      await manager.update(
        LandTaxPayment,
        { id },
        { voidedAt, voidedById: context.user.id, voidReason: dto.reason },
      );
      await this.audit.record(
        manager,
        {
          action: 'LAND_TAX_VOIDED',
          entityType: 'LAND_TAX',
          entityId: id,
          details: { parcelId: payment.parcelId, fiscalYear: payment.fiscalYear },
        },
        actorOf(context),
      );
      return toLandTaxPaymentView({
        ...payment,
        voidedAt,
        voidedById: context.user.id,
        voidReason: dto.reason,
      });
    });
  }

  /* ── Encumbrances ─────────────────────────────────────────────────────────────────────────────────── */

  async listEncumbrances(parcelId: string): Promise<EncumbranceView[]> {
    await this.requireParcel(parcelId);
    const encumbrances = await this.encumbrances.find({
      where: { parcelId },
      order: { effectiveFrom: 'DESC', createdAt: 'DESC' },
    });
    return encumbrances.map(toEncumbranceView);
  }

  /**
   * Records a mortgage, order or claim. The parcel row is locked, so a transfer being approved at the same
   * moment either completes first or sees this encumbrance.
   */
  async recordEncumbrance(
    parcelId: string,
    dto: RecordEncumbranceDto,
    context: RequestContext,
  ): Promise<EncumbranceView> {
    notInFuture(dto.effectiveFrom, 'The start date');
    const blocksTransfer = dto.blocksTransfer ?? BLOCKS_TRANSFER_BY_DEFAULT[dto.kind];
    const encumbrance = await this.dataSource.transaction(async (manager) => {
      if (!(await lockRow(manager, 'parcels', parcelId))) throw notFound('The parcel');
      if (dto.documentId) await this.requireParcelDocument(parcelId, dto.documentId, null, manager);
      const created = await manager.save(
        manager.create(Encumbrance, {
          parcelId,
          kind: dto.kind,
          blocksTransfer,
          reference: dto.reference,
          authority: dto.authority,
          details: dto.details || null,
          effectiveFrom: dto.effectiveFrom,
          documentId: dto.documentId ?? null,
          recordedById: context.user.id,
          releasedOn: null,
          releaseReference: null,
          releaseDocumentId: null,
          releasedById: null,
          releasedAt: null,
        }),
      );
      // Free-text details stay on the record only: they may name people.
      await this.audit.record(
        manager,
        {
          action: 'ENCUMBRANCE_RECORDED',
          entityType: 'ENCUMBRANCE',
          entityId: created.id,
          details: {
            parcelId,
            kind: dto.kind,
            blocksTransfer,
            reference: dto.reference,
            authority: dto.authority,
            effectiveFrom: dto.effectiveFrom,
            documentId: dto.documentId ?? null,
          },
        },
        actorOf(context),
      );
      return created;
    });
    return toEncumbranceView(encumbrance);
  }

  async releaseEncumbrance(
    id: string,
    dto: ReleaseEncumbranceDto,
    context: RequestContext,
  ): Promise<EncumbranceView> {
    notInFuture(dto.releasedOn, 'The release date');
    const encumbrance = await this.dataSource.transaction(async (manager) => {
      if (!(await lockRow(manager, 'encumbrances', id))) throw notFound('The encumbrance');
      const current = await manager.findOneByOrFail(Encumbrance, { id });
      if (current.releasedAt)
        throw conflict('ALREADY_RELEASED', 'This encumbrance has already been released.');
      if (dto.releasedOn < current.effectiveFrom) {
        throw unprocessable(
          'RELEASE_BEFORE_START',
          `The release date is before the encumbrance began (${current.effectiveFrom}).`,
        );
      }
      if (dto.releaseDocumentId) {
        await this.requireParcelDocument(current.parcelId, dto.releaseDocumentId, null, manager);
      }
      const release = {
        releasedOn: dto.releasedOn,
        releaseReference: dto.releaseReference ?? null,
        releaseDocumentId: dto.releaseDocumentId ?? null,
        releasedById: context.user.id,
        releasedAt: new Date(),
      };
      await manager.update(Encumbrance, { id }, release);
      await this.audit.record(
        manager,
        {
          action: 'ENCUMBRANCE_RELEASED',
          entityType: 'ENCUMBRANCE',
          entityId: id,
          details: {
            parcelId: current.parcelId,
            kind: current.kind,
            releasedOn: dto.releasedOn,
            releaseReference: release.releaseReference,
            releaseDocumentId: release.releaseDocumentId,
          },
        },
        actorOf(context),
      );
      return { ...current, ...release };
    });
    return toEncumbranceView(encumbrance);
  }

  /* ── Due diligence ────────────────────────────────────────────────────────────────────────────────── */

  /**
   * A title search in one call: particulars, owner, chain of title with every instrument, mutation, land
   * tax and encumbrance records, documents, a fresh integrity check against the ledger, and the findings a
   * buyer's lawyer must resolve.
   */
  async report(parcelId: string, viewer: AuthUser): Promise<DueDiligenceReportView> {
    const parcel = await this.parcels.get(parcelId);
    const [history, transfers, mutations, landTax, encumbrances, documents, owner, integrity] =
      await Promise.all([
        this.parcels.history(parcelId),
        this.transfers.find({ where: { parcelId, status: TransferStatus.Completed } }),
        this.listMutations(parcelId),
        this.landTax(parcelId),
        this.listEncumbrances(parcelId),
        this.documents.find({ where: { parcelId }, order: { createdAt: 'ASC' } }),
        this.parties.get(parcel.currentOwner.id, viewer),
        this.parcels.integrity(parcelId),
      ]);

    const transfersById = new Map(transfers.map((transfer) => [transfer.id, transfer]));
    const chainOfTitle: ChainOfTitleEntryView[] = history.map((record) => {
      const transfer = record.transferId ? transfersById.get(record.transferId) : undefined;
      return {
        party: record.party,
        source: record.source,
        effectiveFrom: record.effectiveFrom,
        effectiveTo: record.effectiveTo,
        transfer: transfer
          ? {
              id: transfer.id,
              instrumentType: transfer.instrumentType,
              instrumentNumber: transfer.instrumentNumber,
              instrumentYear: transfer.instrumentYear,
              issuingOffice: transfer.issuingOffice,
              consideration: transfer.consideration,
              currency: transfer.currency,
            }
          : null,
      };
    });

    const { records } = parcel;
    const findings = dueDiligenceFindings({
      integrityOk: integrity.ok,
      blockingEncumbrances: records.blockingEncumbrances,
      otherActiveEncumbrances: records.activeEncumbrances - records.blockingEncumbrances,
      pendingTransfer: parcel.pendingTransferId !== null,
      mutation: records.mutation,
      landTax: records.landTax,
      hasKhatianCopy: documents.some((document) => document.docType === 'KHATIAN'),
    });
    return {
      generatedAt: new Date(),
      verdict: dueDiligenceVerdict(findings),
      findings,
      parcel,
      owner,
      chainOfTitle,
      mutations,
      landTax,
      encumbrances,
      documents: documents.map(toDocumentView),
      integrity: {
        ok: integrity.ok,
        blockNumber: integrity.blockNumber,
        failedChecks: integrity.checks.filter((check) => !check.ok),
        documentsChecked: integrity.documents.length,
        documentsFailed: integrity.documents.filter((document) => !document.ok).length,
      },
      legalNotice: LEGAL_NOTICE,
    };
  }

  /* ── Helpers ──────────────────────────────────────────────────────────────────────────────────────── */

  private async requireParcel(parcelId: string): Promise<void> {
    if (!(await this.dataSource.manager.existsBy(Parcel, { id: parcelId }))) throw notFound('The parcel');
  }

  /** A document anchored to this parcel, of one of the given types when types are given. */
  private async requireParcelDocument(
    parcelId: string,
    documentId: string,
    types: readonly DocumentType[] | null,
    manager: EntityManager = this.dataSource.manager,
  ): Promise<RegistryDocument> {
    const document = await manager.findOneBy(RegistryDocument, { id: documentId });
    if (!document) throw notFound('The document');
    if (document.parcelId !== parcelId) {
      throw unprocessable(
        'DOCUMENT_FOR_OTHER_PARCEL',
        'The document is recorded against a different parcel.',
      );
    }
    if (types && !types.includes(document.docType)) {
      throw unprocessable('WRONG_DOCUMENT_TYPE', `The document must be recorded as ${types.join(' or ')}.`);
    }
    return document;
  }
}

function mutationAlreadyOpen() {
  return conflict(
    'MUTATION_ALREADY_OPEN',
    'This parcel already has an open mutation case. Record its decision first.',
  );
}

function landTaxYearRecorded() {
  return conflict(
    'LAND_TAX_YEAR_RECORDED',
    'Land tax for this fiscal year is already recorded. Void that record first if it is wrong.',
  );
}

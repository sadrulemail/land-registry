import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, type EntityManager, type FindOptionsWhere, IsNull, Repository } from 'typeorm';
import { asBytes32, asciiToBytes32, digestToBytes32 } from '../../common/crypto';
import { lockRow } from '../../common/db';
import { notFound, unprocessable } from '../../common/http-errors';
import { persistAfterLedger, requireSigner } from '../../common/ledger-write';
import { type Page, toPage } from '../../common/pagination.dto';
import { actorOf, type RequestContext } from '../../common/request-context';
import { todayIso } from '../../common/validation';
import { AuditService } from '../audit/audit.service';
import { ChainService, type LedgerReceipt } from '../chain/chain.service';
import { RegistryDocument } from '../documents/registry-document.entity';
import { Encumbrance } from '../land-records/encumbrance.entity';
import { OwnershipRecord, OwnershipSource } from '../parcels/ownership-record.entity';
import { Parcel } from '../parcels/parcel.entity';
import { PartiesService } from '../parties/parties.service';
import {
  approvalProblem,
  cancellationProblem,
  finalizationProblem,
  initiationProblem,
  type PolicyProblem,
} from './transfer-policy';
import { TransferApproval } from './transfer-approval.entity';
import { Transfer, TransferStatus } from './transfer.entity';
import type { CancelTransferDto, InitiateTransferDto, TransferListQueryDto } from './transfers.dto';
import { toTransferView, type TransferView } from './transfers.views';

const VIEW_RELATIONS = { parcel: true, deedDocument: true, initiatedBy: true, approvals: true } as const;

function refuse(problem: PolicyProblem | null): void {
  if (problem) throw unprocessable(problem.code, problem.message);
}

/** Whether an unreleased encumbrance marked as blocking transfers sits on the parcel. */
function hasBlockingEncumbrance(manager: EntityManager, parcelId: string): Promise<boolean> {
  return manager.existsBy(Encumbrance, { parcelId, blocksTransfer: true, releasedAt: IsNull() });
}

/**
 * Every state change follows one pattern: lock the row, check the rules, send the ledger transaction,
 * then write the database inside the same transaction. The lock keeps concurrent requests from
 * interleaving; the ledger stays authoritative if the final write fails (see persistAfterLedger).
 */
@Injectable()
export class TransfersService {
  private readonly logger = new Logger(TransfersService.name);

  constructor(
    @InjectRepository(Transfer) private readonly transfers: Repository<Transfer>,
    private readonly dataSource: DataSource,
    private readonly chain: ChainService,
    private readonly parties: PartiesService,
    private readonly audit: AuditService,
  ) {}

  async initiate(dto: InitiateTransferDto, context: RequestContext): Promise<TransferView> {
    const signer = requireSigner(context.user);
    const id = await this.dataSource.transaction(async (manager) => {
      if (!(await lockRow(manager, 'parcels', dto.parcelId))) throw notFound('The parcel');
      const parcel = await manager.findOneByOrFail(Parcel, { id: dto.parcelId });
      const toParty = await this.parties.requireActive(dto.toPartyId, manager);
      const deed = await manager.findOneBy(RegistryDocument, { id: dto.deedDocumentId });
      if (!deed) throw notFound('The deed');
      const current = await manager.findOneByOrFail(OwnershipRecord, {
        parcelId: parcel.id,
        supersededAt: IsNull(),
      });

      refuse(
        initiationProblem({
          parcelId: parcel.id,
          currentOwnerId: parcel.currentOwnerId,
          toPartyId: toParty.id,
          deed: { parcelId: deed.parcelId, docType: deed.docType },
          deedAlreadyUsed: await manager.existsBy(Transfer, {
            deedDocumentId: deed.id,
            status: TransferStatus.Completed,
          }),
          hasPendingTransfer: await manager.existsBy(Transfer, {
            parcelId: parcel.id,
            status: TransferStatus.Pending,
          }),
          blockingEncumbrance: await hasBlockingEncumbrance(manager, parcel.id),
          instrument: {
            type: dto.instrumentType,
            number: dto.instrumentNumber,
            year: dto.instrumentYear,
            office: dto.issuingOffice,
          },
          completionDate: dto.completionDate,
          ownedSince: current.effectiveFrom,
          today: todayIso(),
          consideration: dto.consideration,
          currency: dto.currency,
        }),
      );

      const approvalsRequired = await this.chain.requiredApprovals();
      const receipt = await this.chain.initiateTransfer(
        signer.ref,
        asBytes32(parcel.onchainId),
        asBytes32(toParty.ref),
        digestToBytes32(deed.sha256),
      );
      return persistAfterLedger(this.logger, receipt.txHash, async () => {
        const transfer = await manager.save(
          manager.create(Transfer, {
            parcelId: parcel.id,
            onchainId: receipt.transferId,
            fromPartyId: parcel.currentOwnerId,
            toPartyId: toParty.id,
            deedDocumentId: deed.id,
            instrumentType: dto.instrumentType,
            instrumentNumber: dto.instrumentNumber ?? null,
            instrumentYear: dto.instrumentYear ?? null,
            issuingOffice: dto.issuingOffice ?? null,
            status: TransferStatus.Pending,
            consideration: dto.consideration ?? null,
            currency: dto.currency ?? null,
            completionDate: dto.completionDate,
            approvalsRequired,
            initiatedById: context.user.id,
            initiatedTxHash: receipt.txHash,
            closingTxHash: null,
            cancelReason: null,
            cancelNote: null,
            closedAt: null,
          }),
        );
        await this.audit.record(
          manager,
          {
            action: 'TRANSFER_INITIATED',
            entityType: 'TRANSFER',
            entityId: transfer.id,
            details: {
              parcelId: parcel.id,
              onchainId: receipt.transferId,
              fromPartyId: parcel.currentOwnerId,
              toPartyId: toParty.id,
              deedSha256: deed.sha256,
              instrumentType: dto.instrumentType,
              instrumentNumber: dto.instrumentNumber ?? null,
              instrumentYear: dto.instrumentYear ?? null,
              issuingOffice: dto.issuingOffice ?? null,
              completionDate: dto.completionDate,
              txHash: receipt.txHash,
            },
          },
          actorOf(context),
        );
        return transfer.id;
      });
    });
    return this.get(id);
  }

  /** Records a registrar's approval; the approval that reaches the threshold moves title. */
  async approve(id: string, context: RequestContext): Promise<TransferView> {
    const signer = requireSigner(context.user);
    await this.dataSource.transaction(async (manager) => {
      const transfer = await this.lockForUpdate(manager, id);
      refuse(
        approvalProblem({
          status: transfer.status,
          blockingEncumbrance: await hasBlockingEncumbrance(manager, transfer.parcelId),
          initiatorAddress: transfer.initiatedBy.signerAddress,
          approverAddress: signer.address,
          approvedBy: transfer.approvals.map((approval) => approval.approverAddress),
        }),
      );

      const receipt = await this.chain.approveTransfer(signer.ref, transfer.onchainId);
      await persistAfterLedger(this.logger, receipt.txHash, async () => {
        await manager.insert(TransferApproval, {
          transferId: id,
          approverId: context.user.id,
          approverAddress: signer.address,
          txHash: receipt.txHash,
        });
        await this.audit.record(
          manager,
          {
            action: 'TRANSFER_APPROVED',
            entityType: 'TRANSFER',
            entityId: id,
            details: {
              approvals: receipt.approvals,
              required: transfer.approvalsRequired,
              txHash: receipt.txHash,
            },
          },
          actorOf(context),
        );
        if (receipt.completed) await this.complete(manager, transfer, receipt, context);
      });
    });
    return this.get(id);
  }

  /** Completes a transfer that already has enough approvals, after the threshold was lowered. */
  async finalize(id: string, context: RequestContext): Promise<TransferView> {
    const signer = requireSigner(context.user);
    await this.dataSource.transaction(async (manager) => {
      const transfer = await this.lockForUpdate(manager, id);
      const required = await this.chain.requiredApprovals();
      refuse(
        finalizationProblem(
          transfer.status,
          transfer.approvals.length,
          required,
          await hasBlockingEncumbrance(manager, transfer.parcelId),
        ),
      );

      const receipt = await this.chain.finalizeTransfer(signer.ref, transfer.onchainId);
      await persistAfterLedger(this.logger, receipt.txHash, () =>
        this.complete(manager, transfer, receipt, context),
      );
    });
    return this.get(id);
  }

  async cancel(id: string, dto: CancelTransferDto, context: RequestContext): Promise<TransferView> {
    const signer = requireSigner(context.user);
    await this.dataSource.transaction(async (manager) => {
      const transfer = await this.lockForUpdate(manager, id);
      refuse(
        cancellationProblem({
          status: transfer.status,
          initiatorId: transfer.initiatedById,
          actorId: context.user.id,
          actorRole: context.user.role,
        }),
      );

      const receipt = await this.chain.cancelTransfer(
        signer.ref,
        transfer.onchainId,
        asciiToBytes32(dto.reason),
      );
      await persistAfterLedger(this.logger, receipt.txHash, async () => {
        await manager.update(
          Transfer,
          { id },
          {
            status: TransferStatus.Cancelled,
            cancelReason: dto.reason,
            cancelNote: dto.note || null,
            closingTxHash: receipt.txHash,
            closedAt: receipt.timestamp,
          },
        );
        // The free-text note stays on the transfer only: it may name people, and the audit log is permanent.
        await this.audit.record(
          manager,
          {
            action: 'TRANSFER_CANCELLED',
            entityType: 'TRANSFER',
            entityId: id,
            details: { reason: dto.reason, txHash: receipt.txHash },
          },
          actorOf(context),
        );
      });
    });
    return this.get(id);
  }

  async list(query: TransferListQueryDto): Promise<Page<TransferView>> {
    const where: FindOptionsWhere<Transfer> = {};
    if (query.status) where.status = query.status;
    if (query.parcelId) where.parcelId = query.parcelId;
    const [transfers, total] = await this.transfers.findAndCount({
      where,
      relations: VIEW_RELATIONS,
      order: { createdAt: 'DESC' },
      skip: query.skip,
      take: query.pageSize,
    });
    return toPage(transfers.map(toTransferView), total, query);
  }

  async get(id: string): Promise<TransferView> {
    const transfer = await this.transfers.findOne({ where: { id }, relations: VIEW_RELATIONS });
    if (!transfer) throw notFound('The transfer');
    return toTransferView(transfer);
  }

  /**
   * Locks the transfer, then its parcel: completing a transfer changes the parcel, and an encumbrance
   * recorded meanwhile (which locks the parcel too) must not slip in between the check and the write.
   * Every path that locks both takes the transfer first, so the order cannot deadlock.
   */
  private async lockForUpdate(manager: EntityManager, id: string): Promise<Transfer> {
    if (!(await lockRow(manager, 'transfers', id))) throw notFound('The transfer');
    const transfer = await manager.findOneOrFail(Transfer, {
      where: { id },
      relations: { initiatedBy: true, approvals: true },
    });
    await lockRow(manager, 'parcels', transfer.parcelId);
    return transfer;
  }

  /**
   * Moves title in the database to match the ledger: closes the seller's ownership period at the legal
   * completion date, opens the buyer's, and points the parcel at its new owner.
   */
  private async complete(
    manager: EntityManager,
    transfer: Transfer,
    receipt: LedgerReceipt,
    context: RequestContext,
  ): Promise<void> {
    // Close the current period first: a partial unique index allows one open period per parcel.
    await manager.update(
      OwnershipRecord,
      { parcelId: transfer.parcelId, supersededAt: IsNull() },
      { effectiveTo: transfer.completionDate, supersededAt: receipt.timestamp },
    );
    await manager.insert(OwnershipRecord, {
      parcelId: transfer.parcelId,
      partyId: transfer.toPartyId,
      source: OwnershipSource.Transfer,
      transferId: transfer.id,
      txHash: receipt.txHash,
      effectiveFrom: transfer.completionDate,
      effectiveTo: null,
      recordedAt: receipt.timestamp,
      supersededAt: null,
    });
    await manager.update(Parcel, { id: transfer.parcelId }, { currentOwnerId: transfer.toPartyId });
    await manager.update(
      Transfer,
      { id: transfer.id },
      { status: TransferStatus.Completed, closingTxHash: receipt.txHash, closedAt: receipt.timestamp },
    );
    await this.audit.record(
      manager,
      {
        action: 'TRANSFER_COMPLETED',
        entityType: 'TRANSFER',
        entityId: transfer.id,
        details: {
          parcelId: transfer.parcelId,
          fromPartyId: transfer.fromPartyId,
          toPartyId: transfer.toPartyId,
          completionDate: transfer.completionDate,
          txHash: receipt.txHash,
        },
      },
      actorOf(context),
    );
  }
}

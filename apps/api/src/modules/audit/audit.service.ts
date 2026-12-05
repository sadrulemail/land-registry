import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, type EntityManager, type FindOptionsWhere, MoreThan, Repository } from 'typeorm';
import type { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { bytes32ToDigest, digestToBytes32 } from '../../common/crypto';
import { ADVISORY_LOCK, advisoryLock } from '../../common/db';
import { conflict } from '../../common/http-errors';
import { persistAfterLedger, requireSigner } from '../../common/ledger-write';
import { type Page, toPage } from '../../common/pagination.dto';
import { type ActorContext, actorOf, type RequestContext } from '../../common/request-context';
import { ChainService } from '../chain/chain.service';
import { GENESIS_HASH, type AuditRecord, hashAuditRecord, verifyAuditSegment } from './audit-chain';
import { AuditCheckpoint } from './audit-checkpoint.entity';
import { AuditEntry } from './audit-entry.entity';
import type { AuditEvent } from './audit-events';
import type { AuditQueryDto } from './audit.dto';
import {
  type AuditCheckpointView,
  type AuditEntryView,
  type AuditVerificationView,
  type LedgerCheckpointView,
  toAuditCheckpointView,
  toAuditEntryView,
} from './audit.views';

const VERIFY_BATCH = 1_000;

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(
    @InjectRepository(AuditEntry) private readonly entries: Repository<AuditEntry>,
    @InjectRepository(AuditCheckpoint) private readonly checkpoints: Repository<AuditCheckpoint>,
    private readonly dataSource: DataSource,
    private readonly chain: ChainService,
  ) {}

  /**
   * Appends an entry inside the caller's transaction, so the entry exists exactly when the change it
   * describes does. The advisory lock is held until that transaction ends; call this after any ledger
   * write, never before, so the lock is not held while waiting for a block.
   */
  async record(manager: EntityManager, event: AuditEvent, actor: ActorContext): Promise<AuditEntry> {
    if (!manager.queryRunner?.isTransactionActive) {
      throw new Error('Audit entries must be written inside a transaction.');
    }
    await advisoryLock(manager, ADVISORY_LOCK.auditLog);
    const [previous] = await manager.find(AuditEntry, { order: { seq: 'DESC' }, take: 1 });
    const record: AuditRecord = {
      seq: (previous?.seq ?? 0) + 1,
      occurredAt: new Date(),
      actorUserId: actor.userId,
      actorEmail: actor.email,
      action: event.action,
      entityType: event.entityType,
      entityId: event.entityId,
      details: event.details ?? {},
      requestId: actor.requestId,
      ip: actor.ip,
      prevHash: previous?.hash ?? GENESIS_HASH,
    };
    const entry = manager.create(AuditEntry, { ...record, hash: hashAuditRecord(record) });
    // insert, never save: an entry is written once and the table rejects updates.
    await manager.insert(AuditEntry, entry as QueryDeepPartialEntity<AuditEntry>);
    return entry;
  }

  async list(query: AuditQueryDto): Promise<Page<AuditEntryView>> {
    const where: FindOptionsWhere<AuditEntry> = {};
    if (query.entityType) where.entityType = query.entityType;
    if (query.entityId) where.entityId = query.entityId;
    if (query.action) where.action = query.action;
    const [entries, total] = await this.entries.findAndCount({
      where,
      order: { seq: 'DESC' },
      skip: query.skip,
      take: query.pageSize,
    });
    return toPage(entries.map(toAuditEntryView), total, query);
  }

  /**
   * Re-hashes the whole log in order, then checks that the entry the ledger's latest checkpoint names
   * still has the hash anchored there. The second check catches a log rewritten wholesale with fresh
   * hashes, which a hash chain alone cannot.
   */
  async verify(): Promise<AuditVerificationView> {
    const checkedAt = new Date();
    let previous = { seq: 0, hash: GENESIS_HASH };
    for (;;) {
      const batch = await this.entries.find({
        where: { seq: MoreThan(previous.seq) },
        order: { seq: 'ASC' },
        take: VERIFY_BATCH,
      });
      if (batch.length === 0) break;
      const result = verifyAuditSegment(batch, previous);
      if (!result.ok) {
        return this.failed(checkedAt, previous, { seq: result.seq, reason: result.reason }, null);
      }
      previous = { seq: result.lastSeq, hash: result.head };
    }

    const onchain = await this.chain.latestCheckpoint();
    if (!onchain) {
      return {
        ok: true,
        checkedAt,
        entryCount: previous.seq,
        head: previous.hash,
        problem: null,
        ledgerCheckpoint: null,
      };
    }
    const anchored = await this.entries.findOneBy({ seq: onchain.entryCount });
    const ledgerCheckpoint: LedgerCheckpointView = {
      index: onchain.index,
      entryCount: onchain.entryCount,
      headHash: bytes32ToDigest(onchain.headHash),
      recordedAt: onchain.recordedAt,
      matches: anchored !== null && anchored.hash === bytes32ToDigest(onchain.headHash),
    };
    if (!ledgerCheckpoint.matches) {
      const reason = anchored
        ? `Entry ${onchain.entryCount} no longer has the hash anchored on the ledger.`
        : `Entry ${onchain.entryCount}, anchored on the ledger, is missing from the log.`;
      return this.failed(checkedAt, previous, { seq: onchain.entryCount, reason }, ledgerCheckpoint);
    }
    return {
      ok: true,
      checkedAt,
      entryCount: previous.seq,
      head: previous.hash,
      problem: null,
      ledgerCheckpoint,
    };
  }

  async listCheckpoints(): Promise<AuditCheckpointView[]> {
    const checkpoints = await this.checkpoints.find({ order: { entrySeq: 'DESC' }, take: 50 });
    return checkpoints.map(toAuditCheckpointView);
  }

  /** Anchors the current head of the log on the ledger. */
  async recordCheckpoint(context: RequestContext): Promise<AuditCheckpointView> {
    const signer = requireSigner(context.user);
    const [head] = await this.entries.find({ order: { seq: 'DESC' }, take: 1 });
    if (!head) throw conflict('AUDIT_LOG_EMPTY', 'The audit log has no entries yet.');
    const [last] = await this.checkpoints.find({ order: { entrySeq: 'DESC' }, take: 1 });
    if (last && last.entrySeq >= head.seq) {
      throw conflict('NOTHING_TO_CHECKPOINT', 'There are no new audit entries since the last checkpoint.');
    }

    const receipt = await this.chain.recordAuditCheckpoint(signer.ref, digestToBytes32(head.hash), head.seq);
    const checkpoint = await persistAfterLedger(this.logger, receipt.txHash, () =>
      this.dataSource.transaction(async (manager) => {
        const saved = await manager.save(
          manager.create(AuditCheckpoint, {
            entrySeq: head.seq,
            headHash: head.hash,
            txHash: receipt.txHash,
            blockNumber: receipt.blockNumber,
            recordedById: context.user.id,
          }),
        );
        await this.record(
          manager,
          {
            action: 'AUDIT_CHECKPOINT_RECORDED',
            entityType: 'AUDIT_LOG',
            entityId: String(head.seq),
            details: { headHash: head.hash, txHash: receipt.txHash },
          },
          actorOf(context),
        );
        return saved;
      }),
    );
    return toAuditCheckpointView(checkpoint);
  }

  private failed(
    checkedAt: Date,
    lastGood: { seq: number; hash: string },
    problem: { seq: number; reason: string },
    ledgerCheckpoint: LedgerCheckpointView | null,
  ): AuditVerificationView {
    this.logger.error(`Audit log verification failed at entry ${problem.seq}: ${problem.reason}`);
    return { ok: false, checkedAt, entryCount: lastGood.seq, head: lastGood.hash, problem, ledgerCheckpoint };
  }
}

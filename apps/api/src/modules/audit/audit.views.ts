import type { AuditCheckpoint } from './audit-checkpoint.entity';
import type { AuditEntry } from './audit-entry.entity';

export class AuditEntryView {
  seq: number;
  occurredAt: Date;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string;
  details: Record<string, unknown>;
  requestId: string | null;
  prevHash: string;
  hash: string;
}

export class AuditCheckpointView {
  entrySeq: number;
  headHash: string;
  txHash: string;
  blockNumber: number;
  createdAt: Date;
}

/** The most recent checkpoint on the ledger, and whether the database still matches it. */
export class LedgerCheckpointView {
  index: number;
  entryCount: number;
  headHash: string;
  recordedAt: Date;
  matches: boolean;
}

export class AuditProblemView {
  seq: number;
  reason: string;
}

export class AuditVerificationView {
  ok: boolean;
  checkedAt: Date;
  entryCount: number;
  head: string;
  /** The first problem found, or null when the log is intact. */
  problem: AuditProblemView | null;
  ledgerCheckpoint: LedgerCheckpointView | null;
}

export function toAuditEntryView(entry: AuditEntry): AuditEntryView {
  return {
    seq: entry.seq,
    occurredAt: entry.occurredAt,
    actorEmail: entry.actorEmail,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId,
    details: entry.details,
    requestId: entry.requestId,
    prevHash: entry.prevHash,
    hash: entry.hash,
  };
}

export function toAuditCheckpointView(checkpoint: AuditCheckpoint): AuditCheckpointView {
  return {
    entrySeq: checkpoint.entrySeq,
    headHash: checkpoint.headHash,
    txHash: checkpoint.txHash,
    blockNumber: checkpoint.blockNumber,
    createdAt: checkpoint.createdAt,
  };
}

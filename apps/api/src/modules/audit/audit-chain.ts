import { canonicalJson, sha256Hex } from '../../common/crypto';

/** `prevHash` of the first entry. */
export const GENESIS_HASH = '0'.repeat(64);

/** The fields of an audit entry that its hash covers. */
export interface AuditRecord {
  seq: number;
  occurredAt: Date;
  actorUserId: string | null;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string;
  details: Record<string, unknown>;
  requestId: string | null;
  ip: string | null;
  prevHash: string;
}

export interface HashedAuditRecord extends AuditRecord {
  hash: string;
}

export type SegmentCheck =
  { ok: true; lastSeq: number; head: string } | { ok: false; seq: number; reason: string };

/**
 * hash = SHA-256(prevHash + "\n" + canonicalJson(fields)). Fields are picked explicitly so adding a column
 * to the table can never silently change existing hashes.
 */
export function hashAuditRecord(record: AuditRecord): string {
  const body = {
    seq: record.seq,
    occurredAt: record.occurredAt,
    actorUserId: record.actorUserId,
    actorEmail: record.actorEmail,
    action: record.action,
    entityType: record.entityType,
    entityId: record.entityId,
    details: record.details,
    requestId: record.requestId,
    ip: record.ip,
  };
  return sha256Hex(`${record.prevHash}\n${canonicalJson(body)}`);
}

/**
 * Verifies a run of entries that should directly follow `previous`. Reports the first entry that is
 * missing, does not link to its predecessor, or no longer matches its own hash.
 */
export function verifyAuditSegment(
  entries: readonly HashedAuditRecord[],
  previous: { seq: number; hash: string },
): SegmentCheck {
  let { seq, hash } = previous;
  for (const entry of entries) {
    if (entry.seq !== seq + 1) {
      return { ok: false, seq: seq + 1, reason: `Entry ${seq + 1} is missing.` };
    }
    if (entry.prevHash !== hash) {
      return { ok: false, seq: entry.seq, reason: `Entry ${entry.seq} does not link to entry ${seq}.` };
    }
    if (hashAuditRecord(entry) !== entry.hash) {
      return { ok: false, seq: entry.seq, reason: `Entry ${entry.seq} was changed after it was written.` };
    }
    seq = entry.seq;
    hash = entry.hash;
  }
  return { ok: true, lastSeq: seq, head: hash };
}

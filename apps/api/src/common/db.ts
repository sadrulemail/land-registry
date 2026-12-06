import type { EntityManager } from 'typeorm';

/** Keys for transaction-scoped Postgres advisory locks. Each guards one critical section. */
export const ADVISORY_LOCK = {
  /** Serialises audit-log appends so `seq` stays gap-free and each entry links to the previous one. */
  auditLog: 7_301_001,
  /** Stops two API instances from both creating the first administrator. */
  bootstrap: 7_301_002,
} as const;

type LockableTable = 'parcels' | 'transfers' | 'parties' | 'mutations' | 'encumbrances' | 'land_tax_payments';

/**
 * Locks one row (SELECT ... FOR UPDATE) until the surrounding transaction ends, so a ledger write and the
 * database writes that follow it cannot interleave with another request on the same record. Returns
 * false when the row does not exist.
 */
export async function lockRow(manager: EntityManager, table: LockableTable, id: string): Promise<boolean> {
  const rows = await manager.query<unknown[]>(`SELECT 1 FROM ${table} WHERE id = $1 FOR UPDATE`, [id]);
  return rows.length > 0;
}

export async function advisoryLock(manager: EntityManager, key: number): Promise<void> {
  await manager.query('SELECT pg_advisory_xact_lock($1)', [key]);
}

/** Escapes LIKE/ILIKE wildcards so user input is matched literally. */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (char) => `\\${char}`);
}

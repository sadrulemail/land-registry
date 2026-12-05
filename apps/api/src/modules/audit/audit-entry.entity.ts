import { Column, Entity, PrimaryColumn } from 'typeorm';
import { numberTransformer } from '../../database/transformers';

/**
 * One entry of the hash-chained audit log. `hash` covers every other column plus `prevHash`, so editing,
 * deleting or reordering any entry breaks the chain. A database trigger also rejects UPDATE, DELETE and
 * TRUNCATE, and the head hash is anchored on the ledger at each checkpoint.
 */
@Entity('audit_entries')
export class AuditEntry {
  /** Gap-free sequence, assigned under an advisory lock. */
  @PrimaryColumn({ type: 'bigint', transformer: numberTransformer })
  seq: number;

  @Column({ name: 'occurred_at', type: 'timestamptz' })
  occurredAt: Date;

  @Column({ name: 'actor_user_id', type: 'uuid', nullable: true })
  actorUserId: string | null;

  @Column({ name: 'actor_email', type: 'text', nullable: true })
  actorEmail: string | null;

  @Column({ type: 'varchar', length: 64 })
  action: string;

  @Column({ name: 'entity_type', type: 'varchar', length: 32 })
  entityType: string;

  @Column({ name: 'entity_id', type: 'text' })
  entityId: string;

  @Column({ type: 'jsonb' })
  details: Record<string, unknown>;

  @Column({ name: 'request_id', type: 'text', nullable: true })
  requestId: string | null;

  @Column({ type: 'text', nullable: true })
  ip: string | null;

  @Column({ name: 'prev_hash', type: 'char', length: 64 })
  prevHash: string;

  @Column({ type: 'char', length: 64, unique: true })
  hash: string;
}

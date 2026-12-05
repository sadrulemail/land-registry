import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { numberTransformer } from '../../database/transformers';

/** A record that the audit log's head hash, as of `entrySeq`, was anchored on the ledger. */
@Entity('audit_checkpoints')
export class AuditCheckpoint {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'entry_seq', type: 'bigint', transformer: numberTransformer })
  entrySeq: number;

  @Column({ name: 'head_hash', type: 'char', length: 64 })
  headHash: string;

  @Column({ name: 'tx_hash', type: 'char', length: 66 })
  txHash: string;

  @Column({ name: 'block_number', type: 'bigint', transformer: numberTransformer })
  blockNumber: number;

  @Column({ name: 'recorded_by', type: 'uuid' })
  recordedById: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

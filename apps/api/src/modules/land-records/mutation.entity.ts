import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
  UpdateDateColumn,
  VersionColumn,
} from 'typeorm';
import { Party } from '../parties/party.entity';
import { MutationStatus } from './land-record-status';

/**
 * A mutation (namjari / kharij) case at the AC (Land) office: the application to record a new owner in the
 * khatian. Approval sets the parcel's khatian to the new one and re-anchors the parcel's fingerprint.
 */
@Entity('mutations')
export class Mutation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'parcel_id', type: 'uuid' })
  parcelId: string;

  /** The applicant: the owner to be recorded in the khatian. */
  @Column({ name: 'party_id', type: 'uuid' })
  partyId: string;

  @ManyToOne(() => Party, { eager: true })
  @JoinColumn({ name: 'party_id' })
  party: Relation<Party>;

  /** The transfer that made the mutation necessary, when there was one. */
  @Column({ name: 'transfer_id', type: 'uuid', nullable: true })
  transferId: string | null;

  /** Case number as issued by the land office, e.g. 1234/IX-I/2025-26. */
  @Column({ name: 'case_number', type: 'varchar', length: 64 })
  caseNumber: string;

  /** The AC (Land) or circle office that holds the case. */
  @Column({ type: 'text' })
  office: string;

  @Column({ name: 'applied_on', type: 'date' })
  appliedOn: string;

  @Column({
    type: 'enum',
    enum: MutationStatus,
    enumName: 'mutation_status',
    default: MutationStatus.Applied,
  })
  status: MutationStatus;

  @Column({ name: 'decided_on', type: 'date', nullable: true })
  decidedOn: string | null;

  /** The khatian the approval created. */
  @Column({ name: 'new_khatian_number', type: 'varchar', length: 32, nullable: true })
  newKhatianNumber: string | null;

  /** Duplicate carbon receipt (DCR) number for the mutation fee. */
  @Column({ name: 'dcr_number', type: 'varchar', length: 64, nullable: true })
  dcrNumber: string | null;

  /** Kept on the record only, not in the audit log: it may name people. */
  @Column({ name: 'decision_note', type: 'text', nullable: true })
  decisionNote: string | null;

  /** Ledger transaction that re-anchored the parcel's fingerprint with the new khatian. */
  @Column({ name: 'decided_tx_hash', type: 'char', length: 66, nullable: true })
  decidedTxHash: string | null;

  @Column({ name: 'recorded_by', type: 'uuid' })
  recordedById: string;

  @Column({ name: 'decided_by', type: 'uuid', nullable: true })
  decidedById: string | null;

  @VersionColumn()
  version: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

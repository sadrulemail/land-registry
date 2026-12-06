import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  VersionColumn,
} from 'typeorm';
import { EncumbranceKind } from './land-record-status';

/**
 * A charge, claim or order affecting a parcel: a mortgage, an injunction, an attachment, a pending suit, an
 * acquisition notice. While active and marked `blocksTransfer`, the API refuses to start or approve a
 * transfer of the parcel. Released, never deleted.
 */
@Entity('encumbrances')
export class Encumbrance {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'parcel_id', type: 'uuid' })
  parcelId: string;

  @Column({ type: 'enum', enum: EncumbranceKind, enumName: 'encumbrance_kind' })
  kind: EncumbranceKind;

  @Column({ name: 'blocks_transfer', type: 'boolean' })
  blocksTransfer: boolean;

  /** Case, suit, memo or loan reference. */
  @Column({ type: 'varchar', length: 100 })
  reference: string;

  /** The court, bank or office that imposed it. */
  @Column({ type: 'text' })
  authority: string;

  /** Kept on the record only, not in the audit log: it may name people. */
  @Column({ type: 'text', nullable: true })
  details: string | null;

  @Column({ name: 'effective_from', type: 'date' })
  effectiveFrom: string;

  /** Anchored copy of the order or agreement. */
  @Column({ name: 'document_id', type: 'uuid', nullable: true })
  documentId: string | null;

  @Column({ name: 'recorded_by', type: 'uuid' })
  recordedById: string;

  @Column({ name: 'released_on', type: 'date', nullable: true })
  releasedOn: string | null;

  @Column({ name: 'release_reference', type: 'varchar', length: 100, nullable: true })
  releaseReference: string | null;

  @Column({ name: 'release_document_id', type: 'uuid', nullable: true })
  releaseDocumentId: string | null;

  @Column({ name: 'released_by', type: 'uuid', nullable: true })
  releasedById: string | null;

  @Column({ name: 'released_at', type: 'timestamptz', nullable: true })
  releasedAt: Date | null;

  @VersionColumn()
  version: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

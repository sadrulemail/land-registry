import { DOCUMENT_TYPES, type DocumentType } from '@landreg/contracts';
import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { numberTransformer } from '../../database/transformers';

/** A document kept off-chain (content-addressed by SHA-256) whose fingerprint is anchored on the ledger. */
@Entity('documents')
export class RegistryDocument {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'parcel_id', type: 'uuid' })
  parcelId: string;

  @Column({ name: 'doc_type', type: 'enum', enum: [...DOCUMENT_TYPES], enumName: 'document_type' })
  docType: DocumentType;

  @Column({ name: 'file_name', type: 'text' })
  fileName: string;

  @Column({ name: 'mime_type', type: 'text' })
  mimeType: string;

  @Column({ name: 'size_bytes', type: 'integer' })
  sizeBytes: number;

  /** Hex SHA-256 of the file: its identity, its storage key and its ledger fingerprint. */
  @Column({ type: 'char', length: 64, unique: true })
  sha256: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ name: 'storage_key', type: 'text' })
  storageKey: string;

  @Column({ name: 'anchored_tx_hash', type: 'char', length: 66 })
  anchoredTxHash: string;

  @Column({ name: 'anchored_block', type: 'bigint', transformer: numberTransformer })
  anchoredBlock: number;

  @Column({ name: 'anchored_at', type: 'timestamptz' })
  anchoredAt: Date;

  @Column({ name: 'uploaded_by', type: 'uuid' })
  uploadedById: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { numberTransformer } from '../../database/transformers';

/**
 * A land development tax (LDT) receipt (dakhila), or an exemption, for one fiscal year. LDT is assessed per
 * holding, so one receipt may be recorded on every parcel of that holding. Records are never edited or
 * deleted: a wrong one is voided with a reason and stays visible.
 */
@Entity('land_tax_payments')
export class LandTaxPayment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'parcel_id', type: 'uuid' })
  parcelId: string;

  /** First year of the fiscal year (July to June): 2025 means 2025-26. */
  @Column({ name: 'fiscal_year', type: 'smallint' })
  fiscalYear: number;

  /** Amount paid in taka; zero for an exemption. */
  @Column({ type: 'numeric', precision: 14, scale: 2, transformer: numberTransformer })
  amount: number;

  /** Agricultural holdings up to the statutory limit are exempt from LDT. */
  @Column({ type: 'boolean', default: false })
  exempt: boolean;

  /** Receipt (dakhila) number; required unless exempt. */
  @Column({ name: 'receipt_number', type: 'varchar', length: 64, nullable: true })
  receiptNumber: string | null;

  @Column({ name: 'paid_on', type: 'date' })
  paidOn: string;

  /** Anchored scan of the receipt, when there is one. */
  @Column({ name: 'document_id', type: 'uuid', nullable: true })
  documentId: string | null;

  @Column({ name: 'recorded_by', type: 'uuid' })
  recordedById: string;

  @Column({ name: 'voided_at', type: 'timestamptz', nullable: true })
  voidedAt: Date | null;

  @Column({ name: 'voided_by', type: 'uuid', nullable: true })
  voidedById: string | null;

  @Column({ name: 'void_reason', type: 'text', nullable: true })
  voidReason: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

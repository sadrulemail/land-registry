import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
  VersionColumn,
} from 'typeorm';
import { numberTransformer } from '../../database/transformers';
import { RegistryDocument } from '../documents/registry-document.entity';
import { Parcel } from '../parcels/parcel.entity';
import { Party } from '../parties/party.entity';
import { User } from '../users/user.entity';
import { TransferApproval } from './transfer-approval.entity';

export enum TransferStatus {
  Pending = 'PENDING',
  Completed = 'COMPLETED',
  Cancelled = 'CANCELLED',
}

/** The legal instrument behind a transfer, in Bangladeshi practice. */
export enum InstrumentType {
  /** Sale deed (saf kabala). */
  Sale = 'SALE',
  /** Gift deed (heba / danpatra). */
  Gift = 'GIFT',
  HebaBilEwaz = 'HEBA_BIL_EWAZ',
  /** Exchange deed (ewaz badal). */
  Exchange = 'EXCHANGE',
  /** Partition deed (bontonnama). */
  Partition = 'PARTITION',
  /** Succession, evidenced by a succession (warish) certificate. */
  Inheritance = 'INHERITANCE',
  CourtDecree = 'COURT_DECREE',
  /** Settlement of khas land by the Government. */
  GovernmentSettlement = 'GOVERNMENT_SETTLEMENT',
  Auction = 'AUCTION',
  Waqf = 'WAQF',
  Other = 'OTHER',
}

export enum CancelReason {
  Withdrawn = 'WITHDRAWN',
  Disputed = 'DISPUTED',
  EnteredInError = 'ENTERED_IN_ERROR',
  Other = 'OTHER',
}

@Entity('transfers')
export class Transfer {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'parcel_id', type: 'uuid' })
  parcelId: string;

  @ManyToOne(() => Parcel)
  @JoinColumn({ name: 'parcel_id' })
  parcel: Relation<Parcel>;

  /** Transfer id assigned by the LandRegistry contract. */
  @Column({ name: 'onchain_id', type: 'bigint', unique: true, transformer: numberTransformer })
  onchainId: number;

  @Column({ name: 'from_party_id', type: 'uuid' })
  fromPartyId: string;

  @ManyToOne(() => Party, { eager: true })
  @JoinColumn({ name: 'from_party_id' })
  fromParty: Relation<Party>;

  @Column({ name: 'to_party_id', type: 'uuid' })
  toPartyId: string;

  @ManyToOne(() => Party, { eager: true })
  @JoinColumn({ name: 'to_party_id' })
  toParty: Relation<Party>;

  @Column({ name: 'deed_document_id', type: 'uuid' })
  deedDocumentId: string;

  @ManyToOne(() => RegistryDocument)
  @JoinColumn({ name: 'deed_document_id' })
  deedDocument: Relation<RegistryDocument>;

  @Column({ name: 'instrument_type', type: 'enum', enum: InstrumentType, enumName: 'instrument_type' })
  instrumentType: InstrumentType;

  /** Deed number at the sub-registry office, or the decree, case or certificate number. */
  @Column({ name: 'instrument_number', type: 'varchar', length: 40, nullable: true })
  instrumentNumber: string | null;

  /** Year the deed was registered (deed numbers restart every year) or the decree was given. */
  @Column({ name: 'instrument_year', type: 'smallint', nullable: true })
  instrumentYear: number | null;

  /** The sub-registry office, court or office that issued the instrument. */
  @Column({ name: 'issuing_office', type: 'text', nullable: true })
  issuingOffice: string | null;

  @Column({
    type: 'enum',
    enum: TransferStatus,
    enumName: 'transfer_status',
    default: TransferStatus.Pending,
  })
  status: TransferStatus;

  @Column({ type: 'numeric', precision: 18, scale: 2, nullable: true, transformer: numberTransformer })
  consideration: number | null;

  /** ISO 4217 code. */
  @Column({ type: 'char', length: 3, nullable: true })
  currency: string | null;

  /** Legal completion date stated in the deed (YYYY-MM-DD). */
  @Column({ name: 'completion_date', type: 'date' })
  completionDate: string;

  @Column({ name: 'approvals_required', type: 'smallint' })
  approvalsRequired: number;

  @Column({ name: 'initiated_by', type: 'uuid' })
  initiatedById: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'initiated_by' })
  initiatedBy: Relation<User>;

  @Column({ name: 'initiated_tx_hash', type: 'char', length: 66 })
  initiatedTxHash: string;

  /** Hash of the transaction that completed or cancelled the transfer. */
  @Column({ name: 'closing_tx_hash', type: 'char', length: 66, nullable: true })
  closingTxHash: string | null;

  @Column({
    name: 'cancel_reason',
    type: 'enum',
    enum: CancelReason,
    enumName: 'cancel_reason',
    nullable: true,
  })
  cancelReason: CancelReason | null;

  @Column({ name: 'cancel_note', type: 'text', nullable: true })
  cancelNote: string | null;

  @Column({ name: 'closed_at', type: 'timestamptz', nullable: true })
  closedAt: Date | null;

  @OneToMany(() => TransferApproval, (approval) => approval.transfer)
  approvals: Relation<TransferApproval[]>;

  @VersionColumn()
  version: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

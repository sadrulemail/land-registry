import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { Party } from '../parties/party.entity';

export enum OwnershipSource {
  Registration = 'REGISTRATION',
  Transfer = 'TRANSFER',
}

/**
 * One period during which a parcel was recorded against a party. Two clocks are kept apart on purpose:
 * `effectiveFrom/To` are the legal dates from the deeds; `recordedAt/supersededAt` are when the ledger
 * learned about them. Back-filled history therefore reads correctly.
 */
@Entity('ownership_records')
export class OwnershipRecord {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'parcel_id', type: 'uuid' })
  parcelId: string;

  @Column({ name: 'party_id', type: 'uuid' })
  partyId: string;

  @ManyToOne(() => Party, { eager: true })
  @JoinColumn({ name: 'party_id' })
  party: Relation<Party>;

  @Column({ type: 'enum', enum: OwnershipSource, enumName: 'ownership_source' })
  source: OwnershipSource;

  @Column({ name: 'transfer_id', type: 'uuid', nullable: true })
  transferId: string | null;

  @Column({ name: 'tx_hash', type: 'char', length: 66 })
  txHash: string;

  /** ISO date (YYYY-MM-DD). */
  @Column({ name: 'effective_from', type: 'date' })
  effectiveFrom: string;

  @Column({ name: 'effective_to', type: 'date', nullable: true })
  effectiveTo: string | null;

  @Column({ name: 'recorded_at', type: 'timestamptz' })
  recordedAt: Date;

  @Column({ name: 'superseded_at', type: 'timestamptz', nullable: true })
  supersededAt: Date | null;
}

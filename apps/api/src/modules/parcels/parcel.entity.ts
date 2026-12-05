import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
  Unique,
  UpdateDateColumn,
  VersionColumn,
} from 'typeorm';
import { numberTransformer } from '../../database/transformers';
import { Party } from '../parties/party.entity';

export enum LandUse {
  Residential = 'RESIDENTIAL',
  Commercial = 'COMMERCIAL',
  Agricultural = 'AGRICULTURAL',
  Industrial = 'INDUSTRIAL',
  Mixed = 'MIXED',
  Other = 'OTHER',
}

@Entity('parcels')
@Unique('parcels_title_unique', ['jurisdiction', 'titleNumber'])
export class Parcel {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** Registry jurisdiction code, e.g. GB-MBK. */
  @Column({ type: 'varchar', length: 16 })
  jurisdiction: string;

  /** Title number in the official land register. */
  @Column({ name: 'title_number', type: 'varchar', length: 64 })
  titleNumber: string;

  /** keccak256("JURISDICTION:TITLE"), the parcel's id on the ledger. */
  @Column({ name: 'onchain_id', type: 'char', length: 66, unique: true })
  onchainId: string;

  @Column({ type: 'text' })
  address: string;

  @Column({ name: 'area_sq_m', type: 'numeric', precision: 14, scale: 2, transformer: numberTransformer })
  areaSqM: number;

  @Column({ name: 'land_use', type: 'enum', enum: LandUse, enumName: 'land_use' })
  landUse: LandUse;

  @Column({ name: 'current_owner_id', type: 'uuid' })
  currentOwnerId: string;

  @ManyToOne(() => Party, { eager: true })
  @JoinColumn({ name: 'current_owner_id' })
  currentOwner: Relation<Party>;

  /** SHA-256 of the canonical parcel details; the ledger holds the same value. */
  @Column({ name: 'metadata_hash', type: 'char', length: 66 })
  metadataHash: string;

  @Column({ name: 'registered_tx_hash', type: 'char', length: 66 })
  registeredTxHash: string;

  @Column({ name: 'registered_block', type: 'bigint', transformer: numberTransformer })
  registeredBlock: number;

  @Column({ name: 'registered_by', type: 'uuid' })
  registeredById: string;

  @VersionColumn()
  version: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

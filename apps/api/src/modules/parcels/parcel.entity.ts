import { SURVEY_TYPES, type SurveyType } from '@landreg/contracts';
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
import { numberTransformer } from '../../database/transformers';
import { Party } from '../parties/party.entity';

/** Land use: the classes land development tax is assessed by (agricultural, residential, commercial, industrial), plus mixed and other. */
export enum LandUse {
  Residential = 'RESIDENTIAL',
  Commercial = 'COMMERCIAL',
  Agricultural = 'AGRICULTURAL',
  Industrial = 'INDUSTRIAL',
  Mixed = 'MIXED',
  Other = 'OTHER',
}

/**
 * One plot (dag) of land, identified the way Bangladeshi land records identify it: district, upazila, mouza
 * (by its JL number), the survey and the dag number in that survey. The khatian is the record of rights the
 * plot currently sits in; it changes when ownership is mutated, so it is a detail, not part of the identity.
 */
@Entity('parcels')
export class Parcel {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** ISO 3166-2:BD district code, e.g. BD-13 (Dhaka). */
  @Column({ name: 'district_code', type: 'char', length: 5 })
  districtCode: string;

  /** The upazila's official English name, as entered. */
  @Column({ type: 'text' })
  upazila: string;

  /** Mouza name, in Bangla or English. */
  @Column({ type: 'text' })
  mouza: string;

  /** Jurisdiction list (JL) number of the mouza within its upazila. */
  @Column({ name: 'jl_number', type: 'integer' })
  jlNumber: number;

  @Column({ name: 'survey_type', type: 'enum', enum: [...SURVEY_TYPES], enumName: 'survey_type' })
  surveyType: SurveyType;

  /** Dag (plot) number in that survey. */
  @Column({ name: 'dag_number', type: 'varchar', length: 32 })
  dagNumber: string;

  /** Khatian (record of rights) number the plot is currently recorded in. */
  @Column({ name: 'khatian_number', type: 'varchar', length: 32 })
  khatianNumber: string;

  /** Canonical identity text; the ledger id is its keccak256 (see plotKey in parcel-metadata.ts). */
  @Column({ name: 'plot_key', type: 'text', unique: true })
  plotKey: string;

  /** keccak256(plotKey), the parcel's id on the ledger. */
  @Column({ name: 'onchain_id', type: 'char', length: 66, unique: true })
  onchainId: string;

  /** Location description: village or road, holding number. */
  @Column({ type: 'text' })
  address: string;

  /** Area in decimals (shotok): one hundredth of an acre, 435.6 square feet. */
  @Column({ name: 'area_decimals', type: 'numeric', precision: 14, scale: 4, transformer: numberTransformer })
  areaDecimals: number;

  @Column({ name: 'land_use', type: 'enum', enum: LandUse, enumName: 'land_use' })
  landUse: LandUse;

  /** Land class as written in the khatian, e.g. nal, bhiti, bari, pukur. */
  @Column({ name: 'land_class', type: 'text', nullable: true })
  landClass: string | null;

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

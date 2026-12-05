import { type PartySummaryView, toPartySummary } from '../parties/parties.views';
import type { OwnershipRecord, OwnershipSource } from './ownership-record.entity';
import type { LandUse, Parcel } from './parcel.entity';

export class ParcelView {
  id: string;
  jurisdiction: string;
  titleNumber: string;
  /** The parcel's id on the ledger. */
  onchainId: string;
  address: string;
  areaSqM: number;
  landUse: LandUse;
  currentOwner: PartySummaryView;
  metadataHash: string;
  registeredTxHash: string;
  registeredBlock: number;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export class ParcelDetailView extends ParcelView {
  /** Date the current owner's title began. */
  ownedSince: string | null;
  pendingTransferId: string | null;
  documentCount: number;
}

export class OwnershipRecordView {
  id: string;
  party: PartySummaryView;
  source: OwnershipSource;
  transferId: string | null;
  txHash: string;
  /** Legal dates, from the register and the deeds. */
  effectiveFrom: string;
  effectiveTo: string | null;
  /** When the ledger recorded this period, and when a later record replaced it. */
  recordedAt: Date;
  supersededAt: Date | null;
}

export class IntegrityCheckView {
  name: string;
  ok: boolean;
  expected: string;
  actual: string;
}

export class DocumentIntegrityView {
  documentId: string;
  fileName: string;
  docType: string;
  ok: boolean;
  checks: IntegrityCheckView[];
}

export class IntegrityReportView {
  parcelId: string;
  ok: boolean;
  checkedAt: Date;
  /** Ledger block the comparison was made against. */
  blockNumber: number;
  checks: IntegrityCheckView[];
  documents: DocumentIntegrityView[];
}

export function toParcelView(parcel: Parcel): ParcelView {
  return {
    id: parcel.id,
    jurisdiction: parcel.jurisdiction,
    titleNumber: parcel.titleNumber,
    onchainId: parcel.onchainId,
    address: parcel.address,
    areaSqM: parcel.areaSqM,
    landUse: parcel.landUse,
    currentOwner: toPartySummary(parcel.currentOwner),
    metadataHash: parcel.metadataHash,
    registeredTxHash: parcel.registeredTxHash,
    registeredBlock: parcel.registeredBlock,
    version: parcel.version,
    createdAt: parcel.createdAt,
    updatedAt: parcel.updatedAt,
  };
}

export function toOwnershipRecordView(record: OwnershipRecord): OwnershipRecordView {
  return {
    id: record.id,
    party: toPartySummary(record.party),
    source: record.source,
    transferId: record.transferId,
    txHash: record.txHash,
    effectiveFrom: record.effectiveFrom,
    effectiveTo: record.effectiveTo,
    recordedAt: record.recordedAt,
    supersededAt: record.supersededAt,
  };
}

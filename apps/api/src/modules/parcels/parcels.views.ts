import type { SurveyType } from '@landreg/contracts';
import type { LandTaxStatus, MutationState } from '../land-records/land-record-status';
import { type PartySummaryView, toPartySummary } from '../parties/parties.views';
import type { OwnershipRecord, OwnershipSource } from './ownership-record.entity';
import type { LandUse, Parcel } from './parcel.entity';

export class ParcelView {
  id: string;
  /** ISO 3166-2:BD district code. */
  districtCode: string;
  upazila: string;
  mouza: string;
  jlNumber: number;
  surveyType: SurveyType;
  dagNumber: string;
  khatianNumber: string;
  /** Canonical identity text; `onchainId` is its keccak256. */
  plotKey: string;
  /** The parcel's id on the ledger. */
  onchainId: string;
  address: string;
  /** Area in decimals (shotok). */
  areaDecimals: number;
  landUse: LandUse;
  landClass: string | null;
  currentOwner: PartySummaryView;
  metadataHash: string;
  registeredTxHash: string;
  registeredBlock: number;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

/** Where the parcel's Bangladeshi land records stand. */
export class LandRecordSummaryView {
  /** Whether the khatian names the current owner (mutation / namjari). */
  mutation: MutationState;
  openMutationId: string | null;
  landTax: LandTaxStatus;
  activeEncumbrances: number;
  /** Active encumbrances that stop transfers. */
  blockingEncumbrances: number;
}

export class ParcelDetailView extends ParcelView {
  /** Date the current owner's title began. */
  ownedSince: string | null;
  pendingTransferId: string | null;
  documentCount: number;
  records: LandRecordSummaryView;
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
    districtCode: parcel.districtCode,
    upazila: parcel.upazila,
    mouza: parcel.mouza,
    jlNumber: parcel.jlNumber,
    surveyType: parcel.surveyType,
    dagNumber: parcel.dagNumber,
    khatianNumber: parcel.khatianNumber,
    plotKey: parcel.plotKey,
    onchainId: parcel.onchainId,
    address: parcel.address,
    areaDecimals: parcel.areaDecimals,
    landUse: parcel.landUse,
    landClass: parcel.landClass,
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

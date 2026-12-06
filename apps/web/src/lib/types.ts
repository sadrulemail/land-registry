// Shapes of the API's JSON responses, mirroring apps/api/src/modules/*/*.views.ts. Dates arrive as ISO
// strings; calendar dates (legal dates from deeds and the register) as YYYY-MM-DD.

export type { DocumentType, SurveyType } from '@landreg/contracts';
import type { DocumentType, SurveyType } from '@landreg/contracts';

export type Role = 'ADMIN' | 'REGISTRAR' | 'CONVEYANCER' | 'AGENT' | 'AUDITOR';
export type OrganizationKind = 'REGISTRY_OFFICE' | 'LAW_FIRM' | 'REAL_ESTATE' | 'AUDIT_FIRM';
export type PartyKind = 'PERSON' | 'COMPANY' | 'TRUST' | 'GOVERNMENT';
export type GuardianRelation = 'FATHER' | 'MOTHER' | 'HUSBAND';
export type PartyIdType = 'NID' | 'BIRTH_REGISTRATION' | 'PASSPORT' | 'COMPANY_REGISTRATION' | 'OTHER';
export type LandUse = 'RESIDENTIAL' | 'COMMERCIAL' | 'AGRICULTURAL' | 'INDUSTRIAL' | 'MIXED' | 'OTHER';
export type TransferStatus = 'PENDING' | 'COMPLETED' | 'CANCELLED';
export type CancelReason = 'WITHDRAWN' | 'DISPUTED' | 'ENTERED_IN_ERROR' | 'OTHER';
export type InstrumentType =
  | 'SALE'
  | 'GIFT'
  | 'HEBA_BIL_EWAZ'
  | 'EXCHANGE'
  | 'PARTITION'
  | 'INHERITANCE'
  | 'COURT_DECREE'
  | 'GOVERNMENT_SETTLEMENT'
  | 'AUCTION'
  | 'WAQF'
  | 'OTHER';
export type MutationStatus = 'APPLIED' | 'APPROVED' | 'REJECTED';
export type MutationState = 'UP_TO_DATE' | 'NOT_APPLIED' | 'PENDING' | 'REJECTED';
export type LandTaxState = 'PAID' | 'DUE' | 'ARREARS' | 'NO_RECORD';
export type EncumbranceKind =
  | 'MORTGAGE'
  | 'COURT_INJUNCTION'
  | 'ATTACHMENT'
  | 'LIS_PENDENS'
  | 'ACQUISITION'
  | 'GOVERNMENT_CLAIM'
  | 'LEASE'
  | 'PRE_EMPTION'
  | 'OTHER';
export type FindingSeverity = 'BLOCKER' | 'WARNING' | 'INFO';
export type DueDiligenceVerdict = 'CLEAR' | 'REVIEW' | 'BLOCKED';

export const ROLES: readonly Role[] = ['ADMIN', 'REGISTRAR', 'CONVEYANCER', 'AGENT', 'AUDITOR'];
export const ORGANIZATION_KINDS: readonly OrganizationKind[] = [
  'REGISTRY_OFFICE',
  'LAW_FIRM',
  'REAL_ESTATE',
  'AUDIT_FIRM',
];
export const PARTY_KINDS: readonly PartyKind[] = ['PERSON', 'COMPANY', 'TRUST', 'GOVERNMENT'];
export const GUARDIAN_RELATIONS: readonly GuardianRelation[] = ['FATHER', 'MOTHER', 'HUSBAND'];
/** Identity documents of people; organisations use COMPANY_REGISTRATION or OTHER. */
export const PERSONAL_ID_TYPES: readonly PartyIdType[] = ['NID', 'BIRTH_REGISTRATION', 'PASSPORT'];
export const PARTY_ID_TYPES: readonly PartyIdType[] = [
  'NID',
  'BIRTH_REGISTRATION',
  'PASSPORT',
  'COMPANY_REGISTRATION',
  'OTHER',
];
export const LAND_USES: readonly LandUse[] = [
  'RESIDENTIAL',
  'COMMERCIAL',
  'AGRICULTURAL',
  'INDUSTRIAL',
  'MIXED',
  'OTHER',
];
export const TRANSFER_STATUSES: readonly TransferStatus[] = ['PENDING', 'COMPLETED', 'CANCELLED'];
export const CANCEL_REASONS: readonly CancelReason[] = ['WITHDRAWN', 'DISPUTED', 'ENTERED_IN_ERROR', 'OTHER'];
export const INSTRUMENT_TYPES: readonly InstrumentType[] = [
  'SALE',
  'GIFT',
  'HEBA_BIL_EWAZ',
  'EXCHANGE',
  'PARTITION',
  'INHERITANCE',
  'COURT_DECREE',
  'GOVERNMENT_SETTLEMENT',
  'AUCTION',
  'WAQF',
  'OTHER',
];
/**
 * Instruments that take effect only once registered at a sub-registry office (Registration Act, 1908);
 * mirrors REGISTERED_INSTRUMENTS in the API's transfer policy.
 */
export const REGISTERED_INSTRUMENTS: readonly InstrumentType[] = [
  'SALE',
  'GIFT',
  'HEBA_BIL_EWAZ',
  'EXCHANGE',
  'PARTITION',
  'WAQF',
];
export const ENCUMBRANCE_KINDS: readonly EncumbranceKind[] = [
  'MORTGAGE',
  'COURT_INJUNCTION',
  'ATTACHMENT',
  'LIS_PENDENS',
  'ACQUISITION',
  'GOVERNMENT_CLAIM',
  'LEASE',
  'PRE_EMPTION',
  'OTHER',
];
/** Mirrors BLOCKS_TRANSFER_BY_DEFAULT in the API; only the default the form starts from. */
export const BLOCKS_TRANSFER_BY_DEFAULT: Readonly<Record<EncumbranceKind, boolean>> = {
  MORTGAGE: true,
  COURT_INJUNCTION: true,
  ATTACHMENT: true,
  LIS_PENDENS: false,
  ACQUISITION: true,
  GOVERNMENT_CLAIM: true,
  LEASE: false,
  PRE_EMPTION: false,
  OTHER: false,
};

export const AUDIT_ENTITY_TYPES = [
  'USER',
  'ORGANIZATION',
  'PARTY',
  'PARCEL',
  'DOCUMENT',
  'TRANSFER',
  'MUTATION',
  'LAND_TAX',
  'ENCUMBRANCE',
  'AUDIT_LOG',
] as const;
export type AuditEntityType = (typeof AUDIT_ENTITY_TYPES)[number];

export const AUDIT_ACTIONS = [
  'ORGANIZATION_CREATED',
  'USER_CREATED',
  'USER_ACTIVATED',
  'USER_DEACTIVATED',
  'USER_SIGNED_IN',
  'PARTY_CREATED',
  'PARTY_ERASED',
  'PARCEL_REGISTERED',
  'PARCEL_DETAILS_UPDATED',
  'DOCUMENT_ANCHORED',
  'TRANSFER_INITIATED',
  'TRANSFER_APPROVED',
  'TRANSFER_COMPLETED',
  'TRANSFER_CANCELLED',
  'MUTATION_APPLIED',
  'MUTATION_APPROVED',
  'MUTATION_REJECTED',
  'LAND_TAX_RECORDED',
  'LAND_TAX_VOIDED',
  'ENCUMBRANCE_RECORDED',
  'ENCUMBRANCE_RELEASED',
  'AUDIT_CHECKPOINT_RECORDED',
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Me {
  id: string;
  email: string;
  name: string;
  role: Role;
  organizationId: string;
  organizationName: string;
  signerAddress: string | null;
}

export interface Session {
  user: Me;
  expiresAt: string;
}

export interface Organization {
  id: string;
  name: string;
  kind: OrganizationKind;
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  organization: Organization;
  signerAddress: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface PartySummary {
  id: string;
  kind: PartyKind;
  /** Full legal name in English. */
  displayName: string;
  /** Name in Bangla, when recorded. */
  nameBn: string | null;
  /** Pseudonymous reference used on the ledger. */
  ref: string;
  erased: boolean;
}

export interface Party extends PartySummary {
  guardianName: string | null;
  guardianRelation: GuardianRelation | null;
  idType: PartyIdType | null;
  /** In full for roles that deal with the party directly; otherwise only the last four characters. */
  idNumber: string | null;
  /** Null when the viewer's role may not see contact details, or none was given. */
  tin: string | null;
  phone: string | null;
  postalAddress: string | null;
  contactEmail: string | null;
  createdAt: string;
  erasedAt: string | null;
}

/** Where a plot sits in Bangladesh's land records. */
export interface PlotParticulars {
  /** ISO 3166-2:BD district code, e.g. BD-13. */
  districtCode: string;
  upazila: string;
  mouza: string;
  jlNumber: number;
  surveyType: SurveyType;
  dagNumber: string;
}

export interface Parcel extends PlotParticulars {
  id: string;
  khatianNumber: string;
  /** Canonical identity text, e.g. "BD-13:SAVAR/JL-56/RS/DAG-1234"; the ledger id is its keccak256. */
  plotKey: string;
  onchainId: string;
  address: string;
  /** Area in decimals (শতাংশ). */
  areaDecimals: number;
  landUse: LandUse;
  landClass: string | null;
  currentOwner: PartySummary;
  metadataHash: string;
  registeredTxHash: string;
  registeredBlock: number;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface LandTaxStatus {
  state: LandTaxState;
  currentFiscalYear: number;
  latestPaidFiscalYear: number | null;
  yearsInArrears: number | null;
}

export interface LandRecordSummary {
  mutation: MutationState;
  openMutationId: string | null;
  landTax: LandTaxStatus;
  activeEncumbrances: number;
  blockingEncumbrances: number;
}

export interface ParcelDetail extends Parcel {
  ownedSince: string | null;
  pendingTransferId: string | null;
  documentCount: number;
  records: LandRecordSummary;
}

export interface OwnershipRecord {
  id: string;
  party: PartySummary;
  source: 'REGISTRATION' | 'TRANSFER';
  transferId: string | null;
  txHash: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  recordedAt: string;
  supersededAt: string | null;
}

export interface IntegrityCheck {
  name: string;
  ok: boolean;
  expected: string;
  actual: string;
}

export interface DocumentIntegrity {
  documentId: string;
  fileName: string;
  docType: string;
  ok: boolean;
  checks: IntegrityCheck[];
}

export interface IntegrityReport {
  parcelId: string;
  ok: boolean;
  checkedAt: string;
  blockNumber: number;
  checks: IntegrityCheck[];
  documents: DocumentIntegrity[];
}

export interface RegistryDocument {
  id: string;
  parcelId: string;
  docType: DocumentType;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  description: string | null;
  anchoredTxHash: string;
  anchoredBlock: number;
  anchoredAt: string;
  createdAt: string;
}

export interface DocumentVerification {
  sha256: string;
  anchored: boolean;
  checkedAt: string;
  ledger: { docType: string; parcelOnchainId: string; recordedBy: string; recordedAt: string } | null;
  registry: {
    docType: DocumentType;
    anchoredAt: string;
    anchoredTxHash: string;
    anchoredBlock: number;
    parcel: PlotParticulars;
  } | null;
  legalNotice: string;
}

export interface TransferApproval {
  approverId: string;
  approverName: string;
  approverAddress: string;
  txHash: string;
  createdAt: string;
}

export interface TransferParcel extends PlotParticulars {
  id: string;
  khatianNumber: string;
  plotKey: string;
  address: string;
}

export interface Transfer {
  id: string;
  onchainId: number;
  status: TransferStatus;
  parcel: TransferParcel;
  from: PartySummary;
  to: PartySummary;
  deed: { id: string; fileName: string; sha256: string };
  instrumentType: InstrumentType;
  instrumentNumber: string | null;
  instrumentYear: number | null;
  issuingOffice: string | null;
  consideration: number | null;
  currency: string | null;
  completionDate: string;
  approvalsRequired: number;
  approvals: TransferApproval[];
  initiatedBy: { id: string; name: string; organizationName: string };
  initiatedTxHash: string;
  closingTxHash: string | null;
  cancelReason: CancelReason | null;
  cancelNote: string | null;
  closedAt: string | null;
  createdAt: string;
  version: number;
}

export interface Mutation {
  id: string;
  parcelId: string;
  party: PartySummary;
  transferId: string | null;
  caseNumber: string;
  office: string;
  appliedOn: string;
  status: MutationStatus;
  decidedOn: string | null;
  newKhatianNumber: string | null;
  dcrNumber: string | null;
  decisionNote: string | null;
  decidedTxHash: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LandTaxPayment {
  id: string;
  fiscalYear: number;
  fiscalYearLabel: string;
  amount: number;
  exempt: boolean;
  receiptNumber: string | null;
  paidOn: string;
  documentId: string | null;
  voided: boolean;
  voidedAt: string | null;
  voidReason: string | null;
  createdAt: string;
}

export interface LandTax {
  status: LandTaxStatus;
  /** Newest fiscal year first, voided records included. */
  payments: LandTaxPayment[];
}

export interface Encumbrance {
  id: string;
  kind: EncumbranceKind;
  blocksTransfer: boolean;
  active: boolean;
  reference: string;
  authority: string;
  details: string | null;
  effectiveFrom: string;
  documentId: string | null;
  releasedOn: string | null;
  releaseReference: string | null;
  releaseDocumentId: string | null;
  releasedAt: string | null;
  createdAt: string;
}

export interface Finding {
  code: string;
  severity: FindingSeverity;
  message: string;
}

export interface ChainOfTitleEntry {
  party: PartySummary;
  source: 'REGISTRATION' | 'TRANSFER';
  effectiveFrom: string;
  effectiveTo: string | null;
  transfer: {
    id: string;
    instrumentType: InstrumentType;
    instrumentNumber: string | null;
    instrumentYear: number | null;
    issuingOffice: string | null;
    consideration: number | null;
    currency: string | null;
  } | null;
}

export interface DueDiligenceReport {
  generatedAt: string;
  verdict: DueDiligenceVerdict;
  findings: Finding[];
  parcel: ParcelDetail;
  owner: Party;
  chainOfTitle: ChainOfTitleEntry[];
  mutations: Mutation[];
  landTax: LandTax;
  encumbrances: Encumbrance[];
  documents: RegistryDocument[];
  integrity: {
    ok: boolean;
    blockNumber: number;
    failedChecks: IntegrityCheck[];
    documentsChecked: number;
    documentsFailed: number;
  };
  legalNotice: string;
}

export interface AuditEntry {
  seq: number;
  occurredAt: string;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string;
  details: Record<string, unknown>;
  requestId: string | null;
  prevHash: string;
  hash: string;
}

export interface AuditVerification {
  ok: boolean;
  checkedAt: string;
  entryCount: number;
  head: string;
  problem: { seq: number; reason: string } | null;
  ledgerCheckpoint: {
    index: number;
    entryCount: number;
    headHash: string;
    recordedAt: string;
    matches: boolean;
  } | null;
}

export interface AuditCheckpoint {
  entrySeq: number;
  headHash: string;
  txHash: string;
  blockNumber: number;
  createdAt: string;
}

export interface Health {
  status: 'ok' | 'degraded';
  database: 'up' | 'down';
  ledger: { status: 'up' | 'down'; chainId: number; contractAddress: string; blockNumber: number | null };
  checkedAt: string;
}

export interface Meta {
  legalNotice: string;
  chainId: number;
  contractAddress: string;
  documentTypes: DocumentType[];
}

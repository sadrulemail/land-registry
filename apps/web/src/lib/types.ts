// Shapes of the API's JSON responses, mirroring apps/api/src/modules/*/*.views.ts. Dates arrive as ISO
// strings; calendar dates (legal dates from deeds and the register) as YYYY-MM-DD.

export type { DocumentType } from '@landreg/contracts';
import type { DocumentType } from '@landreg/contracts';

export type Role = 'ADMIN' | 'REGISTRAR' | 'CONVEYANCER' | 'AGENT' | 'AUDITOR';
export type OrganizationKind = 'REGISTRY_OFFICE' | 'LAW_FIRM' | 'REAL_ESTATE' | 'AUDIT_FIRM';
export type PartyKind = 'PERSON' | 'COMPANY' | 'TRUST' | 'GOVERNMENT';
export type LandUse = 'RESIDENTIAL' | 'COMMERCIAL' | 'AGRICULTURAL' | 'INDUSTRIAL' | 'MIXED' | 'OTHER';
export type TransferStatus = 'PENDING' | 'COMPLETED' | 'CANCELLED';
export type CancelReason = 'WITHDRAWN' | 'DISPUTED' | 'ENTERED_IN_ERROR' | 'OTHER';

export const ROLES: readonly Role[] = ['ADMIN', 'REGISTRAR', 'CONVEYANCER', 'AGENT', 'AUDITOR'];
export const ORGANIZATION_KINDS: readonly OrganizationKind[] = [
  'REGISTRY_OFFICE',
  'LAW_FIRM',
  'REAL_ESTATE',
  'AUDIT_FIRM',
];
export const PARTY_KINDS: readonly PartyKind[] = ['PERSON', 'COMPANY', 'TRUST', 'GOVERNMENT'];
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

export const AUDIT_ENTITY_TYPES = [
  'USER',
  'ORGANIZATION',
  'PARTY',
  'PARCEL',
  'DOCUMENT',
  'TRANSFER',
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
  displayName: string;
  /** Pseudonymous reference used on the ledger. */
  ref: string;
  erased: boolean;
}

export interface Party extends PartySummary {
  /** Null when the viewer's role may not see contact details, or none was given. */
  contactEmail: string | null;
  createdAt: string;
  erasedAt: string | null;
}

export interface Parcel {
  id: string;
  jurisdiction: string;
  titleNumber: string;
  onchainId: string;
  address: string;
  areaSqM: number;
  landUse: LandUse;
  currentOwner: PartySummary;
  metadataHash: string;
  registeredTxHash: string;
  registeredBlock: number;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface ParcelDetail extends Parcel {
  ownedSince: string | null;
  pendingTransferId: string | null;
  documentCount: number;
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
    parcel: { jurisdiction: string; titleNumber: string };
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

export interface Transfer {
  id: string;
  onchainId: number;
  status: TransferStatus;
  parcel: { id: string; jurisdiction: string; titleNumber: string; address: string };
  from: PartySummary;
  to: PartySummary;
  deed: { id: string; fileName: string; sha256: string };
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

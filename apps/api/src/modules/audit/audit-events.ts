export type AuditEntityType =
  | 'USER'
  | 'ORGANIZATION'
  | 'PARTY'
  | 'PARCEL'
  | 'DOCUMENT'
  | 'TRANSFER'
  | 'MUTATION'
  | 'LAND_TAX'
  | 'ENCUMBRANCE'
  | 'AUDIT_LOG';

export const AUDIT_ENTITY_TYPES: readonly AuditEntityType[] = [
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
];

export type AuditAction =
  | 'ORGANIZATION_CREATED'
  | 'USER_CREATED'
  | 'USER_ACTIVATED'
  | 'USER_DEACTIVATED'
  | 'USER_SIGNED_IN'
  | 'PARTY_CREATED'
  | 'PARTY_ERASED'
  | 'PARCEL_REGISTERED'
  | 'PARCEL_DETAILS_UPDATED'
  | 'DOCUMENT_ANCHORED'
  | 'TRANSFER_INITIATED'
  | 'TRANSFER_APPROVED'
  | 'TRANSFER_COMPLETED'
  | 'TRANSFER_CANCELLED'
  | 'MUTATION_APPLIED'
  | 'MUTATION_APPROVED'
  | 'MUTATION_REJECTED'
  | 'LAND_TAX_RECORDED'
  | 'LAND_TAX_VOIDED'
  | 'ENCUMBRANCE_RECORDED'
  | 'ENCUMBRANCE_RELEASED'
  | 'AUDIT_CHECKPOINT_RECORDED';

/**
 * Something worth recording. The audit log is append-only and cannot be edited, so `details` must never
 * hold personal data (names, contact details): refer to parties by id, and to files by fingerprint.
 */
export interface AuditEvent {
  action: AuditAction;
  entityType: AuditEntityType;
  entityId: string;
  details?: Record<string, unknown>;
}

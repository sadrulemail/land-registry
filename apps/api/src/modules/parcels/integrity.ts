/** One comparison between what the registry database says and what the ledger (or file store) says. */
export interface IntegrityCheck {
  name: string;
  ok: boolean;
  expected: string;
  actual: string;
}

/** The parcel as the registry database records it. */
export interface ParcelRecordState {
  ownerRef: string;
  storedMetadataHash: string;
  /** Fingerprint recomputed from the stored details now. */
  computedMetadataHash: string;
  completedTransfers: number;
  pendingTransferOnchainId: number | null;
}

/** The parcel as the ledger records it. */
export interface ParcelLedgerState {
  /** Unix seconds; 0 when the ledger has never seen the parcel. */
  registeredAt: number;
  ownerRef: string;
  metadataHash: string;
  transferCount: number;
  /** 0 when no transfer is pending. */
  pendingTransferId: number;
}

export interface DocumentRecordState {
  parcelOnchainId: string;
  docType: string;
  sha256: string;
  /** SHA-256 of the stored file as read now, or null when the file is missing. */
  storedContentSha256: string | null;
}

export interface DocumentLedgerState {
  parcelId: string;
  docType: string;
  /** Unix seconds; 0 when the fingerprint was never anchored. */
  recordedAt: number;
}

function check(name: string, expected: string, actual: string): IntegrityCheck {
  return { name, ok: expected.toLowerCase() === actual.toLowerCase(), expected, actual };
}

const pendingLabel = (id: number | null): string => (id === null || id === 0 ? 'none' : `#${id}`);

/** Compares a parcel field by field. Every check is reported, not just the first failure. */
export function compareParcel(record: ParcelRecordState, ledger: ParcelLedgerState): IntegrityCheck[] {
  return [
    check(
      'Registered on the ledger',
      'registered',
      ledger.registeredAt > 0 ? 'registered' : 'not registered',
    ),
    check('Recorded owner matches the ledger', record.ownerRef, ledger.ownerRef),
    check('Stored details match their fingerprint', record.computedMetadataHash, record.storedMetadataHash),
    check('Details fingerprint matches the ledger', record.storedMetadataHash, ledger.metadataHash),
    check(
      'Completed transfers match the ledger',
      String(record.completedTransfers),
      String(ledger.transferCount),
    ),
    check(
      'Pending transfer matches the ledger',
      pendingLabel(record.pendingTransferOnchainId),
      pendingLabel(ledger.pendingTransferId),
    ),
  ];
}

export function compareDocument(record: DocumentRecordState, ledger: DocumentLedgerState): IntegrityCheck[] {
  return [
    check(
      'Fingerprint anchored on the ledger',
      'anchored',
      ledger.recordedAt > 0 ? 'anchored' : 'not anchored',
    ),
    check('Anchored to this parcel', record.parcelOnchainId, ledger.parcelId),
    check('Document type matches the ledger', record.docType, ledger.docType),
    check('Stored file matches its fingerprint', record.sha256, record.storedContentSha256 ?? 'file missing'),
  ];
}

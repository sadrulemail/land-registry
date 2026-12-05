import {
  compareDocument,
  compareParcel,
  type DocumentRecordState,
  type ParcelRecordState,
} from './integrity';

const OWNER = `0x${'ab'.repeat(32)}`;
const METADATA = `0x${'cd'.repeat(32)}`;
const PARCEL_ID = `0x${'ef'.repeat(32)}`;
const ZERO = `0x${'00'.repeat(32)}`;
const SHA = '12'.repeat(32);

const record: ParcelRecordState = {
  ownerRef: OWNER,
  storedMetadataHash: METADATA,
  computedMetadataHash: METADATA,
  completedTransfers: 2,
  pendingTransferOnchainId: 7,
};
const ledger = {
  registeredAt: 1_765_000_000,
  ownerRef: OWNER,
  metadataHash: METADATA,
  transferCount: 2,
  pendingTransferId: 7,
};

const failing = (checks: { name: string; ok: boolean }[]): string[] =>
  checks.filter((item) => !item.ok).map((item) => item.name);

describe('parcel integrity', () => {
  it('passes when the database and the ledger agree', () => {
    expect(failing(compareParcel(record, ledger))).toEqual([]);
  });

  it('compares hex values case-insensitively', () => {
    expect(failing(compareParcel(record, { ...ledger, ownerRef: `0x${'AB'.repeat(32)}` }))).toEqual([]);
  });

  it('flags an owner changed in the database only', () => {
    expect(failing(compareParcel({ ...record, ownerRef: `0x${'99'.repeat(32)}` }, ledger))).toEqual([
      'Recorded owner matches the ledger',
    ]);
  });

  it('flags details edited without updating their fingerprint', () => {
    expect(failing(compareParcel({ ...record, computedMetadataHash: ZERO }, ledger))).toEqual([
      'Stored details match their fingerprint',
    ]);
  });

  it('flags a parcel the ledger has never seen', () => {
    const missing = {
      registeredAt: 0,
      ownerRef: ZERO,
      metadataHash: ZERO,
      transferCount: 0,
      pendingTransferId: 0,
    };
    expect(failing(compareParcel(record, missing))).toContain('Registered on the ledger');
  });

  it('treats a missing pending transfer the same on both sides', () => {
    const checks = compareParcel(
      { ...record, pendingTransferOnchainId: null },
      { ...ledger, pendingTransferId: 0 },
    );
    expect(checks.find((item) => item.name === 'Pending transfer matches the ledger')).toMatchObject({
      ok: true,
      expected: 'none',
      actual: 'none',
    });
  });
});

describe('document integrity', () => {
  const document: DocumentRecordState = {
    parcelOnchainId: PARCEL_ID,
    docType: 'DEED',
    sha256: SHA,
    storedContentSha256: SHA,
  };
  const anchored = { parcelId: PARCEL_ID, docType: 'DEED', recordedAt: 1_765_000_000 };

  it('passes for an anchored, unaltered file', () => {
    expect(failing(compareDocument(document, anchored))).toEqual([]);
  });

  it('flags a stored file that was replaced or deleted', () => {
    expect(failing(compareDocument({ ...document, storedContentSha256: '34'.repeat(32) }, anchored))).toEqual(
      ['Stored file matches its fingerprint'],
    );
    expect(compareDocument({ ...document, storedContentSha256: null }, anchored)[3].actual).toBe(
      'file missing',
    );
  });

  it('flags a fingerprint anchored to another parcel or with another type', () => {
    const elsewhere = { ...anchored, parcelId: `0x${'01'.repeat(32)}`, docType: 'SURVEY' };
    expect(failing(compareDocument(document, elsewhere))).toEqual([
      'Anchored to this parcel',
      'Document type matches the ledger',
    ]);
  });
});

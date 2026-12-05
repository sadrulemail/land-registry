import { GENESIS_HASH, type HashedAuditRecord, hashAuditRecord, verifyAuditSegment } from './audit-chain';

function buildChain(count: number): HashedAuditRecord[] {
  const entries: HashedAuditRecord[] = [];
  let prevHash = GENESIS_HASH;
  for (let seq = 1; seq <= count; seq++) {
    const record = {
      seq,
      occurredAt: new Date(Date.UTC(2026, 11, 5, 9, 0, seq)),
      actorUserId: '00000000-0000-4000-8000-000000000001',
      actorEmail: 'registrar@registry.local',
      action: 'PARCEL_REGISTERED',
      entityType: 'PARCEL',
      entityId: `parcel-${seq}`,
      details: { titleNumber: `MB-${seq}`, nested: { b: 2, a: 1 } },
      requestId: `req-${seq}`,
      ip: '127.0.0.1',
      prevHash,
    };
    const hash = hashAuditRecord(record);
    entries.push({ ...record, hash });
    prevHash = hash;
  }
  return entries;
}

const START = { seq: 0, hash: GENESIS_HASH };

describe('audit hash chain', () => {
  it('accepts an untouched chain and reports its head', () => {
    const chain = buildChain(3);
    expect(verifyAuditSegment(chain, START)).toEqual({ ok: true, lastSeq: 3, head: chain[2].hash });
  });

  it('is unaffected by key order in details, as jsonb returns it', () => {
    const chain = buildChain(2);
    chain[1] = { ...chain[1], details: { nested: { a: 1, b: 2 }, titleNumber: 'MB-2' } };
    expect(verifyAuditSegment(chain, START).ok).toBe(true);
  });

  it('detects an edited entry', () => {
    const chain = buildChain(3);
    chain[1] = { ...chain[1], details: { titleNumber: 'MB-999' } };
    expect(verifyAuditSegment(chain, START)).toEqual({
      ok: false,
      seq: 2,
      reason: 'Entry 2 was changed after it was written.',
    });
  });

  it('detects an edited entry whose hash was recomputed to cover it up', () => {
    const chain = buildChain(3);
    const forged = { ...chain[1], actorEmail: 'someone-else@registry.local' };
    chain[1] = { ...forged, hash: hashAuditRecord(forged) };
    expect(verifyAuditSegment(chain, START)).toMatchObject({ ok: false, seq: 3 });
  });

  it('detects a deleted entry', () => {
    const chain = buildChain(3);
    expect(verifyAuditSegment([chain[0], chain[2]], START)).toMatchObject({ ok: false, seq: 2 });
  });

  it('verifies a later segment from the previous head', () => {
    const chain = buildChain(4);
    expect(verifyAuditSegment(chain.slice(2), { seq: 2, hash: chain[1].hash })).toMatchObject({ ok: true });
    expect(verifyAuditSegment(chain.slice(2), { seq: 2, hash: GENESIS_HASH })).toMatchObject({
      ok: false,
      seq: 3,
    });
  });
});

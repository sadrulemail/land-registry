import {
  asciiToBytes32,
  bytes32ToDigest,
  canonicalJson,
  digestToBytes32,
  parcelOnchainId,
  partyReference,
  sha256Hex,
} from './crypto';

describe('sha256Hex', () => {
  it('matches the published test vector for "abc"', () => {
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});

describe('digestToBytes32 / bytes32ToDigest', () => {
  it('round-trips a digest', () => {
    const digest = sha256Hex('deed');
    expect(bytes32ToDigest(digestToBytes32(digest))).toBe(digest);
  });

  it('rejects anything that is not a lowercase 64-character digest', () => {
    expect(() => digestToBytes32('ABC')).toThrow();
    expect(() => digestToBytes32('g'.repeat(64))).toThrow();
  });
});

describe('asciiToBytes32', () => {
  it('encodes like a Solidity bytes32 string literal: left-aligned, zero-padded', () => {
    expect(asciiToBytes32('DEED')).toBe(`0x44454544${'0'.repeat(56)}`);
  });

  it('rejects empty, over-long and non-ASCII text', () => {
    expect(() => asciiToBytes32('')).toThrow();
    expect(() => asciiToBytes32('x'.repeat(33))).toThrow();
    expect(() => asciiToBytes32('café')).toThrow();
  });
});

describe('parcelOnchainId', () => {
  it('normalises case and whitespace so the same title always maps to the same id', () => {
    expect(parcelOnchainId(' gb-mbk ', 'mb-48213 ')).toBe(parcelOnchainId('GB-MBK', 'MB-48213'));
  });

  it('distinguishes jurisdictions', () => {
    expect(parcelOnchainId('GB-MBK', 'MB-1')).not.toBe(parcelOnchainId('GB-XYZ', 'MB-1'));
  });
});

describe('partyReference', () => {
  it('is deterministic for a pepper and differs between peppers', () => {
    const id = '1f0c7f0e-7d1c-4d65-9c9a-2a6f0b9d3e11';
    expect(partyReference('pepper-one-xxxxxxxx', id)).toBe(partyReference('pepper-one-xxxxxxxx', id));
    expect(partyReference('pepper-one-xxxxxxxx', id)).not.toBe(partyReference('pepper-two-xxxxxxxx', id));
    expect(partyReference('pepper-one-xxxxxxxx', id)).toMatch(/^0x[0-9a-f]{64}$/);
  });
});

describe('canonicalJson', () => {
  it('sorts keys at every depth', () => {
    expect(canonicalJson({ b: 1, a: { d: 2, c: 3 } })).toBe('{"a":{"c":3,"d":2},"b":1}');
  });

  it('drops undefined members and keeps nulls', () => {
    expect(canonicalJson({ a: undefined, b: null })).toBe('{"b":null}');
  });

  it('writes dates as ISO strings and bigints as strings', () => {
    expect(canonicalJson({ at: new Date('2026-01-02T03:04:05.006Z'), n: 10n })).toBe(
      '{"at":"2026-01-02T03:04:05.006Z","n":"10"}',
    );
  });

  it('rejects values JSON cannot represent faithfully', () => {
    expect(() => canonicalJson({ n: Number.NaN })).toThrow();
    expect(() => canonicalJson({ f: () => 1 })).toThrow();
  });
});

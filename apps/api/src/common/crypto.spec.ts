import {
  asciiToBytes32,
  bytes32ToDigest,
  canonicalJson,
  digestToBytes32,
  identityIndex,
  parcelOnchainId,
  partyReference,
  sha256Hex,
} from './crypto';
import { keccak256, stringToHex } from 'viem';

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
  it('is the keccak256 of the plot key, so anyone holding the particulars can recompute it', () => {
    const key = 'BD-13:SAVAR/JL-56/RS/DAG-1234';
    expect(parcelOnchainId(key)).toBe(keccak256(stringToHex(key)));
    expect(parcelOnchainId(key)).toMatch(/^0x[0-9a-f]{64}$/);
  });

  it('gives different plots different ids', () => {
    expect(parcelOnchainId('BD-13:SAVAR/JL-56/RS/DAG-1234')).not.toBe(
      parcelOnchainId('BD-13:SAVAR/JL-56/BS/DAG-1234'),
    );
  });
});

describe('identityIndex', () => {
  const pepper = 'pepper-one-xxxxxxxx';

  it('is deterministic for a pepper, type and number', () => {
    expect(identityIndex(pepper, 'NID', '1234567890')).toBe(identityIndex(pepper, 'NID', '1234567890'));
    expect(identityIndex(pepper, 'NID', '1234567890')).toMatch(/^[0-9a-f]{64}$/);
  });

  it('keeps equal numbers of different types, and different peppers, apart', () => {
    const number = '12345678901234567';
    expect(identityIndex(pepper, 'NID', number)).not.toBe(
      identityIndex(pepper, 'BIRTH_REGISTRATION', number),
    );
    expect(identityIndex(pepper, 'NID', number)).not.toBe(
      identityIndex('pepper-two-xxxxxxxx', 'NID', number),
    );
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

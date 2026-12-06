import { createHash, createHmac } from 'node:crypto';
import { type Hex, keccak256, stringToHex } from 'viem';

const SHA256_HEX = /^[0-9a-f]{64}$/;
const ASCII_PRINTABLE = /^[\x20-\x7e]*$/;

/** SHA-256 of bytes or UTF-8 text, as 64 lowercase hex characters. */
export function sha256Hex(data: Buffer | string): string {
  return createHash('sha256').update(data).digest('hex');
}

export function isSha256Hex(value: string): boolean {
  return SHA256_HEX.test(value);
}

/** Validates a stored `0x`-prefixed 32-byte hex value (party refs, parcel ids) and types it as `Hex`. */
export function asBytes32(value: string): Hex {
  if (!/^0x[0-9a-fA-F]{64}$/.test(value)) throw new Error(`Not a bytes32 hex value: ${value}`);
  return value as Hex;
}

/** A 64-character hex digest as a `bytes32` value for the contract. */
export function digestToBytes32(digest: string): Hex {
  if (!isSha256Hex(digest)) throw new Error(`Not a SHA-256 hex digest: ${digest}`);
  return `0x${digest}`;
}

/** A `bytes32` value back to a 64-character hex digest. */
export function bytes32ToDigest(value: Hex): string {
  return value.slice(2).toLowerCase();
}

/**
 * Short ASCII text as a left-aligned, zero-padded `bytes32`, matching Solidity's `bytes32 x = "DEED"`.
 */
export function asciiToBytes32(text: string): Hex {
  if (!ASCII_PRINTABLE.test(text) || text.length === 0 || text.length > 32) {
    throw new Error(`Expected 1-32 printable ASCII characters, got "${text}"`);
  }
  return stringToHex(text, { size: 32 });
}

/** On-chain parcel id: keccak256 of the parcel's canonical plot key (see parcels/parcel-metadata.ts). */
export function parcelOnchainId(plotKey: string): Hex {
  return keccak256(stringToHex(plotKey));
}

/**
 * Keyed hash of an identity document number, so the registry can find a duplicate NID without being able to
 * search by it: HMAC-SHA256 under the party pepper, with the type as a prefix so equal numbers of different
 * types never collide.
 */
export function identityIndex(pepper: string, type: string, normalizedNumber: string): string {
  return createHmac('sha256', pepper).update(`identity:${type}:${normalizedNumber}`).digest('hex');
}

/**
 * Pseudonymous on-chain reference for a party: HMAC-SHA256 of the party id under a secret pepper. Without
 * the pepper nobody can link a reference to a party, even knowing every party id.
 */
export function partyReference(pepper: string, partyId: string): Hex {
  return `0x${createHmac('sha256', pepper).update(partyId).digest('hex')}`;
}

/**
 * Deterministic JSON: object keys sorted, `undefined` members dropped, Dates as ISO strings. Two equal
 * values always serialise to the same string, so their hashes match.
 */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(normalise(value));
}

function normalise(value: unknown): unknown {
  if (value === null) return null;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map((item) => (item === undefined ? null : normalise(item)));
  switch (typeof value) {
    case 'string':
    case 'boolean':
      return value;
    case 'number':
      if (!Number.isFinite(value)) throw new Error('canonicalJson cannot encode non-finite numbers');
      return value;
    case 'bigint':
      return value.toString();
    case 'object': {
      const entries = Object.entries(value as Record<string, unknown>)
        .filter(([, member]) => member !== undefined)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
      return Object.fromEntries(entries.map(([key, member]) => [key, normalise(member)]));
    }
    default:
      throw new Error(`canonicalJson cannot encode a ${typeof value}`);
  }
}

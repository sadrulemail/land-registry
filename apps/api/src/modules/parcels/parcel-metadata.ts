import type { Hex } from 'viem';
import { canonicalJson, digestToBytes32, sha256Hex } from '../../common/crypto';
import type { LandUse } from './parcel.entity';

/** Versioned so the fingerprinted fields can change later without old fingerprints becoming ambiguous. */
export const PARCEL_METADATA_SCHEMA = 'landreg.parcel.v1';

export interface ParcelDetails {
  jurisdiction: string;
  titleNumber: string;
  address: string;
  areaSqM: number;
  landUse: LandUse;
}

/**
 * The fingerprint of a parcel's descriptive details, stored in the database and on the ledger. Area is
 * fixed to two decimals so 120 and 120.00 fingerprint identically.
 */
export function parcelMetadataHash(details: ParcelDetails): Hex {
  const canonical = canonicalJson({
    schema: PARCEL_METADATA_SCHEMA,
    jurisdiction: details.jurisdiction,
    titleNumber: details.titleNumber,
    address: details.address,
    areaSqM: details.areaSqM.toFixed(2),
    landUse: details.landUse,
  });
  return digestToBytes32(sha256Hex(canonical));
}

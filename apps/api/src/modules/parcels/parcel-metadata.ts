import type { SurveyType } from '@landreg/contracts';
import type { Hex } from 'viem';
import { normalizeName } from '../../common/bangla';
import { canonicalJson, digestToBytes32, sha256Hex } from '../../common/crypto';
import type { LandUse } from './parcel.entity';

/** Versioned so the fingerprinted fields can change later without old fingerprints becoming ambiguous. */
export const PARCEL_METADATA_SCHEMA = 'landreg.parcel.bd.v1';

/** What identifies a plot in Bangladeshi land records. None of it changes after registration. */
export interface PlotIdentity {
  districtCode: string;
  upazila: string;
  jlNumber: number;
  surveyType: SurveyType;
  dagNumber: string;
}

export interface ParcelDetails extends PlotIdentity {
  mouza: string;
  khatianNumber: string;
  address: string;
  areaDecimals: number;
  landUse: LandUse;
  landClass: string | null;
}

/**
 * The parcel's canonical identity text, e.g. "BD-13:SAVAR/JL-56/RS/DAG-1234". The ledger id is its
 * keccak256, so anyone holding the plot's particulars can recompute the id and look the parcel up. The
 * upazila is upper-cased with its spacing normalised, so "Savar" and " SAVAR " name the same plot.
 */
export function plotKey(identity: PlotIdentity): string {
  const upazila = normalizeName(identity.upazila).toUpperCase();
  return `${identity.districtCode}:${upazila}/JL-${identity.jlNumber}/${identity.surveyType}/DAG-${identity.dagNumber}`;
}

/**
 * The fingerprint of a parcel's details, stored in the database and on the ledger. Area is fixed to four
 * decimals so 8.25 and 8.2500 fingerprint identically.
 */
export function parcelMetadataHash(details: ParcelDetails): Hex {
  const canonical = canonicalJson({
    schema: PARCEL_METADATA_SCHEMA,
    plotKey: plotKey(details),
    mouza: details.mouza,
    khatianNumber: details.khatianNumber,
    address: details.address,
    areaDecimals: details.areaDecimals.toFixed(4),
    landUse: details.landUse,
    landClass: details.landClass,
  });
  return digestToBytes32(sha256Hex(canonical));
}

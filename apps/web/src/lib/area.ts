// Land area units used in Bangladesh, and conversion to decimals (শতাংশ, shotok), the unit the register
// stores. 1 acre = 100 decimals = 43,560 sq ft, so 1 decimal = 435.6 sq ft. The katha and bigha vary by
// region; these are the standard values used in deeds around Dhaka (1 katha = 720 sq ft, 1 bigha = 20
// katha), and the form says so.

export type AreaUnit = 'DECIMAL' | 'ACRE' | 'KATHA' | 'BIGHA' | 'SQ_FT' | 'SQ_M';

export const AREA_UNITS: readonly AreaUnit[] = ['DECIMAL', 'KATHA', 'BIGHA', 'ACRE', 'SQ_FT', 'SQ_M'];

const SQ_FT_PER_DECIMAL = 435.6;
const SQ_M_PER_SQ_FT = 0.09290304;

/** Square feet in one of each unit. */
const SQ_FT: Readonly<Record<AreaUnit, number>> = {
  DECIMAL: SQ_FT_PER_DECIMAL,
  ACRE: 43_560,
  KATHA: 720,
  BIGHA: 14_400,
  SQ_FT: 1,
  SQ_M: 1 / SQ_M_PER_SQ_FT,
};

/** The register keeps four decimal places. */
const DECIMAL_PLACES = 4;

function round(value: number, places: number): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

/** An area in the given unit as decimals, rounded to the register's four places. */
export function toDecimals(value: number, unit: AreaUnit): number {
  return round((value * SQ_FT[unit]) / SQ_FT_PER_DECIMAL, DECIMAL_PLACES);
}

/** An area in decimals expressed in another unit (not rounded). */
export function fromDecimals(decimals: number, unit: AreaUnit): number {
  return (decimals * SQ_FT_PER_DECIMAL) / SQ_FT[unit];
}

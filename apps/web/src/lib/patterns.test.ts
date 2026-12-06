import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CURRENCY_PATTERN,
  ID_NUMBER_PATTERNS,
  INSTRUMENT_NUMBER_PATTERN,
  LAND_RECORD_PATTERN,
  MOBILE_PATTERN,
  OFFICE_REFERENCE_PATTERN,
  TIN_PATTERN,
  UPAZILA_PATTERN,
  YEAR_PATTERN,
} from './patterns';
import { PARTY_ID_TYPES } from './types';

/** How a browser applies a `pattern` attribute: anchored, with the `v` flag. */
const asBrowser = (pattern: string) => new RegExp(`^(?:${pattern})$`, 'v');

function check(pattern: string, accepted: string[], rejected: string[]) {
  const regex = asBrowser(pattern);
  for (const value of accepted) assert.ok(regex.test(value), `${pattern} should accept "${value}"`);
  for (const value of rejected) assert.ok(!regex.test(value), `${pattern} should reject "${value}"`);
}

describe('form patterns', () => {
  it('compile under the v flag browsers use', () => {
    const all = [
      LAND_RECORD_PATTERN,
      UPAZILA_PATTERN,
      OFFICE_REFERENCE_PATTERN,
      INSTRUMENT_NUMBER_PATTERN,
      YEAR_PATTERN,
      TIN_PATTERN,
      MOBILE_PATTERN,
      CURRENCY_PATTERN,
      ...Object.values(ID_NUMBER_PATTERNS),
    ];
    for (const pattern of all) assert.doesNotThrow(() => asBrowser(pattern), pattern);
  });

  it('take dag and khatian numbers in either script, split by "/" or "-"', () => {
    check(
      LAND_RECORD_PATTERN,
      ['1234', '১২৩৪/৫', '845-1', 'K12', '1/2/3/4'],
      ['', '12//3', '/12', '1/2/3/4/5', '12 3', '1234567890123'],
    );
  });

  it('take upazila names as the land office spells them in English', () => {
    check(UPAZILA_PATTERN, ['Savar', "Cox's Bazar Sadar", 'Dhamrai'], ['S', 'সাভার', '1Savar', '']);
  });

  it('take office references and deed numbers with their punctuation', () => {
    check(OFFICE_REFERENCE_PATTERN, ['123/2024', 'Misc.45(2023)', '৪৫/২০২৪'], ['', '/12', '12 34', 'ক১২']);
    check(INSTRUMENT_NUMBER_PATTERN, ['4521', '৪৫২১/২০২৪', 'D-12.3'], ['', '-12', '12(3)']);
    check(YEAR_PATTERN, ['2024', '২০২৪'], ['24', '20245']);
  });

  it('take identity numbers in the lengths each document has', () => {
    assert.deepEqual(Object.keys(ID_NUMBER_PATTERNS).sort(), [...PARTY_ID_TYPES].sort());
    check(
      ID_NUMBER_PATTERNS.NID,
      ['1990123456', '১৯৯০১২৩৪৫৬৭৮৯', '19901234567890123'],
      ['123456789', '12345678901', '1990 123 4567'],
    );
    check(
      ID_NUMBER_PATTERNS.BIRTH_REGISTRATION,
      ['20011234567890123', '২০০১১২৩৪৫৬৭৮৯০১২৩'],
      ['2001123456789012'],
    );
    check(
      ID_NUMBER_PATTERNS.PASSPORT,
      ['A01234567', 'BX0123456'],
      ['A0123456', 'ABC123456', '012345678', 'A012345678'],
    );
    check(ID_NUMBER_PATTERNS.COMPANY_REGISTRATION, ['C-12345/2019', 'TR.123'], ['C', '-12']);
    check(ID_NUMBER_PATTERNS.OTHER, ['ABC', 'X/12'], ['AB']);
    check(TIN_PATTERN, ['123456789012', '১২৩৪৫৬৭৮৯০১২'], ['12345678901', '1234567890123']);
  });

  it('take mobile numbers as people write them', () => {
    check(
      MOBILE_PATTERN,
      ['01711000000', '01711-000000', '+880 1711 000000', '০১৭১১০০০০০০'],
      ['1711', '+88-', 'phone'],
    );
  });

  it('take ISO currency codes', () => {
    check(CURRENCY_PATTERN, ['BDT', 'usd'], ['TK', 'TAKA', '৳']);
  });
});

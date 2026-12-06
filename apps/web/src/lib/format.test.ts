import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createFormatter,
  fiscalYearLabel,
  formatArea,
  formatBanglaDate,
  formatBytes,
  formatCount,
  formatDate,
  formatDateTime,
  formatMoney,
  formatNumber,
  humanize,
  isoDate,
  LOCAL_INTEGER_PATTERN,
  LOCAL_NUMBER_PATTERN,
  parseLocalNumber,
  shortHash,
  toAsciiDigits,
  toBanglaDigits,
} from './format';

describe('digits and numbers', () => {
  it('writes Bangla digits', () => {
    assert.equal(toBanglaDigits('JL 56, 2021'), 'JL ৫৬, ২০২১');
  });

  it('reads Bangla digits back', () => {
    assert.equal(toAsciiDigits('দাগ ১২৩৪/৫'), 'দাগ 1234/5');
    assert.equal(toAsciiDigits(toBanglaDigits('0123456789')), '0123456789');
  });

  it('parses numbers typed in either script, with lakh or thousand commas', () => {
    assert.equal(parseLocalNumber('১২,৫০০.৫০'), 12500.5);
    assert.equal(parseLocalNumber(' 38,50,000 '), 3850000);
    assert.equal(parseLocalNumber('৫'), 5);
    for (const text of ['', '1.2.3', '-5', 'abc', '৫ শতাংশ', '.5']) {
      assert.equal(parseLocalNumber(text), null, text);
    }
  });

  it('gives HTML patterns that accept the same numbers, under the v flag browsers use', () => {
    const number = new RegExp(`^(?:${LOCAL_NUMBER_PATTERN})$`, 'v');
    const integer = new RegExp(`^(?:${LOCAL_INTEGER_PATTERN})$`, 'v');
    assert.ok(number.test('১২,৫০০.৫০') && number.test('12.5'));
    assert.ok(!number.test('12.') && !number.test('x'));
    assert.ok(integer.test('৫৬') && !integer.test('5.6'));
  });

  it('groups in lakhs and crores, as Bangladesh does', () => {
    assert.equal(formatNumber(3_850_000, 'en'), '38,50,000');
    assert.equal(formatNumber(21_500_000, 'bn'), '২,১৫,০০,০০০');
    assert.equal(formatCount(1200, 'en'), '1,200');
    assert.equal(formatNumber(5.25, 'bn'), '৫.২৫');
  });

  it('formats taka with its sign and other currencies by code', () => {
    assert.equal(formatMoney(3_850_000, 'BDT', 'en'), '৳38,50,000');
    assert.equal(formatMoney(450.5, 'BDT', 'bn'), '৳৪৫০.৫');
    assert.equal(formatMoney(640_000, 'USD', 'en'), 'USD 6,40,000');
    assert.equal(formatMoney(null, null, 'en'), '—');
  });

  it('formats sizes', () => {
    assert.equal(formatBytes(750, 'en'), '750 B');
    assert.equal(formatBytes(52_224, 'bn'), '৫১.০ KB');
  });
});

describe('formatArea', () => {
  it('adds square feet to small plots', () => {
    assert.equal(formatArea(5, 'en'), '5 decimals (2,178 sq ft)');
    assert.equal(formatArea(1, 'en'), '1 decimal (436 sq ft)');
    assert.equal(formatArea(5, 'bn'), '৫ শতাংশ (২,১৭৮ বর্গফুট)');
  });

  it('adds acres from one acre up', () => {
    assert.equal(formatArea(150, 'en'), '150 decimals (1.5 acres)');
    assert.equal(formatArea(100, 'en'), '100 decimals (1 acre)');
    assert.equal(formatArea(150, 'bn'), '১৫০ শতাংশ (১.৫ একর)');
  });

  it('keeps the register’s four decimal places', () => {
    assert.equal(formatArea(8.2512, 'en'), '8.2512 decimals (3,594 sq ft)');
  });
});

describe('fiscalYearLabel', () => {
  it('names July–June years by both years', () => {
    assert.equal(fiscalYearLabel(2025, 'en'), '2025-26');
    assert.equal(fiscalYearLabel(2099, 'en'), '2099-00');
    assert.equal(fiscalYearLabel(2026, 'bn'), '২০২৬-২৭');
  });
});

describe('formatDate', () => {
  it('formats calendar dates without shifting them across time zones', () => {
    assert.equal(formatDate('2021-06-30', 'en'), '30 Jun 2021');
    assert.equal(formatDate('2014-01-01', 'bn'), '১ জানুয়ারি ২০১৪');
  });

  it('dates timestamps by the calendar in Bangladesh', () => {
    // 23:30 UTC on 5 December is 05:30 on 6 December in Dhaka.
    assert.equal(formatDate('2026-12-05T23:30:00Z', 'en'), '6 Dec 2026');
    assert.equal(formatDate('2026-12-05T17:59:00Z', 'en'), '5 Dec 2026');
  });

  it('shows a dash for missing or invalid values', () => {
    assert.equal(formatDate(null, 'en'), '—');
    assert.equal(formatDate('not a date', 'en'), '—');
    assert.equal(formatDate('2026-02-30', 'en'), '—');
  });
});

describe('isoDate', () => {
  it('gives the calendar date in Bangladesh, not in UTC', () => {
    assert.equal(isoDate(new Date('2026-12-05T20:00:00Z')), '2026-12-06');
    assert.equal(isoDate(new Date('2026-12-05T17:59:59Z')), '2026-12-05');
  });
});

describe('formatDateTime', () => {
  it('uses a 24-hour clock in Bangladesh time', () => {
    assert.equal(formatDateTime('2026-12-05T08:06:32.000Z', 'en'), '5 Dec 2026, 14:06 (UTC+6)');
    assert.equal(formatDateTime('2026-12-05T20:30:00.000Z', 'bn'), '৬ ডিসেম্বর ২০২৬, ০২:৩০ (বাংলাদেশ সময়)');
  });

  it('shows a calendar date without a time', () => {
    assert.equal(formatDateTime('2021-06-30', 'en'), '30 Jun 2021');
  });
});

describe('formatBanglaDate', () => {
  it('gives the Bangla calendar date', () => {
    assert.equal(formatBanglaDate('2026-12-06', 'bn'), '২১ অগ্রহায়ণ ১৪৩৩ বঙ্গাব্দ');
    assert.equal(formatBanglaDate('2021-06-30', 'en'), '16 Asharh 1428 BS');
    assert.equal(formatBanglaDate(null, 'en'), '—');
  });
});

describe('createFormatter', () => {
  it('binds the language and shows record numbers in the reader’s digits', () => {
    const bn = createFormatter('bn');
    assert.equal(bn.digits('845/1'), '৮৪৫/১');
    assert.equal(bn.digits(null), '—');
    assert.equal(createFormatter('en').digits(56), '56');
    assert.equal(bn.count(3), '৩');
  });
});

describe('identifiers', () => {
  it('shortens hashes, keeping the prefix and both ends', () => {
    assert.equal(shortHash('0x5FbDB2315678afecb367f032d93F642f64180aa3'), '0x5FbD…0aa3');
    assert.equal(shortHash('0xabc'), '0xabc');
    assert.equal(shortHash(undefined), '—');
  });

  it('humanizes codes as a fallback', () => {
    assert.equal(humanize('COURT_ORDER'), 'Court order');
  });
});

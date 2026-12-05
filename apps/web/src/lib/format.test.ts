import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  formatArea,
  formatBytes,
  formatDate,
  formatDateTime,
  formatMoney,
  humanize,
  isoDate,
  plural,
  shortHash,
} from './format';

describe('formatDate', () => {
  it('formats calendar dates without shifting them across time zones', () => {
    assert.equal(formatDate('2021-06-30'), '30 Jun 2021');
    assert.equal(formatDate('2014-01-01'), '1 Jan 2014');
  });

  it('formats timestamps by their UTC date', () => {
    assert.equal(formatDate('2026-12-05T23:30:00Z'), '5 Dec 2026');
  });

  it('shows a dash for missing or invalid values', () => {
    assert.equal(formatDate(null), '—');
    assert.equal(formatDate('not a date'), '—');
  });
});

describe('isoDate', () => {
  it('gives the UTC calendar date', () => {
    assert.equal(isoDate(new Date('2026-12-05T23:59:59Z')), '2026-12-05');
  });
});

describe('formatDateTime', () => {
  it('uses a 24-hour UTC clock', () => {
    assert.equal(formatDateTime('2026-12-05T08:06:32.000Z'), '5 Dec 2026, 08:06 UTC');
  });
});

describe('shortHash', () => {
  it('keeps the prefix and both ends', () => {
    assert.equal(shortHash('0x5FbDB2315678afecb367f032d93F642f64180aa3'), '0x5FbD…0aa3');
    assert.equal(
      shortHash('45d7dc956da1be249c73db2bbd8a4b1f46c4a19ca3dab56c66a4014877f87f77', 6),
      '45d7dc…f87f77',
    );
  });

  it('leaves short values alone', () => {
    assert.equal(shortHash('0xabc'), '0xabc');
    assert.equal(shortHash(undefined), '—');
  });
});

describe('formatArea', () => {
  it('adds hectares from one hectare up', () => {
    assert.equal(formatArea(412.5), '412.5 m²');
    assert.equal(formatArea(48_500), '48,500 m² (4.85 ha)');
  });
});

describe('formatMoney', () => {
  it('formats amounts in their currency', () => {
    assert.equal(formatMoney(640_000, 'USD'), 'US$640,000');
    assert.equal(formatMoney(1250.5, 'GBP'), '£1,250.5');
  });

  it('shows a dash when there is no consideration', () => {
    assert.equal(formatMoney(null, null), '—');
  });
});

describe('small helpers', () => {
  it('humanizes enum codes', () => {
    assert.equal(humanize('COURT_ORDER'), 'Court order');
    assert.equal(humanize('DEED'), 'Deed');
  });

  it('formats sizes and counts', () => {
    assert.equal(formatBytes(750), '750 B');
    assert.equal(formatBytes(52_224), '51.0 KB');
    assert.equal(plural(1, 'parcel'), '1 parcel');
    assert.equal(plural(1200, 'entry', 'entries'), '1,200 entries');
  });
});

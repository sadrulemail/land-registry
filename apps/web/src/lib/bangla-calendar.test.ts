import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { toBanglaDate } from './bangla-calendar';

const at = (iso: string) => toBanglaDate(iso);

describe('toBanglaDate', () => {
  it('starts the year on 14 April', () => {
    assert.deepEqual(at('2026-04-14'), { day: 1, month: 0, year: 1433 });
    assert.deepEqual(at('2026-04-13'), { day: 30, month: 11, year: 1432 });
  });

  it('keeps national days on their fixed Bangla dates', () => {
    // Language Movement Day: 8 Falgun.
    assert.deepEqual(at('2024-02-21'), { day: 8, month: 10, year: 1430 });
    // Independence Day: 12 Chaitra.
    assert.deepEqual(at('2026-03-26'), { day: 12, month: 11, year: 1432 });
    // Victory Day: 1 Poush.
    assert.deepEqual(at('2026-12-16'), { day: 1, month: 8, year: 1433 });
  });

  it('gives today’s date in the revised calendar', () => {
    assert.deepEqual(at('2026-12-06'), { day: 21, month: 7, year: 1433 });
  });

  it('gives Boishakh to Ashwin 31 days and Kartik 30', () => {
    assert.deepEqual(at('2026-05-14'), { day: 31, month: 0, year: 1433 });
    assert.deepEqual(at('2026-05-15'), { day: 1, month: 1, year: 1433 });
    assert.deepEqual(at('2026-10-16'), { day: 31, month: 5, year: 1433 });
    assert.deepEqual(at('2026-10-17'), { day: 1, month: 6, year: 1433 });
    assert.deepEqual(at('2026-11-15'), { day: 30, month: 6, year: 1433 });
  });

  it('gives Falgun 30 days in a leap year and 29 otherwise, so Chaitra always starts on 15 March', () => {
    assert.deepEqual(at('2024-02-29'), { day: 16, month: 10, year: 1430 });
    assert.deepEqual(at('2024-03-14'), { day: 30, month: 10, year: 1430 });
    assert.deepEqual(at('2025-03-14'), { day: 29, month: 10, year: 1431 });
    assert.deepEqual(at('2024-03-15'), { day: 1, month: 11, year: 1430 });
    assert.deepEqual(at('2025-03-15'), { day: 1, month: 11, year: 1431 });
  });

  it('refuses impossible dates', () => {
    assert.equal(at('2026-02-29'), null);
    assert.equal(at('2026-13-01'), null);
    assert.equal(at('06/12/2026'), null);
  });
});

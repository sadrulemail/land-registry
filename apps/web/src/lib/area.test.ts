import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AREA_UNITS, fromDecimals, toDecimals } from './area';

describe('toDecimals', () => {
  it('converts the units used in deeds', () => {
    assert.equal(toDecimals(1, 'ACRE'), 100);
    assert.equal(toDecimals(5, 'DECIMAL'), 5);
    assert.equal(toDecimals(435.6, 'SQ_FT'), 1);
    assert.equal(toDecimals(3, 'KATHA'), 4.9587);
    assert.equal(toDecimals(1, 'BIGHA'), 33.0579);
    assert.equal(toDecimals(40.468564224, 'SQ_M'), 1);
  });

  it('rounds to the four places the register keeps', () => {
    assert.equal(toDecimals(1, 'KATHA'), 1.6529);
  });
});

describe('fromDecimals', () => {
  it('round-trips with toDecimals for every unit', () => {
    for (const unit of AREA_UNITS) {
      assert.ok(Math.abs(toDecimals(fromDecimals(150, unit), unit) - 150) < 1e-9, unit);
    }
  });

  it('gives katha for a Dhaka plot', () => {
    assert.ok(Math.abs(fromDecimals(5, 'KATHA') - 3.025) < 1e-9);
  });
});

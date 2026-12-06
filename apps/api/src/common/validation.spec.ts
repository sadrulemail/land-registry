import { plainToInstance } from 'class-transformer';
import { IsInt, validateSync } from 'class-validator';
import { CleanName, NormalizeReference, ToInteger, todayIso } from './validation';

describe('todayIso', () => {
  it('uses the Dhaka calendar date, which is ahead of UTC until 18:00 UTC', () => {
    // 20:30 UTC on 5 December is 02:30 on 6 December in Dhaka (UTC+6, no daylight saving).
    expect(todayIso(new Date('2026-12-05T20:30:00Z'))).toBe('2026-12-06');
    expect(todayIso(new Date('2026-12-05T17:59:59Z'))).toBe('2026-12-05');
    expect(todayIso(new Date('2026-12-05T18:00:00Z'))).toBe('2026-12-06');
  });

  it('pads months and days', () => {
    expect(todayIso(new Date('2027-01-01T00:00:00Z'))).toBe('2027-01-01');
  });
});

class Sample {
  @ToInteger()
  @IsInt()
  jl: unknown;

  @NormalizeReference()
  reference: unknown;

  @CleanName()
  name: unknown;
}

const sample = (plain: Record<string, unknown>): Sample => plainToInstance(Sample, plain);

describe('ToInteger', () => {
  it('reads Bangla and ASCII digits, with surrounding spaces', () => {
    expect(sample({ jl: '৫৬' }).jl).toBe(56);
    expect(sample({ jl: ' 56 ' }).jl).toBe(56);
    expect(sample({ jl: 56 }).jl).toBe(56);
  });

  it('leaves anything else for the validators to refuse', () => {
    const instance = sample({ jl: '56a' });
    expect(instance.jl).toBe('56a');
    expect(validateSync(instance)).toHaveLength(1);
    expect(sample({ jl: '-5' }).jl).toBe('-5');
    expect(sample({ jl: '1.5' }).jl).toBe('1.5');
  });
});

describe('NormalizeReference and CleanName', () => {
  it('normalise text fields', () => {
    const instance = sample({ reference: ' ৪৫২১ ', name: '  Abdul   Karim ' });
    expect(instance.reference).toBe('4521');
    expect(instance.name).toBe('Abdul Karim');
  });

  it('leave non-strings alone for the validators', () => {
    expect(sample({ reference: 42, name: null }).reference).toBe(42);
  });
});

import { normalizeName, normalizeReference, normalizeText, toAsciiDigits } from './bangla';

describe('toAsciiDigits', () => {
  it('replaces every Bangla digit and keeps everything else', () => {
    expect(toAsciiDigits('০১২৩৪৫৬৭৮৯')).toBe('0123456789');
    expect(toAsciiDigits('দাগ ১২৩/৪')).toBe('দাগ 123/4');
    expect(toAsciiDigits('JL-56')).toBe('JL-56');
  });
});

describe('normalizeText', () => {
  it('stores য় the same way whichever form it was typed in', () => {
    const precomposed = 'সুমাইয়া'; // সুমাইয়া with য় as one code point (U+09DF)
    const decomposed = 'সুমাইয়া'; // the same name with য + nukta
    expect(precomposed).not.toBe(decomposed);
    expect(normalizeText(precomposed)).toBe(normalizeText(decomposed));
    expect(normalizeText(precomposed)).toBe(decomposed); // য় is excluded from composition, so NFC decomposes it
  });

  it('trims', () => {
    expect(normalizeText('  আমিনা  ')).toBe('আমিনা');
  });
});

describe('normalizeName', () => {
  it('collapses inner whitespace', () => {
    expect(normalizeName('  Abdul \t  Karim ')).toBe('Abdul Karim');
  });
});

describe('normalizeReference', () => {
  it('turns Bangla digits to ASCII, drops spaces and upper-cases', () => {
    expect(normalizeReference(' ৯৯০০ ০০০ ০০১ ')).toBe('9900000001');
    expect(normalizeReference('c-118204/2014')).toBe('C-118204/2014');
    expect(normalizeReference('৮৪৫/১')).toBe('845/1');
  });
});

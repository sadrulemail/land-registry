import {
  isValidIdNumber,
  LAND_RECORD_NUMBER,
  maskIdentifier,
  normalizeBdMobile,
  TIN,
  UPAZILA_NAME,
} from './bd-identifiers';

describe('isValidIdNumber', () => {
  it.each([
    ['NID', '1234567890', true],
    ['NID', '1234567890123', true],
    ['NID', '19901234567890123', true],
    ['NID', '123456789', false],
    ['NID', '12345678901', false],
    ['NID', '123456789012345', false],
    ['NID', '12345678AB', false],
    ['BIRTH_REGISTRATION', '20011234567890123', true],
    ['BIRTH_REGISTRATION', '1234567890', false],
    ['PASSPORT', 'A01234567', true],
    ['PASSPORT', 'BX0123456', true],
    ['PASSPORT', 'A0123456', false],
    ['PASSPORT', 'ABC123456', false],
    ['PASSPORT', '123456789', false],
    ['COMPANY_REGISTRATION', 'C-118204/2014', true],
    ['COMPANY_REGISTRATION', '-118204', false],
    ['OTHER', 'TL-0042/2020', true],
    ['OTHER', 'AB', false],
    ['UNKNOWN', '1234567890', false],
  ])('%s %s → %s', (type, number, valid) => {
    expect(isValidIdNumber(type, number)).toBe(valid);
  });
});

describe('TIN', () => {
  it('is 12 digits', () => {
    expect(TIN.test('123456789012')).toBe(true);
    expect(TIN.test('12345678901')).toBe(false);
    expect(TIN.test('1234567890123')).toBe(false);
  });
});

describe('normalizeBdMobile', () => {
  it.each([
    ['01711-000000', '+8801711000000'],
    ['+880 1711 000000', '+8801711000000'],
    ['8801911000000', '+8801911000000'],
    ['(013) 1100-0000', '+8801311000000'],
    ['০১৮১১০০০০০০', '+8801811000000'],
  ])('%s → %s', (input, expected) => {
    expect(normalizeBdMobile(input)).toBe(expected);
  });

  it.each(['01211000000', '0171100000', '017110000000', '+447700900000', '02-9550000'])(
    'refuses %s',
    (input) => {
      expect(normalizeBdMobile(input)).toBeNull();
    },
  );
});

describe('maskIdentifier', () => {
  it('shows only the last four characters', () => {
    expect(maskIdentifier('9900000001')).toBe('••••••0001');
    expect(maskIdentifier('9900000001')).not.toContain('99000');
  });
});

describe('LAND_RECORD_NUMBER', () => {
  it.each(['1234', '845/1', '12-A', '2210', 'K/12/3'])('accepts %s', (value) => {
    expect(LAND_RECORD_NUMBER.test(value)).toBe(true);
  });

  it.each(['', '845/', '/1', '12 34', '1/2/3/4/5', 'দাগ'])('refuses %s', (value) => {
    expect(LAND_RECORD_NUMBER.test(value)).toBe(false);
  });
});

describe('UPAZILA_NAME', () => {
  it.each(['Savar', "Cox's Bazar Sadar", 'Gazipur Sadar', 'Kotwali-Chattogram'])('accepts %s', (value) => {
    expect(UPAZILA_NAME.test(value)).toBe(true);
  });

  it.each(['S', 'সাভার', '1 Savar', 'Savar;drop'])('refuses %s', (value) => {
    expect(UPAZILA_NAME.test(value)).toBe(false);
  });
});

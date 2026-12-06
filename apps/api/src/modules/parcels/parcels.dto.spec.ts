import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { validationMessages } from '../../common/validation';
import { LandUse } from './parcel.entity';
import { RegisterParcelDto } from './parcels.dto';

const parse = (plain: Record<string, unknown>) => {
  const dto = plainToInstance(RegisterParcelDto, plain);
  return {
    dto,
    errors: validationMessages(validateSync(dto, { whitelist: true, forbidNonWhitelisted: true })),
  };
};

const valid = {
  districtCode: 'bd-13',
  upazila: '  Savar ',
  mouza: 'শিমুলতলা',
  jlNumber: '৫৬',
  surveyType: 'rs',
  dagNumber: '৮৪৫/১',
  khatianNumber: ' 512 ',
  address: 'Holding 14, Shimultola Road, Savar, Dhaka',
  areaDecimals: 5.25,
  landUse: LandUse.Residential,
  ownerPartyId: '1f0c7f0e-7d1c-4d65-9c9a-2a6f0b9d3e11',
  ownedSince: '2014-03-12',
};

describe('RegisterParcelDto', () => {
  it('accepts Bangla digits and normalises every identifying field', () => {
    const { dto, errors } = parse(valid);
    expect(errors).toEqual([]);
    expect(dto).toMatchObject({
      districtCode: 'BD-13',
      upazila: 'Savar',
      jlNumber: 56,
      surveyType: 'RS',
      dagNumber: '845/1',
      khatianNumber: '512',
    });
  });

  it.each<[string, Record<string, unknown>]>([
    ['an unknown district', { districtCode: 'BD-65' }],
    ['a division code', { districtCode: 'BD-C' }],
    ['a Bangla upazila name', { upazila: 'সাভার' }],
    ['JL 0', { jlNumber: 0 }],
    ['JL 10000', { jlNumber: 10_000 }],
    ['an unknown survey', { surveyType: 'MRR' }],
    ['a dag with spaces inside words', { dagNumber: 'দাগ ১২' }],
    ['a zero area', { areaDecimals: 0 }],
    ['too many decimal places', { areaDecimals: 1.23456 }],
    ['an impossible date', { ownedSince: '2014-02-30' }],
  ])('refuses %s', (_case, change) => {
    expect(parse({ ...valid, ...change }).errors).not.toEqual([]);
  });
});

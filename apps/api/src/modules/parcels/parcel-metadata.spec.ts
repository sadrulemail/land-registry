import { type ParcelDetails, parcelMetadataHash, plotKey } from './parcel-metadata';
import { LandUse } from './parcel.entity';

const details: ParcelDetails = {
  districtCode: 'BD-13',
  upazila: 'Savar',
  jlNumber: 56,
  surveyType: 'RS',
  dagNumber: '1234',
  mouza: 'Shimultola',
  khatianNumber: '512',
  address: 'Holding 14, Shimultola Road, Savar, Dhaka',
  areaDecimals: 5,
  landUse: LandUse.Residential,
  landClass: 'Bhiti',
};

describe('plotKey', () => {
  it('names the plot by district, upazila, JL, survey and dag', () => {
    expect(plotKey(details)).toBe('BD-13:SAVAR/JL-56/RS/DAG-1234');
  });

  it('ignores the case and spacing of the upazila', () => {
    expect(plotKey({ ...details, upazila: '  gazipur   sadar ' })).toBe(
      plotKey({ ...details, upazila: 'Gazipur Sadar' }),
    );
  });

  it('keeps plots of different surveys apart', () => {
    expect(plotKey({ ...details, surveyType: 'BS' })).not.toBe(plotKey(details));
  });
});

describe('parcelMetadataHash', () => {
  it('is a bytes32 hex value and stable', () => {
    expect(parcelMetadataHash(details)).toMatch(/^0x[0-9a-f]{64}$/);
    expect(parcelMetadataHash({ ...details })).toBe(parcelMetadataHash(details));
  });

  it('fingerprints the area at four decimals', () => {
    expect(parcelMetadataHash({ ...details, areaDecimals: 5.0 })).toBe(parcelMetadataHash(details));
    expect(parcelMetadataHash({ ...details, areaDecimals: 5.0001 })).not.toBe(parcelMetadataHash(details));
  });

  it.each<[string, Partial<ParcelDetails>]>([
    ['khatian', { khatianNumber: '2210' }],
    ['mouza', { mouza: 'Bhakurta' }],
    ['address', { address: 'Holding 15, Shimultola Road, Savar, Dhaka' }],
    ['land use', { landUse: LandUse.Commercial }],
    ['land class', { landClass: null }],
    ['dag', { dagNumber: '1235' }],
  ])('changes when the %s changes', (_field, change) => {
    expect(parcelMetadataHash({ ...details, ...change })).not.toBe(parcelMetadataHash(details));
  });
});

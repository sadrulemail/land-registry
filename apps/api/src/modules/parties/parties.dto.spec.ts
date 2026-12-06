import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { validationMessages } from '../../common/validation';
import { CreatePartyDto } from './parties.dto';
import { partyIdentityProblem } from './parties.service';
import { GuardianRelation, PartyIdType, PartyKind } from './party.entity';

const parse = (plain: Record<string, unknown>) => {
  const dto = plainToInstance(CreatePartyDto, plain);
  return {
    dto,
    errors: validationMessages(validateSync(dto, { whitelist: true, forbidNonWhitelisted: true })),
  };
};

const person = {
  kind: PartyKind.Person,
  displayName: 'Sumaiya Akter',
  nameBn: 'সুমাইয়া আক্তার',
  guardianName: 'Mizanur Rahman',
  guardianRelation: GuardianRelation.Husband,
  idType: PartyIdType.Nid,
  idNumber: '৯৯০০ ০০০ ০০২',
};

describe('CreatePartyDto', () => {
  it('accepts a person with Bangla name, guardian and NID, normalising the number', () => {
    const { dto, errors } = parse(person);
    expect(errors).toEqual([]);
    expect(dto.idNumber).toBe('9900000002');
    expect(dto.nameBn).toBe('সুমাইয়া আক্তার'.normalize('NFC'));
  });

  it('needs the guardian name and relation together, and the id type and number together', () => {
    expect(parse({ ...person, guardianRelation: undefined }).errors).not.toEqual([]);
    expect(parse({ ...person, guardianName: undefined }).errors).not.toEqual([]);
    expect(parse({ ...person, idNumber: undefined }).errors).not.toEqual([]);
    expect(parse({ ...person, idType: undefined }).errors).not.toEqual([]);
  });

  it('checks the number against its type', () => {
    expect(parse({ ...person, idNumber: '12345' }).errors).toHaveLength(1);
    expect(parse({ ...person, idType: PartyIdType.Passport, idNumber: 'a01234567' }).errors).toEqual([]);
    expect(
      parse({ ...person, idType: PartyIdType.BirthRegistration, idNumber: '9900000002' }).errors,
    ).toHaveLength(1);
  });

  it('stores mobile numbers in E.164 and refuses foreign ones', () => {
    expect(parse({ ...person, phone: '01711-000000' }).dto.phone).toBe('+8801711000000');
    expect(parse({ ...person, phone: '+44 7700 900000' }).errors).toHaveLength(1);
  });

  it('checks the e-TIN', () => {
    expect(parse({ ...person, tin: '১২৩৪৫৬৭৮৯০১২' }).dto.tin).toBe('123456789012');
    expect(parse({ ...person, tin: '1234' }).errors).toHaveLength(1);
  });

  it('refuses unknown fields', () => {
    expect(parse({ ...person, religion: 'x' }).errors).toHaveLength(1);
  });
});

describe('partyIdentityProblem', () => {
  it('accepts matching identities', () => {
    expect(partyIdentityProblem(parse(person).dto)).toBeNull();
    expect(
      partyIdentityProblem(
        parse({
          kind: PartyKind.Company,
          displayName: 'Shapla Demo Holdings Ltd',
          idType: PartyIdType.CompanyRegistration,
          idNumber: 'C-118204/2014',
        }).dto,
      ),
    ).toBeNull();
  });

  it.each<[string, Record<string, unknown>]>([
    ['GUARDIAN_FOR_PEOPLE_ONLY', { kind: PartyKind.Company, idType: undefined, idNumber: undefined }],
    [
      'PERSONAL_ID_FOR_PEOPLE_ONLY',
      { kind: PartyKind.Trust, guardianName: undefined, guardianRelation: undefined },
    ],
    ['COMPANY_ID_FOR_ORGANISATIONS', { idType: PartyIdType.CompanyRegistration, idNumber: 'C-1/2014' }],
  ])('refuses with %s', (code, change) => {
    expect(partyIdentityProblem(parse({ ...person, ...change }).dto)?.code).toBe(code);
  });
});

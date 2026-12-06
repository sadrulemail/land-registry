import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  ValidateBy,
  ValidateIf,
  type ValidationArguments,
} from 'class-validator';
import { isValidIdNumber, normalizeBdMobile, TIN } from '../../common/bd-identifiers';
import { PageQueryDto } from '../../common/pagination.dto';
import { CleanName, NormalizeReference, ToLowerCase, Trim } from '../../common/validation';
import { GuardianRelation, PartyIdType, PartyKind } from './party.entity';

const BD_MOBILE_E164 = /^\+8801[3-9]\d{8}$/;

/** Normalises a mobile number to +8801XXXXXXXXX; anything unrecognisable is left for @Matches to reject. */
const ToBdMobile = (): PropertyDecorator =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? (normalizeBdMobile(value) ?? value) : value,
  );

/** The identity number has the format of the chosen `idType` (see common/bd-identifiers.ts). */
const MatchesIdType = (): PropertyDecorator =>
  ValidateBy({
    name: 'matchesIdType',
    validator: {
      validate: (value: unknown, args?: ValidationArguments) =>
        typeof value === 'string' &&
        isValidIdNumber(String((args?.object as { idType?: unknown }).idType), value),
      defaultMessage: () =>
        'idNumber does not match its type: an NID has 10, 13 or 17 digits, a birth registration number 17',
    },
  });

export class CreatePartyDto {
  @IsEnum(PartyKind)
  kind: PartyKind;

  /** Full legal name in English, as on the NID or the company's registration. */
  @CleanName()
  @IsString()
  @Length(2, 200)
  displayName: string;

  /** Name in Bangla, as written in deeds and the khatian. */
  @IsOptional()
  @CleanName()
  @IsString()
  @Length(2, 200)
  nameBn?: string;

  /** Father's, mother's or husband's name. Give it with `guardianRelation`; people only. */
  @ValidateIf((dto: CreatePartyDto) => dto.guardianName !== undefined || dto.guardianRelation !== undefined)
  @CleanName()
  @IsString()
  @Length(2, 200)
  guardianName?: string;

  @ValidateIf((dto: CreatePartyDto) => dto.guardianName !== undefined || dto.guardianRelation !== undefined)
  @IsEnum(GuardianRelation)
  guardianRelation?: GuardianRelation;

  /** Give it with `idNumber`. */
  @ValidateIf((dto: CreatePartyDto) => dto.idType !== undefined || dto.idNumber !== undefined)
  @IsEnum(PartyIdType)
  idType?: PartyIdType;

  /** Bangla digits and spaces are accepted; the number is stored as ASCII digits. */
  @ValidateIf((dto: CreatePartyDto) => dto.idType !== undefined || dto.idNumber !== undefined)
  @NormalizeReference()
  @MatchesIdType()
  idNumber?: string;

  /** e-TIN, 12 digits. */
  @IsOptional()
  @NormalizeReference()
  @Matches(TIN, { message: 'tin must be a 12-digit e-TIN' })
  tin?: string;

  /** Bangladeshi mobile number, e.g. 01711-000000; stored as +8801711000000. */
  @IsOptional()
  @ToBdMobile()
  @Matches(BD_MOBILE_E164, { message: 'phone must be a Bangladeshi mobile number, e.g. 01711-000000' })
  phone?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @Length(5, 300)
  postalAddress?: string;

  @IsOptional()
  @ToLowerCase()
  @IsEmail({ require_tld: false })
  @MaxLength(254)
  contactEmail?: string;
}

export class PartyListQueryDto extends PageQueryDto {
  /** Matches anywhere in the English or Bangla name, case-insensitively. */
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsEnum(PartyKind)
  kind?: PartyKind;

  /**
   * Exact identity number (NID, birth registration, passport...). Only roles that may see contact details
   * can search by it.
   */
  @IsOptional()
  @NormalizeReference()
  @Matches(/^[A-Z0-9/.-]{3,40}$/, { message: 'idNumber must be 3 to 40 letters, digits, "/", "." or "-"' })
  idNumber?: string;
}

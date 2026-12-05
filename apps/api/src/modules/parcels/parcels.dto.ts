import {
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PageQueryDto } from '../../common/pagination.dto';
import { IsCalendarDate, ToUpperCase, Trim } from '../../common/validation';
import { LandUse } from './parcel.entity';

const JURISDICTION = /^[A-Z]{2}-[A-Z0-9]{1,13}$/;
const TITLE_NUMBER = /^[A-Z0-9][A-Z0-9/.-]{0,63}$/;
const MAX_AREA_SQ_M = 1e11;

export class RegisterParcelDto {
  /** Registry jurisdiction, e.g. GB-MBK (country code, hyphen, district). */
  @ToUpperCase()
  @Matches(JURISDICTION, { message: 'jurisdiction must look like XX-DISTRICT, e.g. GB-MBK' })
  jurisdiction: string;

  /** Title number exactly as it appears in the official land register. */
  @ToUpperCase()
  @Matches(TITLE_NUMBER, { message: 'titleNumber may contain letters, digits, "/", "." and "-"' })
  titleNumber: string;

  @Trim()
  @IsString()
  @Length(5, 300)
  address: string;

  @IsNumber({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false })
  @IsPositive()
  @Max(MAX_AREA_SQ_M)
  areaSqM: number;

  @IsEnum(LandUse)
  landUse: LandUse;

  /** The party the official register shows as owner. */
  @IsUUID()
  ownerPartyId: string;

  /** Date the owner's title began, from the register (YYYY-MM-DD). */
  @IsCalendarDate()
  ownedSince: string;
}

/** Corrects descriptive details. Ownership never changes here: only a transfer can change it. */
export class UpdateParcelDto {
  @IsOptional()
  @Trim()
  @IsString()
  @Length(5, 300)
  address?: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false })
  @IsPositive()
  @Max(MAX_AREA_SQ_M)
  areaSqM?: number;

  @IsOptional()
  @IsEnum(LandUse)
  landUse?: LandUse;

  /** The version you edited; the update is refused if someone changed the parcel since. */
  @IsInt()
  @Min(1)
  version: number;
}

export class ParcelListQueryDto extends PageQueryDto {
  /** Matches title number or address, case-insensitively. */
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @ToUpperCase()
  @Matches(JURISDICTION)
  jurisdiction?: string;

  @IsOptional()
  @IsUUID()
  ownerPartyId?: string;
}

import { DISTRICT_CODES, SURVEY_TYPES, type SurveyType } from '@landreg/contracts';
import {
  IsEnum,
  IsIn,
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
import { LAND_RECORD_NUMBER, UPAZILA_NAME } from '../../common/bd-identifiers';
import { PageQueryDto } from '../../common/pagination.dto';
import {
  CleanName,
  IsCalendarDate,
  NormalizeReference,
  ToInteger,
  ToUpperCase,
  Trim,
} from '../../common/validation';
import { LandUse } from './parcel.entity';

/** 100,000 acres: far above any single plot, low enough to catch a unit mistake. */
const MAX_AREA_DECIMALS = 10_000_000;
const RECORD_NUMBER_MESSAGE = '$property may contain digits and letters, split by "/" or "-"';

export class RegisterParcelDto {
  /** ISO 3166-2:BD district code, e.g. BD-13 for Dhaka. */
  @ToUpperCase()
  @IsIn(DISTRICT_CODES, { message: 'districtCode must be an ISO 3166-2:BD district code, BD-01 to BD-64' })
  districtCode: string;

  /** The upazila's official English name, e.g. Savar. Part of the plot's ledger id. */
  @CleanName()
  @Matches(UPAZILA_NAME, { message: "upazila must be the upazila's English name, e.g. Savar" })
  upazila: string;

  /** Mouza name, in Bangla or English. */
  @CleanName()
  @IsString()
  @Length(2, 80)
  mouza: string;

  /** The mouza's JL (jurisdiction list) number. Bangla digits are accepted. */
  @ToInteger()
  @IsInt()
  @Min(1)
  @Max(9999)
  jlNumber: number;

  /** The survey the dag and khatian numbers belong to. */
  @ToUpperCase()
  @IsIn(SURVEY_TYPES)
  surveyType: SurveyType;

  /** Dag (plot) number in that survey. Bangla digits are accepted. */
  @NormalizeReference()
  @Matches(LAND_RECORD_NUMBER, { message: RECORD_NUMBER_MESSAGE })
  dagNumber: string;

  /** Khatian (record of rights) number the plot is recorded in. Bangla digits are accepted. */
  @NormalizeReference()
  @Matches(LAND_RECORD_NUMBER, { message: RECORD_NUMBER_MESSAGE })
  khatianNumber: string;

  /** Village or road and holding number. */
  @Trim()
  @IsString()
  @Length(5, 300)
  address: string;

  /** Area in decimals (shotok). One acre is 100 decimals. */
  @IsNumber({ maxDecimalPlaces: 4, allowNaN: false, allowInfinity: false })
  @IsPositive()
  @Max(MAX_AREA_DECIMALS)
  areaDecimals: number;

  @IsEnum(LandUse)
  landUse: LandUse;

  /** Land class as written in the khatian, e.g. nal, bhiti, bari. */
  @IsOptional()
  @CleanName()
  @IsString()
  @Length(1, 40)
  landClass?: string;

  /** The party the khatian and the deeds show as owner. */
  @IsUUID()
  ownerPartyId: string;

  /** Date the owner's title began, from the deed or the khatian (YYYY-MM-DD). */
  @IsCalendarDate()
  ownedSince: string;
}

/**
 * Corrects descriptive details. What identifies the plot (district, upazila, JL, survey, dag) never changes,
 * and neither does ownership: only a transfer can change it.
 */
export class UpdateParcelDto {
  @IsOptional()
  @CleanName()
  @IsString()
  @Length(2, 80)
  mouza?: string;

  @IsOptional()
  @NormalizeReference()
  @Matches(LAND_RECORD_NUMBER, { message: RECORD_NUMBER_MESSAGE })
  khatianNumber?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @Length(5, 300)
  address?: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4, allowNaN: false, allowInfinity: false })
  @IsPositive()
  @Max(MAX_AREA_DECIMALS)
  areaDecimals?: number;

  @IsOptional()
  @IsEnum(LandUse)
  landUse?: LandUse;

  /** An empty string clears the land class. */
  @IsOptional()
  @CleanName()
  @IsString()
  @MaxLength(40)
  landClass?: string;

  /** The version you edited; the update is refused if someone changed the parcel since. */
  @IsInt()
  @Min(1)
  version: number;
}

export class ParcelListQueryDto extends PageQueryDto {
  /** Matches mouza, address, khatian or plot key (which holds the upazila, JL and dag), case-insensitively. */
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @ToUpperCase()
  @IsIn(DISTRICT_CODES)
  districtCode?: string;

  @IsOptional()
  @ToUpperCase()
  @IsIn(SURVEY_TYPES)
  surveyType?: SurveyType;

  @IsOptional()
  @IsUUID()
  ownerPartyId?: string;
}

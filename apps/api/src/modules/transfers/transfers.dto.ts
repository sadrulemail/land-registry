import {
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PageQueryDto } from '../../common/pagination.dto';
import {
  CleanName,
  IsCalendarDate,
  NormalizeReference,
  ToInteger,
  ToUpperCase,
  Trim,
} from '../../common/validation';
import { CancelReason, InstrumentType, TransferStatus } from './transfer.entity';

export class InitiateTransferDto {
  @IsUUID()
  parcelId: string;

  /** The party the parcel is being transferred to. */
  @IsUUID()
  toPartyId: string;

  /** The instrument (deed, decree, succession certificate), already recorded against this parcel as DEED. */
  @IsUUID()
  deedDocumentId: string;

  /** What kind of instrument it is: sale deed, heba, partition, succession, court decree... */
  @IsEnum(InstrumentType)
  instrumentType: InstrumentType;

  /**
   * Deed number at the sub-registry office (or the decree or certificate number). Required, with the year
   * and the office, for instruments that must be registered. Bangla digits are accepted.
   */
  @IsOptional()
  @NormalizeReference()
  @Matches(/^[A-Z0-9][A-Z0-9/.-]{0,39}$/, {
    message: 'instrumentNumber may contain digits and letters, split by "/", "." or "-"',
  })
  instrumentNumber?: string;

  /** Year of registration: deed numbers restart every year. */
  @IsOptional()
  @ToInteger()
  @IsInt()
  @Min(1800)
  @Max(2200)
  instrumentYear?: number;

  /** The sub-registry office, court or office that issued the instrument, e.g. "Savar Sub-Registry Office". */
  @IsOptional()
  @CleanName()
  @IsString()
  @Length(3, 120)
  issuingOffice?: string;

  /** Legal completion date stated in the deed (YYYY-MM-DD). */
  @IsCalendarDate()
  completionDate: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(1e15)
  consideration?: number;

  /** ISO 4217 currency code, required with a consideration: BDT for taka. */
  @IsOptional()
  @ToUpperCase()
  @Matches(/^[A-Z]{3}$/, { message: 'currency must be a three-letter ISO 4217 code' })
  currency?: string;
}

export class CancelTransferDto {
  @IsEnum(CancelReason)
  reason: CancelReason;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class TransferListQueryDto extends PageQueryDto {
  @IsOptional()
  @IsEnum(TransferStatus)
  status?: TransferStatus;

  @IsOptional()
  @IsUUID()
  parcelId?: string;
}

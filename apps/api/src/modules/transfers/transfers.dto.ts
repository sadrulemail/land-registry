import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PageQueryDto } from '../../common/pagination.dto';
import { IsCalendarDate, ToUpperCase, Trim } from '../../common/validation';
import { CancelReason, TransferStatus } from './transfer.entity';

export class InitiateTransferDto {
  @IsUUID()
  parcelId: string;

  /** The party the parcel is being transferred to. */
  @IsUUID()
  toPartyId: string;

  /** The executed deed, already recorded against this parcel as a DEED document. */
  @IsUUID()
  deedDocumentId: string;

  /** Legal completion date stated in the deed (YYYY-MM-DD). */
  @IsCalendarDate()
  completionDate: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(1e15)
  consideration?: number;

  /** ISO 4217 currency code, required with a consideration. */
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

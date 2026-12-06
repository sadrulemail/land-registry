import {
  IsBoolean,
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
import { LAND_RECORD_NUMBER } from '../../common/bd-identifiers';
import { CleanName, IsCalendarDate, NormalizeReference, ToInteger, Trim } from '../../common/validation';
import { EncumbranceKind } from './land-record-status';

/** Case, receipt and memo numbers as land offices, courts and banks write them: "1234/IX-I/2025-26". */
const OFFICE_REFERENCE = /^[A-Z0-9][A-Z0-9/.()-]{0,63}$/;
const OFFICE_REFERENCE_MESSAGE = '$property may contain digits, letters, "/", ".", "-" and brackets';

/* ── Mutation (namjari) ─────────────────────────────────────────────────────────────────────────────── */

/** An application by the current owner to be recorded in the khatian. */
export class ApplyMutationDto {
  /** Case number from the AC (Land) office or the e-mutation system. Bangla digits are accepted. */
  @NormalizeReference()
  @Matches(OFFICE_REFERENCE, { message: OFFICE_REFERENCE_MESSAGE })
  caseNumber: string;

  /** The AC (Land) or circle office, e.g. "AC (Land) Office, Savar". */
  @CleanName()
  @IsString()
  @Length(3, 120)
  office: string;

  @IsCalendarDate()
  appliedOn: string;
}

export class ApproveMutationDto {
  @IsCalendarDate()
  decidedOn: string;

  /** The khatian the approval created. Bangla digits are accepted. */
  @NormalizeReference()
  @Matches(LAND_RECORD_NUMBER, { message: '$property may contain digits and letters, split by "/" or "-"' })
  newKhatianNumber: string;

  /** DCR (duplicate carbon receipt) number for the mutation fee. */
  @IsOptional()
  @NormalizeReference()
  @Matches(OFFICE_REFERENCE, { message: OFFICE_REFERENCE_MESSAGE })
  dcrNumber?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class RejectMutationDto {
  @IsCalendarDate()
  decidedOn: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  note?: string;
}

/* ── Land development tax ───────────────────────────────────────────────────────────────────────────── */

export class RecordLandTaxDto {
  /** First year of the fiscal year paid for: 2025 for 2025-26. */
  @ToInteger()
  @IsInt()
  @Min(1972)
  @Max(2200)
  fiscalYear: number;

  /** Amount in taka; zero for an exemption. */
  @IsNumber({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(1e12)
  amount: number;

  /** Agricultural holdings within the statutory limit are exempt; record the exemption instead of a receipt. */
  @IsOptional()
  @IsBoolean()
  exempt?: boolean;

  /** Receipt (dakhila) number; required unless exempt. */
  @IsOptional()
  @NormalizeReference()
  @Matches(OFFICE_REFERENCE, { message: OFFICE_REFERENCE_MESSAGE })
  receiptNumber?: string;

  /** Date of payment (or of the exemption). */
  @IsCalendarDate()
  paidOn: string;

  /** A LAND_TAX_RECEIPT document already anchored to this parcel. */
  @IsOptional()
  @IsUUID()
  documentId?: string;
}

export class VoidLandTaxDto {
  @Trim()
  @IsString()
  @Length(3, 500)
  reason: string;
}

/* ── Encumbrances ───────────────────────────────────────────────────────────────────────────────────── */

export class RecordEncumbranceDto {
  @IsEnum(EncumbranceKind)
  kind: EncumbranceKind;

  /** Whether it stops transfers until released. Defaults by kind: mortgages and court orders do. */
  @IsOptional()
  @IsBoolean()
  blocksTransfer?: boolean;

  /** Case, suit, memo or loan reference. */
  @Trim()
  @IsString()
  @Length(1, 100)
  reference: string;

  /** The court, bank or office that imposed it. */
  @CleanName()
  @IsString()
  @Length(3, 200)
  authority: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(1000)
  details?: string;

  @IsCalendarDate()
  effectiveFrom: string;

  /** The order or agreement, already anchored to this parcel. */
  @IsOptional()
  @IsUUID()
  documentId?: string;
}

export class ReleaseEncumbranceDto {
  @IsCalendarDate()
  releasedOn: string;

  /** Release order, satisfaction memo or redemption reference. */
  @IsOptional()
  @Trim()
  @IsString()
  @Length(1, 100)
  releaseReference?: string;

  /** The release document, already anchored to this parcel. */
  @IsOptional()
  @IsUUID()
  releaseDocumentId?: string;
}

import { IsEmail, IsEnum, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { PageQueryDto } from '../../common/pagination.dto';
import { ToLowerCase, Trim } from '../../common/validation';
import { PartyKind } from './party.entity';

export class CreatePartyDto {
  @IsEnum(PartyKind)
  kind: PartyKind;

  /** Full legal name of the person or organisation. */
  @Trim()
  @IsString()
  @Length(2, 200)
  displayName: string;

  @IsOptional()
  @ToLowerCase()
  @IsEmail({ require_tld: false })
  @MaxLength(254)
  contactEmail?: string;
}

export class PartyListQueryDto extends PageQueryDto {
  /** Matches anywhere in the name, case-insensitively. */
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsEnum(PartyKind)
  kind?: PartyKind;
}

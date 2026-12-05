import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import { Role } from '../../common/auth/role';
import { PageQueryDto } from '../../common/pagination.dto';
import { ToLowerCase, Trim } from '../../common/validation';
import { OrganizationKind } from './organization.entity';

export class CreateOrganizationDto {
  @Trim()
  @IsString()
  @Length(2, 120)
  name: string;

  @IsEnum(OrganizationKind)
  kind: OrganizationKind;
}

export class CreateUserDto {
  @ToLowerCase()
  @IsEmail({ require_tld: false })
  @MaxLength(254)
  email: string;

  @Trim()
  @IsString()
  @Length(2, 120)
  name: string;

  /** At least 12 characters. */
  @IsString()
  @Length(12, 128)
  password: string;

  @IsEnum(Role)
  role: Role;

  @IsUUID()
  organizationId: string;

  /** Required for registrars and conveyancers: the reference of their ledger signing key. */
  @IsOptional()
  @Matches(/^SIGNER_KEY_[A-Z0-9_]{1,48}$/, { message: 'signerKeyRef must look like SIGNER_KEY_<NAME>' })
  signerKeyRef?: string;
}

export class SetUserStatusDto {
  @IsBoolean()
  isActive: boolean;
}

export class UserListQueryDto extends PageQueryDto {
  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @IsOptional()
  @IsUUID()
  organizationId?: string;
}

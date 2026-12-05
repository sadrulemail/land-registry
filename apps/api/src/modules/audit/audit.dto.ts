import { IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { PageQueryDto } from '../../common/pagination.dto';
import { Trim } from '../../common/validation';
import { AUDIT_ENTITY_TYPES, type AuditEntityType } from './audit-events';

export class AuditQueryDto extends PageQueryDto {
  @IsOptional()
  @IsIn(AUDIT_ENTITY_TYPES)
  entityType?: AuditEntityType;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  entityId?: string;

  @IsOptional()
  @Matches(/^[A-Z_]{3,64}$/)
  action?: string;
}

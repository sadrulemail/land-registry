import { Controller, Get, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Ctx, Roles } from '../../common/auth/decorators';
import { Role } from '../../common/auth/role';
import type { Page } from '../../common/pagination.dto';
import type { RequestContext } from '../../common/request-context';
import { AuditQueryDto } from './audit.dto';
import { AuditService } from './audit.service';
import type { AuditCheckpointView, AuditEntryView, AuditVerificationView } from './audit.views';

@ApiTags('audit')
@Controller('audit')
@Roles(Role.Admin, Role.Registrar, Role.Auditor)
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  /** Audit entries, newest first. */
  @Get()
  list(@Query() query: AuditQueryDto): Promise<Page<AuditEntryView>> {
    return this.audit.list(query);
  }

  /** Re-hashes the whole log and compares it with the latest checkpoint on the ledger. */
  @Get('verify')
  verify(): Promise<AuditVerificationView> {
    return this.audit.verify();
  }

  @Get('checkpoints')
  listCheckpoints(): Promise<AuditCheckpointView[]> {
    return this.audit.listCheckpoints();
  }

  /** Anchors the log's current head hash on the ledger. */
  @Post('checkpoints')
  @Roles(Role.Registrar)
  recordCheckpoint(@Ctx() context: RequestContext): Promise<AuditCheckpointView> {
    return this.audit.recordCheckpoint(context);
  }
}

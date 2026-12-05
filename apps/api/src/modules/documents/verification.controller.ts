import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../../common/auth/decorators';
import { Sha256ParamDto } from './documents.dto';
import { DocumentsService } from './documents.service';
import type { DocumentVerificationView } from './documents.views';

/** Open to anyone: lets a buyer, bank or court check a document without an account. */
@ApiTags('verification')
@Controller('verify')
@Public()
export class VerificationController {
  constructor(private readonly documents: DocumentsService) {}

  /** Checks a document's SHA-256 fingerprint against the ledger. Hash the file locally; never upload it. */
  @Get('documents/:sha256')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  verify(@Param() params: Sha256ParamDto): Promise<DocumentVerificationView> {
    return this.documents.verify(params.sha256);
  }
}

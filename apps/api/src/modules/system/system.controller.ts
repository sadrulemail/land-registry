import { DOCUMENT_TYPES, LEGAL_NOTICE } from '@landreg/contracts';
import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import { DataSource } from 'typeorm';
import { Public } from '../../common/auth/decorators';
import { ChainService } from '../chain/chain.service';
import type { HealthView, MetaView } from './system.views';

@ApiTags('system')
@Controller()
@Public()
@SkipThrottle()
export class SystemController {
  constructor(
    private readonly dataSource: DataSource,
    private readonly chain: ChainService,
  ) {}

  /** Readiness: 200 when the database and the ledger both answer, 503 otherwise. */
  @Get('health')
  async health(@Res({ passthrough: true }) response: Response): Promise<HealthView> {
    const [database, blockNumber] = await Promise.all([
      this.dataSource.query('SELECT 1').then(
        () => 'up' as const,
        () => 'down' as const,
      ),
      this.chain.blockNumber().catch(() => null),
    ]);
    const ok = database === 'up' && blockNumber !== null;
    if (!ok) response.status(HttpStatus.SERVICE_UNAVAILABLE);
    return {
      status: ok ? 'ok' : 'degraded',
      database,
      ledger: {
        status: blockNumber === null ? 'down' : 'up',
        chainId: this.chain.chainId,
        contractAddress: this.chain.contractAddress,
        blockNumber,
      },
      checkedAt: new Date(),
    };
  }

  /** Public facts clients display: the legal notice and where the ledger lives. */
  @Get('meta')
  meta(): MetaView {
    return {
      legalNotice: LEGAL_NOTICE,
      chainId: this.chain.chainId,
      contractAddress: this.chain.contractAddress,
      documentTypes: [...DOCUMENT_TYPES],
    };
  }
}

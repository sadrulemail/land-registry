import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Ctx, Roles } from '../../common/auth/decorators';
import { Role } from '../../common/auth/role';
import type { Page } from '../../common/pagination.dto';
import type { RequestContext } from '../../common/request-context';
import { CancelTransferDto, InitiateTransferDto, TransferListQueryDto } from './transfers.dto';
import { TransfersService } from './transfers.service';
import type { TransferView } from './transfers.views';

@ApiTags('transfers')
@Controller('transfers')
export class TransfersController {
  constructor(private readonly transfers: TransfersService) {}

  @Get()
  list(@Query() query: TransferListQueryDto): Promise<Page<TransferView>> {
    return this.transfers.list(query);
  }

  /** Starts a transfer citing an anchored deed. Registrars then approve it. */
  @Post()
  @Roles(Role.Conveyancer)
  initiate(@Body() dto: InitiateTransferDto, @Ctx() context: RequestContext): Promise<TransferView> {
    return this.transfers.initiate(dto, context);
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string): Promise<TransferView> {
    return this.transfers.get(id);
  }

  @Post(':id/approve')
  @Roles(Role.Registrar)
  @HttpCode(HttpStatus.OK)
  approve(@Param('id', ParseUUIDPipe) id: string, @Ctx() context: RequestContext): Promise<TransferView> {
    return this.transfers.approve(id, context);
  }

  /** Completes a transfer whose approvals already meet a lowered threshold. */
  @Post(':id/finalize')
  @Roles(Role.Registrar)
  @HttpCode(HttpStatus.OK)
  finalize(@Param('id', ParseUUIDPipe) id: string, @Ctx() context: RequestContext): Promise<TransferView> {
    return this.transfers.finalize(id, context);
  }

  @Post(':id/cancel')
  @Roles(Role.Registrar, Role.Conveyancer)
  @HttpCode(HttpStatus.OK)
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelTransferDto,
    @Ctx() context: RequestContext,
  ): Promise<TransferView> {
    return this.transfers.cancel(id, dto, context);
  }
}

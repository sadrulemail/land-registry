import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Ctx, Roles } from '../../common/auth/decorators';
import { Role } from '../../common/auth/role';
import type { Page } from '../../common/pagination.dto';
import type { RequestContext } from '../../common/request-context';
import { ParcelListQueryDto, RegisterParcelDto, UpdateParcelDto } from './parcels.dto';
import { ParcelsService } from './parcels.service';
import type { IntegrityReportView, OwnershipRecordView, ParcelDetailView, ParcelView } from './parcels.views';

@ApiTags('parcels')
@Controller('parcels')
export class ParcelsController {
  constructor(private readonly parcels: ParcelsService) {}

  @Get()
  list(@Query() query: ParcelListQueryDto): Promise<Page<ParcelView>> {
    return this.parcels.list(query);
  }

  /** Records a registered title and its current owner on the ledger. */
  @Post()
  @Roles(Role.Registrar)
  register(@Body() dto: RegisterParcelDto, @Ctx() context: RequestContext): Promise<ParcelView> {
    return this.parcels.register(dto, context);
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string): Promise<ParcelDetailView> {
    return this.parcels.get(id);
  }

  /** Corrects address, area or land use. Send the version you edited. */
  @Patch(':id')
  @Roles(Role.Registrar)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateParcelDto,
    @Ctx() context: RequestContext,
  ): Promise<ParcelView> {
    return this.parcels.update(id, dto, context);
  }

  @Get(':id/history')
  history(@Param('id', ParseUUIDPipe) id: string): Promise<OwnershipRecordView[]> {
    return this.parcels.history(id);
  }

  /** Compares the registry database and stored files with the ledger. */
  @Get(':id/integrity')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  integrity(@Param('id', ParseUUIDPipe) id: string): Promise<IntegrityReportView> {
    return this.parcels.integrity(id);
  }
}

import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { AuthUser } from '../../common/auth/auth-user';
import { Ctx, CurrentUser, Roles } from '../../common/auth/decorators';
import { Role } from '../../common/auth/role';
import type { RequestContext } from '../../common/request-context';
import {
  ApplyMutationDto,
  ApproveMutationDto,
  RecordEncumbranceDto,
  RecordLandTaxDto,
  RejectMutationDto,
  ReleaseEncumbranceDto,
  VoidLandTaxDto,
} from './land-records.dto';
import { LandRecordsService } from './land-records.service';
import type {
  DueDiligenceReportView,
  EncumbranceView,
  LandTaxPaymentView,
  LandTaxView,
  MutationView,
} from './land-records.views';

@ApiTags('land records')
@Controller()
export class LandRecordsController {
  constructor(private readonly records: LandRecordsService) {}

  /* Mutation (namjari) */

  @Get('parcels/:parcelId/mutations')
  listMutations(@Param('parcelId', ParseUUIDPipe) parcelId: string): Promise<MutationView[]> {
    return this.records.listMutations(parcelId);
  }

  /** Records the current owner's mutation application at the AC (Land) office. */
  @Post('parcels/:parcelId/mutations')
  @Roles(Role.Registrar, Role.Conveyancer)
  applyMutation(
    @Param('parcelId', ParseUUIDPipe) parcelId: string,
    @Body() dto: ApplyMutationDto,
    @Ctx() context: RequestContext,
  ): Promise<MutationView> {
    return this.records.applyMutation(parcelId, dto, context);
  }

  /** Approves the case: sets the parcel's new khatian and re-anchors its fingerprint on the ledger. */
  @Post('mutations/:id/approve')
  @Roles(Role.Registrar)
  @HttpCode(HttpStatus.OK)
  approveMutation(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApproveMutationDto,
    @Ctx() context: RequestContext,
  ): Promise<MutationView> {
    return this.records.approveMutation(id, dto, context);
  }

  @Post('mutations/:id/reject')
  @Roles(Role.Registrar)
  @HttpCode(HttpStatus.OK)
  rejectMutation(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectMutationDto,
    @Ctx() context: RequestContext,
  ): Promise<MutationView> {
    return this.records.rejectMutation(id, dto, context);
  }

  /* Land development tax */

  @Get('parcels/:parcelId/land-tax')
  landTax(@Param('parcelId', ParseUUIDPipe) parcelId: string): Promise<LandTaxView> {
    return this.records.landTax(parcelId);
  }

  /** Records a land development tax receipt (dakhila) or exemption for one fiscal year. */
  @Post('parcels/:parcelId/land-tax')
  @Roles(Role.Registrar, Role.Conveyancer)
  recordLandTax(
    @Param('parcelId', ParseUUIDPipe) parcelId: string,
    @Body() dto: RecordLandTaxDto,
    @Ctx() context: RequestContext,
  ): Promise<LandTaxPaymentView> {
    return this.records.recordLandTax(parcelId, dto, context);
  }

  @Post('land-tax/:id/void')
  @Roles(Role.Registrar)
  @HttpCode(HttpStatus.OK)
  voidLandTax(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VoidLandTaxDto,
    @Ctx() context: RequestContext,
  ): Promise<LandTaxPaymentView> {
    return this.records.voidLandTax(id, dto, context);
  }

  /* Encumbrances */

  @Get('parcels/:parcelId/encumbrances')
  listEncumbrances(@Param('parcelId', ParseUUIDPipe) parcelId: string): Promise<EncumbranceView[]> {
    return this.records.listEncumbrances(parcelId);
  }

  /** Records a mortgage, court order, attachment or claim against the parcel. */
  @Post('parcels/:parcelId/encumbrances')
  @Roles(Role.Registrar)
  recordEncumbrance(
    @Param('parcelId', ParseUUIDPipe) parcelId: string,
    @Body() dto: RecordEncumbranceDto,
    @Ctx() context: RequestContext,
  ): Promise<EncumbranceView> {
    return this.records.recordEncumbrance(parcelId, dto, context);
  }

  @Post('encumbrances/:id/release')
  @Roles(Role.Registrar)
  @HttpCode(HttpStatus.OK)
  releaseEncumbrance(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReleaseEncumbranceDto,
    @Ctx() context: RequestContext,
  ): Promise<EncumbranceView> {
    return this.records.releaseEncumbrance(id, dto, context);
  }

  /* Due diligence */

  /** Title search report: chain of title, records, documents, integrity and findings. */
  @Get('parcels/:parcelId/report')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  report(
    @Param('parcelId', ParseUUIDPipe) parcelId: string,
    @CurrentUser() user: AuthUser,
  ): Promise<DueDiligenceReportView> {
    return this.records.report(parcelId, user);
  }
}

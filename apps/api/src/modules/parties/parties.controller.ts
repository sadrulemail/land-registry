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
import type { AuthUser } from '../../common/auth/auth-user';
import { Ctx, CurrentUser, Roles } from '../../common/auth/decorators';
import { Role } from '../../common/auth/role';
import type { Page } from '../../common/pagination.dto';
import type { RequestContext } from '../../common/request-context';
import { CreatePartyDto, PartyListQueryDto } from './parties.dto';
import { PartiesService } from './parties.service';
import type { PartyView } from './parties.views';

@ApiTags('parties')
@Controller('parties')
export class PartiesController {
  constructor(private readonly parties: PartiesService) {}

  @Get()
  list(@Query() query: PartyListQueryDto, @CurrentUser() user: AuthUser): Promise<Page<PartyView>> {
    return this.parties.list(query, user);
  }

  @Post()
  @Roles(Role.Registrar, Role.Conveyancer)
  create(@Body() dto: CreatePartyDto, @Ctx() context: RequestContext): Promise<PartyView> {
    return this.parties.create(dto, context);
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser): Promise<PartyView> {
    return this.parties.get(id, user);
  }

  /** Clears the party's personal data; their pseudonymous ledger reference and history remain. */
  @Post(':id/erase')
  @Roles(Role.Admin)
  @HttpCode(HttpStatus.OK)
  erase(@Param('id', ParseUUIDPipe) id: string, @Ctx() context: RequestContext): Promise<PartyView> {
    return this.parties.erase(id, context);
  }
}

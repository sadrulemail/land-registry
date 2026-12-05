import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Ctx, Roles } from '../../common/auth/decorators';
import { Role } from '../../common/auth/role';
import type { Page } from '../../common/pagination.dto';
import { actorOf, type RequestContext } from '../../common/request-context';
import { CreateOrganizationDto, CreateUserDto, SetUserStatusDto, UserListQueryDto } from './users.dto';
import { UsersService } from './users.service';
import type { OrganizationView, UserView } from './users.views';

@ApiTags('users')
@Controller()
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('users')
  @Roles(Role.Admin, Role.Auditor)
  list(@Query() query: UserListQueryDto): Promise<Page<UserView>> {
    return this.users.list(query);
  }

  @Post('users')
  @Roles(Role.Admin)
  create(@Body() dto: CreateUserDto, @Ctx() context: RequestContext): Promise<UserView> {
    return this.users.create(dto, actorOf(context));
  }

  /** Activates or deactivates an account. Deactivation takes effect on the user's next request. */
  @Patch('users/:id/status')
  @Roles(Role.Admin)
  setStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetUserStatusDto,
    @Ctx() context: RequestContext,
  ): Promise<UserView> {
    return this.users.setActive(id, dto.isActive, actorOf(context));
  }

  @Get('organizations')
  listOrganizations(): Promise<OrganizationView[]> {
    return this.users.listOrganizations();
  }

  @Post('organizations')
  @Roles(Role.Admin)
  createOrganization(
    @Body() dto: CreateOrganizationDto,
    @Ctx() context: RequestContext,
  ): Promise<OrganizationView> {
    return this.users.createOrganization(dto, actorOf(context));
  }
}

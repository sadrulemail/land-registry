import {
  createParamDecorator,
  type ExecutionContext,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import type { RequestContext } from '../request-context';
import type { AuthUser } from './auth-user';
import type { Role } from './role';

export const IS_PUBLIC_KEY = 'isPublic';
export const ROLES_KEY = 'roles';

/** Marks a route as reachable without signing in. */
export const Public = (): MethodDecorator & ClassDecorator => SetMetadata(IS_PUBLIC_KEY, true);

/** Restricts a route to the listed roles. Routes without it accept any signed-in user. */
export const Roles = (...roles: Role[]): MethodDecorator & ClassDecorator => SetMetadata(ROLES_KEY, roles);

function requireUser(request: Request): AuthUser {
  if (!request.user) throw new UnauthorizedException('Sign in to continue.');
  return request.user;
}

/** Injects the signed-in user. */
export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext): AuthUser =>
  requireUser(context.switchToHttp().getRequest()),
);

/** Injects the signed-in user with the request id and client IP, for services that write audit entries. */
export const Ctx = createParamDecorator((_data: unknown, context: ExecutionContext): RequestContext => {
  const request = context.switchToHttp().getRequest<Request>();
  return { user: requireUser(request), requestId: request.requestId, ip: request.ip ?? null };
});

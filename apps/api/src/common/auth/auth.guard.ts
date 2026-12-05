import { type CanActivate, type ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { UsersService } from '../../modules/users/users.service';
import { SESSION_COOKIE, type SessionClaims } from './auth-user';
import { IS_PUBLIC_KEY } from './decorators';

/**
 * Global guard. Reads the session token from the httpOnly cookie (browsers) or a Bearer header (API
 * clients), verifies it and loads the user. Public routes still get `request.user` when a valid session
 * exists, so they can tailor their answer.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly users: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;
    const isPublic =
      this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? false;
    const request = context.switchToHttp().getRequest<Request>();

    const token = extractToken(request);
    if (!token) return this.reject(isPublic, 'Sign in to continue.');

    let claims: SessionClaims;
    try {
      claims = await this.jwt.verifyAsync<SessionClaims>(token);
    } catch {
      return this.reject(isPublic, 'Your session has expired. Sign in again.');
    }

    const user = await this.users.findAuthUser(claims.sub);
    if (!user) return this.reject(isPublic, 'This account is not active.');
    request.user = user;
    return true;
  }

  private reject(isPublic: boolean, message: string): boolean {
    if (isPublic) return true;
    throw new UnauthorizedException(message);
  }
}

function extractToken(request: Request): string | undefined {
  const header = request.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice('Bearer '.length).trim() || undefined;
  const cookies = request.cookies as Record<string, string | undefined> | undefined;
  return cookies?.[SESSION_COOKIE];
}

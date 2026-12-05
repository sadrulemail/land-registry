import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { AuthUser, SessionClaims } from '../../common/auth/auth-user';
import { DUMMY_PASSWORD_HASH, verifyPassword } from '../../common/password';
import type { Env } from '../../config/env';
import { UsersService } from '../users/users.service';
import { toAuthUser } from '../users/users.views';
import type { LoginDto } from './auth.dto';

export interface Session {
  token: string;
  expiresAt: Date;
  user: AuthUser;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /**
   * Checks the credentials and issues a session token. Unknown, wrong and deactivated accounts get the
   * same answer after the same amount of work, so the response reveals nothing about which it was.
   */
  async signIn(dto: LoginDto, request: { requestId: string; ip: string | null }): Promise<Session> {
    const user = await this.users.findByEmailWithPassword(dto.email);
    const valid = await verifyPassword(dto.password, user?.passwordHash ?? (await DUMMY_PASSWORD_HASH));
    if (!user || !valid || !user.isActive) {
      this.logger.warn(`Rejected sign-in [${request.requestId}] from ${request.ip ?? 'unknown address'}`);
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'The e-mail address or password is incorrect.',
      });
    }

    const claims: SessionClaims = { sub: user.id, role: user.role };
    const token = await this.jwt.signAsync(claims);
    const ttlSeconds = this.config.get('JWT_TTL_SECONDS', { infer: true });
    await this.users.recordSignIn(user, {
      userId: user.id,
      email: user.email,
      requestId: request.requestId,
      ip: request.ip,
    });
    return { token, expiresAt: new Date(Date.now() + ttlSeconds * 1000), user: toAuthUser(user) };
  }
}

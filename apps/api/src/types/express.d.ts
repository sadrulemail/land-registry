import type { AuthUser } from '../common/auth/auth-user';

declare global {
  namespace Express {
    interface Request {
      /** Correlation id, set by the request-id middleware and echoed in the X-Request-Id header. */
      requestId: string;
      /** The signed-in user, set by AuthGuard on authenticated routes. */
      user?: AuthUser;
    }
  }
}

export {};

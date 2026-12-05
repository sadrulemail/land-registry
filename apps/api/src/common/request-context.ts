import type { AuthUser } from './auth/auth-user';

/** Who is acting, and on which request. Passed from controllers to services that write audit entries. */
export interface RequestContext {
  user: AuthUser;
  requestId: string;
  ip: string | null;
}

/** The identity recorded in an audit entry. `userId` is null for system actions. */
export interface ActorContext {
  userId: string | null;
  email: string | null;
  requestId: string | null;
  ip: string | null;
}

export const SYSTEM_ACTOR: ActorContext = { userId: null, email: 'system', requestId: null, ip: null };

export function actorOf(context: RequestContext): ActorContext {
  return {
    userId: context.user.id,
    email: context.user.email,
    requestId: context.requestId,
    ip: context.ip,
  };
}

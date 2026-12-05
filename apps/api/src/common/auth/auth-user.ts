import type { Role } from './role';

/** Name of the httpOnly cookie that carries the session token. */
export const SESSION_COOKIE = 'lr_session';

/** The signed-in user, loaded fresh on every request so role changes and deactivation apply at once. */
export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  organizationId: string;
  organizationName: string;
  /** Reference to the user's ledger signing key; set for roles that write to the ledger. */
  signerKeyRef: string | null;
  signerAddress: string | null;
}

/** Claims inside the session JWT. Kept minimal: everything else is read from the database. */
export interface SessionClaims {
  sub: string;
  role: Role;
}

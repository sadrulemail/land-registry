import type { AuthUser } from '../../common/auth/auth-user';
import type { Role } from '../../common/auth/role';
import type { Organization, OrganizationKind } from './organization.entity';
import type { User } from './user.entity';

export class OrganizationView {
  id: string;
  name: string;
  kind: OrganizationKind;
}

export class UserView {
  id: string;
  email: string;
  name: string;
  role: Role;
  organization: OrganizationView;
  /** Ledger account the user signs with, for registrars and conveyancers. */
  signerAddress: string | null;
  isActive: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
}

/** The signed-in user. */
export class MeView {
  id: string;
  email: string;
  name: string;
  role: Role;
  organizationId: string;
  organizationName: string;
  signerAddress: string | null;
}

export function toOrganizationView(organization: Organization): OrganizationView {
  return { id: organization.id, name: organization.name, kind: organization.kind };
}

export function toUserView(user: User): UserView {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    organization: toOrganizationView(user.organization),
    signerAddress: user.signerAddress,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
  };
}

export function toAuthUser(user: User): AuthUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    organizationId: user.organizationId,
    organizationName: user.organization.name,
    signerKeyRef: user.signerKeyRef,
    signerAddress: user.signerAddress,
  };
}

export function toMeView(user: AuthUser): MeView {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    organizationId: user.organizationId,
    organizationName: user.organizationName,
    signerAddress: user.signerAddress,
  };
}

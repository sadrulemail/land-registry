import { LEDGER_SIGNING_ROLES, Role } from '../../common/auth/role';
import type { LedgerRole } from '../chain/chain.service';
import { OrganizationKind } from './organization.entity';

/** The kinds of organisation whose staff may hold each role. */
export const ROLE_ORGANIZATION_KINDS: Readonly<Record<Role, readonly OrganizationKind[]>> = {
  [Role.Admin]: [OrganizationKind.RegistryOffice],
  [Role.Registrar]: [OrganizationKind.RegistryOffice],
  [Role.Conveyancer]: [OrganizationKind.LawFirm, OrganizationKind.RealEstate],
  [Role.Agent]: [OrganizationKind.RealEstate, OrganizationKind.LawFirm],
  [Role.Auditor]: [OrganizationKind.AuditFirm, OrganizationKind.RegistryOffice],
};

const ORGANIZATION_LABELS: Readonly<Record<OrganizationKind, string>> = {
  [OrganizationKind.RegistryOffice]: 'a registry office',
  [OrganizationKind.LawFirm]: 'a law firm',
  [OrganizationKind.RealEstate]: 'a real estate company',
  [OrganizationKind.AuditFirm]: 'an audit firm',
};

export interface RoleAssignmentProblem {
  code: 'ROLE_NOT_ALLOWED_FOR_ORGANIZATION' | 'SIGNING_KEY_REQUIRED' | 'SIGNING_KEY_NOT_ALLOWED';
  message: string;
}

export function signsOnLedger(role: Role): boolean {
  return LEDGER_SIGNING_ROLES.includes(role);
}

/** The ledger role an application role signs with. Only call for roles where `signsOnLedger` is true. */
export function ledgerRoleOf(role: Role): LedgerRole {
  if (role === Role.Registrar) return 'REGISTRAR';
  if (role === Role.Conveyancer) return 'CONVEYANCER';
  throw new Error(`Role ${role} does not sign on the ledger.`);
}

/** Why a role cannot be given to a member of this kind of organisation, or null when it can. */
export function roleAssignmentProblem(
  role: Role,
  organizationKind: OrganizationKind,
  hasSigningKey: boolean,
): RoleAssignmentProblem | null {
  const allowed = ROLE_ORGANIZATION_KINDS[role];
  if (!allowed.includes(organizationKind)) {
    return {
      code: 'ROLE_NOT_ALLOWED_FOR_ORGANIZATION',
      message: `The ${role} role is for staff of ${allowed.map((kind) => ORGANIZATION_LABELS[kind]).join(' or ')}.`,
    };
  }
  if (signsOnLedger(role) && !hasSigningKey) {
    return {
      code: 'SIGNING_KEY_REQUIRED',
      message: `The ${role} role signs on the ledger and needs a signing key.`,
    };
  }
  if (!signsOnLedger(role) && hasSigningKey) {
    return { code: 'SIGNING_KEY_NOT_ALLOWED', message: `The ${role} role does not sign on the ledger.` };
  }
  return null;
}

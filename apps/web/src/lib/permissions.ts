import type { OrganizationKind, Role } from './types';

/**
 * What each role may do, mirroring the @Roles(...) rules on the API's routes. The API enforces these;
 * the web app uses them only to decide which controls to show.
 */
const RULES = {
  'parcel.register': ['REGISTRAR'],
  'document.upload': ['REGISTRAR', 'CONVEYANCER'],
  'party.create': ['REGISTRAR', 'CONVEYANCER'],
  'party.erase': ['ADMIN'],
  'party.seeContact': ['ADMIN', 'REGISTRAR', 'CONVEYANCER'],
  'transfer.initiate': ['CONVEYANCER'],
  'transfer.approve': ['REGISTRAR'],
  'transfer.cancelAny': ['REGISTRAR'],
  'audit.read': ['ADMIN', 'REGISTRAR', 'AUDITOR'],
  'audit.checkpoint': ['REGISTRAR'],
  'users.read': ['ADMIN', 'AUDITOR'],
  'users.manage': ['ADMIN'],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof RULES;

export function can(role: Role, permission: Permission): boolean {
  return (RULES[permission] as readonly Role[]).includes(role);
}

export interface NavItem {
  href: string;
  label: string;
  permission?: Permission;
}

const NAV: readonly NavItem[] = [
  { href: '/', label: 'Overview' },
  { href: '/parcels', label: 'Parcels' },
  { href: '/transfers', label: 'Transfers' },
  { href: '/parties', label: 'Parties' },
  { href: '/audit', label: 'Audit log', permission: 'audit.read' },
  { href: '/admin', label: 'Administration', permission: 'users.read' },
];

export function navFor(role: Role): NavItem[] {
  return NAV.filter((item) => !item.permission || can(role, item.permission));
}

/** Which kinds of organisation each role belongs to; mirrors ROLE_ORGANIZATION_KINDS in the API's role policy. */
export const ROLE_ORGANIZATION_KINDS: Readonly<Record<Role, readonly OrganizationKind[]>> = {
  ADMIN: ['REGISTRY_OFFICE'],
  REGISTRAR: ['REGISTRY_OFFICE'],
  CONVEYANCER: ['LAW_FIRM', 'REAL_ESTATE'],
  AGENT: ['REAL_ESTATE', 'LAW_FIRM'],
  AUDITOR: ['AUDIT_FIRM', 'REGISTRY_OFFICE'],
};

/** Roles whose users sign ledger transactions and therefore need a signing key reference. */
export function signsOnLedger(role: Role): boolean {
  return role === 'REGISTRAR' || role === 'CONVEYANCER';
}

export const ROLE_DESCRIPTIONS: Readonly<Record<Role, string>> = {
  ADMIN: 'Manages organisations and user accounts.',
  REGISTRAR: 'Registers parcels, approves transfers and anchors the audit log.',
  CONVEYANCER: 'Records parties and documents and initiates transfers.',
  AGENT: 'Reviews ownership history and documents for due diligence.',
  AUDITOR: 'Reviews everything, including the audit log and its ledger checkpoints.',
};

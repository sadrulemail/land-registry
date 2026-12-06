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
  'party.searchById': ['ADMIN', 'REGISTRAR', 'CONVEYANCER'],
  'transfer.initiate': ['CONVEYANCER'],
  'transfer.approve': ['REGISTRAR'],
  'transfer.cancelAny': ['REGISTRAR'],
  'mutation.apply': ['REGISTRAR', 'CONVEYANCER'],
  'mutation.decide': ['REGISTRAR'],
  'landTax.record': ['REGISTRAR', 'CONVEYANCER'],
  'landTax.void': ['REGISTRAR'],
  'encumbrance.manage': ['REGISTRAR'],
  'audit.read': ['ADMIN', 'REGISTRAR', 'AUDITOR'],
  'audit.checkpoint': ['REGISTRAR'],
  'users.read': ['ADMIN', 'AUDITOR'],
  'users.manage': ['ADMIN'],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof RULES;

export function can(role: Role, permission: Permission): boolean {
  return (RULES[permission] as readonly Role[]).includes(role);
}

export type NavKey = 'overview' | 'parcels' | 'transfers' | 'parties' | 'audit' | 'admin';

export interface NavItem {
  href: string;
  /** Key of the item's label in the dictionaries' `nav` section. */
  key: NavKey;
  permission?: Permission;
}

const NAV: readonly NavItem[] = [
  { href: '/', key: 'overview' },
  { href: '/parcels', key: 'parcels' },
  { href: '/transfers', key: 'transfers' },
  { href: '/parties', key: 'parties' },
  { href: '/audit', key: 'audit', permission: 'audit.read' },
  { href: '/admin', key: 'admin', permission: 'users.read' },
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

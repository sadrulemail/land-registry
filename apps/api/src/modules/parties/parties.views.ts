import { Role } from '../../common/auth/role';
import type { Party, PartyKind } from './party.entity';

export const ERASED_PARTY_NAME = 'Erased party';

/** How a party appears inside parcels and transfers. */
export class PartySummaryView {
  id: string;
  kind: PartyKind;
  displayName: string;
  /** Pseudonymous reference used on the ledger. */
  ref: string;
  erased: boolean;
}

export class PartyView extends PartySummaryView {
  /** Shown only to roles that deal with the party directly. */
  contactEmail: string | null;
  createdAt: Date;
  erasedAt: Date | null;
}

const CONTACT_ROLES: readonly Role[] = [Role.Admin, Role.Registrar, Role.Conveyancer];

/** Data minimisation: agents and auditors see who owns what, not how to contact them. */
export function canSeeContactDetails(role: Role): boolean {
  return CONTACT_ROLES.includes(role);
}

export function toPartySummary(party: Party): PartySummaryView {
  return {
    id: party.id,
    kind: party.kind,
    displayName: party.erasedAt ? ERASED_PARTY_NAME : (party.displayName ?? ERASED_PARTY_NAME),
    ref: party.ref,
    erased: party.erasedAt !== null,
  };
}

export function toPartyView(party: Party, viewerRole: Role): PartyView {
  return {
    ...toPartySummary(party),
    contactEmail: canSeeContactDetails(viewerRole) ? party.contactEmail : null,
    createdAt: party.createdAt,
    erasedAt: party.erasedAt,
  };
}

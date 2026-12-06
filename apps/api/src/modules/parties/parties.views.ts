import { maskIdentifier } from '../../common/bd-identifiers';
import { Role } from '../../common/auth/role';
import type { GuardianRelation, Party, PartyIdType, PartyKind } from './party.entity';

export const ERASED_PARTY_NAME = 'Erased party';

/** How a party appears inside parcels and transfers. */
export class PartySummaryView {
  id: string;
  kind: PartyKind;
  displayName: string;
  /** Bangla name, when recorded. */
  nameBn: string | null;
  /** Pseudonymous reference used on the ledger. */
  ref: string;
  erased: boolean;
}

export class PartyView extends PartySummaryView {
  guardianName: string | null;
  guardianRelation: GuardianRelation | null;
  idType: PartyIdType | null;
  /** In full for roles that deal with the party directly; otherwise only the last four characters. */
  idNumber: string | null;
  /** Contact details: shown only to roles that deal with the party directly. */
  tin: string | null;
  phone: string | null;
  postalAddress: string | null;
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
  const erased = party.erasedAt !== null;
  return {
    id: party.id,
    kind: party.kind,
    displayName: erased ? ERASED_PARTY_NAME : (party.displayName ?? ERASED_PARTY_NAME),
    nameBn: erased ? null : party.nameBn,
    ref: party.ref,
    erased,
  };
}

export function toPartyView(party: Party, viewerRole: Role): PartyView {
  const contact = canSeeContactDetails(viewerRole);
  const idNumber = party.idNumber && (contact ? party.idNumber : maskIdentifier(party.idNumber));
  return {
    ...toPartySummary(party),
    guardianName: contact ? party.guardianName : null,
    guardianRelation: contact ? party.guardianRelation : null,
    idType: party.idType,
    idNumber,
    tin: contact ? party.tin : null,
    phone: contact ? party.phone : null,
    postalAddress: contact ? party.postalAddress : null,
    contactEmail: contact ? party.contactEmail : null,
    createdAt: party.createdAt,
    erasedAt: party.erasedAt,
  };
}

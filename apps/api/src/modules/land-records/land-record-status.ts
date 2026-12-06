// Pure rules for the Bangladeshi land records kept beside each parcel: mutation (namjari), land development
// tax (LDT) and encumbrances. No I/O, so every rule is unit tested (land-record-status.spec.ts).

/* ── Mutation (namjari) ─────────────────────────────────────────────────────────────────────────────── */

export enum MutationStatus {
  Applied = 'APPLIED',
  Approved = 'APPROVED',
  Rejected = 'REJECTED',
}

/**
 * Whether the khatian names the current owner. After a transfer the new owner must apply to the AC (Land)
 * office for mutation; until it is approved, the record of rights still shows the previous owner.
 */
export type MutationState = 'UP_TO_DATE' | 'NOT_APPLIED' | 'PENDING' | 'REJECTED';

export interface MutationFacts {
  /** How the current owner's period began. A registration records the khatian as it already stands. */
  ownershipSource: 'REGISTRATION' | 'TRANSFER';
  ownerPartyId: string;
  /** Legal start of the current owner's period (YYYY-MM-DD). */
  ownerSince: string;
  mutations: readonly { partyId: string; status: MutationStatus; appliedOn: string }[];
}

export function mutationState(facts: MutationFacts): MutationState {
  const relevant = facts.mutations.filter(
    (mutation) => mutation.partyId === facts.ownerPartyId && mutation.appliedOn >= facts.ownerSince,
  );
  if (relevant.some((mutation) => mutation.status === MutationStatus.Approved)) return 'UP_TO_DATE';
  if (relevant.some((mutation) => mutation.status === MutationStatus.Applied)) return 'PENDING';
  if (relevant.some((mutation) => mutation.status === MutationStatus.Rejected)) return 'REJECTED';
  return facts.ownershipSource === 'REGISTRATION' ? 'UP_TO_DATE' : 'NOT_APPLIED';
}

/* ── Land development tax ───────────────────────────────────────────────────────────────────────────── */

/** Bangladesh's fiscal year runs from 1 July to 30 June; it is named by its first year (2025 = 2025-26). */
export function fiscalYearOf(isoDate: string): number {
  const year = Number(isoDate.slice(0, 4));
  const month = Number(isoDate.slice(5, 7));
  return month >= 7 ? year : year - 1;
}

/** "2025-26" for 2025. */
export function fiscalYearLabel(startYear: number): string {
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, '0')}`;
}

/**
 * PAID: the current fiscal year is covered. DUE: the previous year is covered and the current one is still
 * payable without arrears. ARREARS: an earlier year is unpaid. NO_RECORD: no receipt has been recorded.
 */
export type LandTaxState = 'PAID' | 'DUE' | 'ARREARS' | 'NO_RECORD';

export interface LandTaxStatus {
  state: LandTaxState;
  currentFiscalYear: number;
  latestPaidFiscalYear: number | null;
  /** Whole fiscal years before the current one with no receipt; null when nothing is recorded. */
  yearsInArrears: number | null;
}

/**
 * The status from the fiscal years with a valid receipt or exemption. A receipt clears the arrears up to
 * its year (land offices collect arrears first), so the latest year decides.
 */
export function landTaxStatus(coveredYears: readonly number[], today: string): LandTaxStatus {
  const currentFiscalYear = fiscalYearOf(today);
  if (coveredYears.length === 0) {
    return { state: 'NO_RECORD', currentFiscalYear, latestPaidFiscalYear: null, yearsInArrears: null };
  }
  const latest = Math.max(...coveredYears);
  if (latest >= currentFiscalYear) {
    return { state: 'PAID', currentFiscalYear, latestPaidFiscalYear: latest, yearsInArrears: 0 };
  }
  const yearsInArrears = currentFiscalYear - 1 - latest;
  return {
    state: yearsInArrears === 0 ? 'DUE' : 'ARREARS',
    currentFiscalYear,
    latestPaidFiscalYear: latest,
    yearsInArrears,
  };
}

/* ── Encumbrances ───────────────────────────────────────────────────────────────────────────────────── */

export enum EncumbranceKind {
  /** Bank or private mortgage (bondhok). */
  Mortgage = 'MORTGAGE',
  /** Court order forbidding transfer (nishedhaggya). */
  CourtInjunction = 'COURT_INJUNCTION',
  /** Attachment by a court or in a certificate case (krok). */
  Attachment = 'ATTACHMENT',
  /** A suit about the land is pending (lis pendens). */
  LisPendens = 'LIS_PENDENS',
  /** Notice of acquisition or requisition by the Government. */
  Acquisition = 'ACQUISITION',
  /** Claim that the land is khas, vested (arpito) or abandoned property. */
  GovernmentClaim = 'GOVERNMENT_CLAIM',
  Lease = 'LEASE',
  /** A co-sharer's pre-emption claim (agrokroy). */
  PreEmption = 'PRE_EMPTION',
  Other = 'OTHER',
}

/**
 * Whether a kind normally stops a transfer until released. Only a default: the registrar decides for each
 * record, because the order or agreement behind it is what counts.
 */
export const BLOCKS_TRANSFER_BY_DEFAULT: Readonly<Record<EncumbranceKind, boolean>> = {
  [EncumbranceKind.Mortgage]: true,
  [EncumbranceKind.CourtInjunction]: true,
  [EncumbranceKind.Attachment]: true,
  [EncumbranceKind.LisPendens]: false,
  [EncumbranceKind.Acquisition]: true,
  [EncumbranceKind.GovernmentClaim]: true,
  [EncumbranceKind.Lease]: false,
  [EncumbranceKind.PreEmption]: false,
  [EncumbranceKind.Other]: false,
};

/* ── Due diligence ──────────────────────────────────────────────────────────────────────────────────── */

export type FindingSeverity = 'BLOCKER' | 'WARNING' | 'INFO';

export interface Finding {
  code: string;
  severity: FindingSeverity;
  message: string;
}

export interface DueDiligenceFacts {
  integrityOk: boolean;
  blockingEncumbrances: number;
  otherActiveEncumbrances: number;
  pendingTransfer: boolean;
  mutation: MutationState;
  landTax: LandTaxStatus;
  hasKhatianCopy: boolean;
}

/** Everything a buyer's lawyer should look at before relying on the record, most serious first. */
export function dueDiligenceFindings(facts: DueDiligenceFacts): Finding[] {
  const findings: Finding[] = [];
  const add = (code: string, severity: FindingSeverity, message: string): void => {
    findings.push({ code, severity, message });
  };
  if (!facts.integrityOk) {
    add('INTEGRITY_FAILED', 'BLOCKER', 'The registry record or a stored file no longer matches the ledger.');
  }
  if (facts.blockingEncumbrances > 0) {
    add('BLOCKING_ENCUMBRANCE', 'BLOCKER', 'An active encumbrance stops any transfer until it is released.');
  }
  if (facts.otherActiveEncumbrances > 0) {
    add(
      'ACTIVE_ENCUMBRANCE',
      'WARNING',
      'The parcel has an active encumbrance that a buyer takes subject to.',
    );
  }
  if (facts.pendingTransfer) {
    add('PENDING_TRANSFER', 'WARNING', 'A transfer of this parcel is awaiting approval.');
  }
  if (facts.mutation === 'NOT_APPLIED') {
    add('MUTATION_NOT_APPLIED', 'WARNING', 'The current owner has not applied for mutation (namjari).');
  } else if (facts.mutation === 'PENDING') {
    add('MUTATION_PENDING', 'WARNING', "The current owner's mutation (namjari) case is still open.");
  } else if (facts.mutation === 'REJECTED') {
    add('MUTATION_REJECTED', 'WARNING', "The current owner's mutation (namjari) application was rejected.");
  }
  if (facts.landTax.state === 'ARREARS') {
    add('LAND_TAX_ARREARS', 'WARNING', 'Land development tax is in arrears.');
  } else if (facts.landTax.state === 'NO_RECORD') {
    add('LAND_TAX_NO_RECORD', 'WARNING', 'No land development tax receipt has been recorded.');
  } else if (facts.landTax.state === 'DUE') {
    add('LAND_TAX_DUE', 'INFO', "This fiscal year's land development tax has not been recorded yet.");
  }
  if (!facts.hasKhatianCopy) {
    add('NO_KHATIAN_COPY', 'INFO', 'No copy of the khatian has been anchored for this parcel.');
  }
  return findings;
}

/** CLEAR: nothing to follow up. REVIEW: warnings a lawyer should resolve. BLOCKED: no transfer can proceed. */
export type DueDiligenceVerdict = 'CLEAR' | 'REVIEW' | 'BLOCKED';

export function dueDiligenceVerdict(findings: readonly Finding[]): DueDiligenceVerdict {
  if (findings.some((finding) => finding.severity === 'BLOCKER')) return 'BLOCKED';
  if (findings.some((finding) => finding.severity === 'WARNING')) return 'REVIEW';
  return 'CLEAR';
}

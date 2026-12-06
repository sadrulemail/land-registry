import { Role } from '../../common/auth/role';
import { InstrumentType, TransferStatus } from './transfer.entity';

/**
 * Business rules for transfers, checked before any ledger transaction is sent. The contract enforces the
 * rules it can see as well; these checks give clear answers early and cover what it cannot see
 * (legal dates, money, which deed document a transfer cites).
 */
export interface PolicyProblem {
  code: string;
  message: string;
}

/**
 * Instruments that take effect only once registered at a sub-registry office (Registration Act, 1908), so a
 * transfer citing one must give the deed number, year and office.
 */
export const REGISTERED_INSTRUMENTS: readonly InstrumentType[] = [
  InstrumentType.Sale,
  InstrumentType.Gift,
  InstrumentType.HebaBilEwaz,
  InstrumentType.Exchange,
  InstrumentType.Partition,
  InstrumentType.Waqf,
];

export interface InstrumentFacts {
  type: InstrumentType;
  number?: string;
  year?: number;
  office?: string;
}

const ENCUMBRANCE_BLOCKS: PolicyProblem = {
  code: 'ENCUMBRANCE_BLOCKS_TRANSFER',
  message: 'An active encumbrance on this parcel stops any transfer until a registrar records its release.',
};

export interface InitiationFacts {
  parcelId: string;
  currentOwnerId: string;
  toPartyId: string;
  deed: { parcelId: string; docType: string };
  deedAlreadyUsed: boolean;
  hasPendingTransfer: boolean;
  /** An active encumbrance marked as blocking transfers. */
  blockingEncumbrance: boolean;
  instrument: InstrumentFacts;
  /** YYYY-MM-DD dates compare correctly as strings. */
  completionDate: string;
  ownedSince: string;
  today: string;
  consideration?: number;
  currency?: string;
}

export function initiationProblem(facts: InitiationFacts): PolicyProblem | null {
  if (facts.hasPendingTransfer) {
    return {
      code: 'TRANSFER_ALREADY_PENDING',
      message: 'This parcel already has a pending transfer. Complete or cancel it first.',
    };
  }
  if (facts.blockingEncumbrance) return ENCUMBRANCE_BLOCKS;
  if (facts.toPartyId === facts.currentOwnerId) {
    return { code: 'SAME_OWNER', message: 'The parcel is already recorded against this party.' };
  }
  if (facts.deed.parcelId !== facts.parcelId) {
    return { code: 'DEED_FOR_OTHER_PARCEL', message: 'The deed is recorded against a different parcel.' };
  }
  if (facts.deed.docType !== 'DEED') {
    return { code: 'NOT_A_DEED', message: 'A transfer must cite a document recorded as a DEED.' };
  }
  if (facts.deedAlreadyUsed) {
    return { code: 'DEED_ALREADY_USED', message: 'This deed has already completed a transfer.' };
  }
  if (facts.completionDate > facts.today) {
    return { code: 'DATE_IN_FUTURE', message: 'The completion date cannot be in the future.' };
  }
  if (facts.completionDate < facts.ownedSince) {
    return {
      code: 'COMPLETION_BEFORE_OWNERSHIP',
      message: `The completion date is before the current owner's title began (${facts.ownedSince}).`,
    };
  }
  if ((facts.consideration === undefined) !== (facts.currency === undefined)) {
    return {
      code: 'CONSIDERATION_NEEDS_CURRENCY',
      message: 'Give the consideration and its currency together.',
    };
  }
  return instrumentProblem(facts.instrument, facts.today);
}

/** The deed number, year and office go together, and registered instruments must have them. */
export function instrumentProblem(instrument: InstrumentFacts, today: string): PolicyProblem | null {
  const given = [instrument.number, instrument.year, instrument.office].filter((part) => part !== undefined);
  if (given.length > 0 && given.length < 3) {
    return {
      code: 'INSTRUMENT_REFERENCE_INCOMPLETE',
      message: 'Give the instrument number, its year and the issuing office together.',
    };
  }
  if (given.length === 0 && REGISTERED_INSTRUMENTS.includes(instrument.type)) {
    return {
      code: 'DEED_REGISTRATION_REQUIRED',
      message:
        'This instrument must be registered: give the deed number, its year and the sub-registry office.',
    };
  }
  if (instrument.year !== undefined && instrument.year > Number(today.slice(0, 4))) {
    return { code: 'INSTRUMENT_YEAR_IN_FUTURE', message: 'The instrument year cannot be in the future.' };
  }
  return null;
}

export interface ApprovalFacts {
  status: TransferStatus;
  blockingEncumbrance: boolean;
  initiatorAddress: string | null;
  approverAddress: string;
  approvedBy: readonly string[];
}

export function approvalProblem(facts: ApprovalFacts): PolicyProblem | null {
  if (facts.status !== TransferStatus.Pending) {
    return { code: 'TRANSFER_NOT_PENDING', message: 'This transfer is no longer pending.' };
  }
  if (facts.blockingEncumbrance) return ENCUMBRANCE_BLOCKS;
  const approver = facts.approverAddress.toLowerCase();
  if (facts.initiatorAddress?.toLowerCase() === approver) {
    return {
      code: 'INITIATOR_CANNOT_APPROVE',
      message: 'The account that initiated a transfer cannot approve it.',
    };
  }
  if (facts.approvedBy.some((address) => address.toLowerCase() === approver)) {
    return { code: 'ALREADY_APPROVED', message: 'You have already approved this transfer.' };
  }
  return null;
}

export function finalizationProblem(
  status: TransferStatus,
  approvals: number,
  required: number,
  blockingEncumbrance: boolean,
): PolicyProblem | null {
  if (status !== TransferStatus.Pending) {
    return { code: 'TRANSFER_NOT_PENDING', message: 'This transfer is no longer pending.' };
  }
  if (blockingEncumbrance) return ENCUMBRANCE_BLOCKS;
  if (approvals < required) {
    return {
      code: 'APPROVALS_OUTSTANDING',
      message: `This transfer has ${approvals} of the ${required} approvals it needs.`,
    };
  }
  return null;
}

export interface CancellationFacts {
  status: TransferStatus;
  initiatorId: string;
  actorId: string;
  actorRole: Role;
}

export function cancellationProblem(facts: CancellationFacts): PolicyProblem | null {
  if (facts.status !== TransferStatus.Pending) {
    return { code: 'TRANSFER_NOT_PENDING', message: 'This transfer is no longer pending.' };
  }
  if (facts.actorRole !== Role.Registrar && facts.actorId !== facts.initiatorId) {
    return {
      code: 'NOT_ALLOWED_TO_CANCEL',
      message: 'Only the conveyancer who initiated it or a registrar can cancel this transfer.',
    };
  }
  return null;
}

import { BaseError, ContractFunctionRevertedError } from 'viem';
import { LedgerRevertError, LedgerUnavailableError } from '../../common/errors';

/** Plain-language messages for the LandRegistry custom errors (and the OpenZeppelin ones it inherits). */
const REVERT_MESSAGES: Readonly<Record<string, string>> = {
  ParcelAlreadyRegistered: 'This parcel is already registered on the ledger.',
  ParcelNotFound: 'The ledger has no record of this parcel.',
  NotAuthorisedToAnchor: 'Your signing account is not allowed to anchor documents.',
  DocumentAlreadyAnchored: 'A document with this fingerprint is already on the ledger.',
  DeedNotAnchoredForParcel: 'The deed must be anchored to this parcel before a transfer can use it.',
  DeedAlreadyUsed: 'This deed has already completed a transfer.',
  SameOwner: 'The parcel is already recorded against this party.',
  TransferAlreadyPending: 'This parcel already has a pending transfer.',
  TransferNotPending: 'This transfer is no longer pending.',
  InitiatorCannotApprove: 'The account that initiated a transfer cannot approve it.',
  AlreadyApproved: 'This account has already approved the transfer.',
  ApprovalThresholdNotMet: 'The transfer does not have enough approvals yet.',
  NotAuthorisedToCancel: 'Only the initiating account or a registrar can cancel this transfer.',
  CheckpointNotAdvancing: 'There are no new audit entries since the last checkpoint.',
  ZeroReference: 'A required reference was empty.',
  AccessControlUnauthorizedAccount: 'Your signing account does not hold the ledger role this action needs.',
  EnforcedPause: 'The ledger has been paused by its administrator.',
};

/** Maps anything viem throws to a LedgerRevertError (the contract said no) or LedgerUnavailableError. */
export function toLedgerError(error: unknown): Error {
  if (error instanceof LedgerRevertError || error instanceof LedgerUnavailableError) return error;
  if (error instanceof BaseError) {
    const revert = error.walk((cause) => cause instanceof ContractFunctionRevertedError);
    if (revert instanceof ContractFunctionRevertedError) {
      const name = revert.data?.errorName ?? 'Reverted';
      return new LedgerRevertError(
        name,
        REVERT_MESSAGES[name] ?? `The ledger rejected the transaction (${name}).`,
      );
    }
    return new LedgerUnavailableError(error.shortMessage);
  }
  return new LedgerUnavailableError(error instanceof Error ? error.message : String(error));
}

/** The ledger rejected a transaction; `errorName` is the Solidity custom error, e.g. `SameOwner`. */
export class LedgerRevertError extends Error {
  constructor(
    readonly errorName: string,
    message: string,
  ) {
    super(message);
    this.name = 'LedgerRevertError';
  }
}

/** The ledger could not be reached or answered unexpectedly. */
export class LedgerUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LedgerUnavailableError';
  }
}

/**
 * A ledger transaction succeeded but the matching database write failed. The ledger stays authoritative;
 * the integrity check flags the parcel until an operator reconciles it.
 */
export class ReconciliationRequiredError extends Error {
  constructor(
    message: string,
    readonly txHash: string,
  ) {
    super(message);
    this.name = 'ReconciliationRequiredError';
  }
}

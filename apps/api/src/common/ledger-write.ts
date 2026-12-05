import { ForbiddenException, type Logger } from '@nestjs/common';
import type { Address } from 'viem';
import type { AuthUser } from './auth/auth-user';
import { ReconciliationRequiredError } from './errors';

export interface Signer {
  /** Reference the SignerRegistry resolves to a signing key. */
  ref: string;
  /** The ledger account that key controls. */
  address: Address;
}

/** The acting user's ledger signer, or a 403 explaining that an administrator must assign a key. */
export function requireSigner(user: AuthUser): Signer {
  if (!user.signerKeyRef || !user.signerAddress) {
    throw new ForbiddenException({
      code: 'NO_SIGNING_KEY',
      message: 'Your account has no ledger signing key. Ask an administrator to assign one.',
    });
  }
  return { ref: user.signerKeyRef, address: user.signerAddress as Address };
}

/**
 * Runs the database write that follows a successful ledger transaction. The ledger cannot be rolled back,
 * so a failure here is logged with the transaction hash for reconciliation instead of being swallowed.
 */
export async function persistAfterLedger<T>(
  logger: Logger,
  txHash: string,
  persist: () => Promise<T>,
): Promise<T> {
  try {
    return await persist();
  } catch (error) {
    logger.error(
      `RECONCILIATION REQUIRED: ledger transaction ${txHash} succeeded but the database write failed`,
      error instanceof Error ? error.stack : String(error),
    );
    throw new ReconciliationRequiredError('Database write failed after ledger write', txHash);
  }
}

import { deployments } from './generated/deployments';
import type { Deployment } from './types';

export { landRegistryAbi } from './generated/abi';
export { deployments };
export type { Deployment };

/**
 * Shown wherever a ledger record is displayed or returned. A record on the ledger is evidence that a record
 * existed in a given form at a given time; it is not proof of legal ownership.
 */
export const LEGAL_NOTICE =
  'Blockchain records are evidence only and do not establish legal ownership. Legal title is determined by ' +
  'the official land register of the jurisdiction and by deeds executed under its law.';

/** Document types the registry accepts. `DEED` is the only type a transfer may reference. */
export const DOCUMENT_TYPES = ['DEED', 'SURVEY', 'MORTGAGE', 'DISCHARGE', 'COURT_ORDER', 'OTHER'] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

/** Mirrors `LandRegistry.TransferStatus`. */
export const ONCHAIN_TRANSFER_STATUS = ['NONE', 'PENDING', 'COMPLETED', 'CANCELLED'] as const;
export type OnchainTransferStatus = (typeof ONCHAIN_TRANSFER_STATUS)[number];

/** Returns the deployment for a chain, or throws with a hint to deploy first. */
export function getDeployment(chainId: number): Deployment {
  const deployment = deployments[String(chainId)];
  if (!deployment) {
    throw new Error(`LandRegistry is not deployed on chain ${chainId}. Run \`pnpm deploy:local\` first.`);
  }
  return deployment;
}

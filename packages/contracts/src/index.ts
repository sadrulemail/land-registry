import { deployments } from './generated/deployments';
import type { Deployment } from './types';

export { landRegistryAbi } from './generated/abi';
export { deployments };
export type { Deployment };
export * from './bangladesh';

/**
 * Shown wherever a ledger record is displayed or returned. A record on the ledger is evidence that a record
 * existed in a given form at a given time; it is not proof of legal ownership.
 */
export const LEGAL_NOTICE =
  'Blockchain records are evidence only and do not establish legal ownership. In Bangladesh, ownership of ' +
  'land is determined under its land laws: through deeds registered under the Registration Act, 1908, the ' +
  'record of rights (khatian) kept by the Government and, in a dispute, the courts.';

/** LEGAL_NOTICE in Bangla, for the Bangla interface. */
export const LEGAL_NOTICE_BN =
  'ব্লকচেইনের রেকর্ড কেবল প্রমাণ; এটি আইনগত মালিকানা প্রতিষ্ঠা করে না। বাংলাদেশে জমির মালিকানা নির্ধারিত হয় ' +
  'দেশের ভূমি আইন অনুযায়ী: রেজিস্ট্রেশন আইন, ১৯০৮-এর অধীনে নিবন্ধিত দলিল, সরকারের সংরক্ষিত স্বত্বলিপি ' +
  '(খতিয়ান) এবং বিরোধের ক্ষেত্রে আদালতের মাধ্যমে।';

/**
 * Document types the registry accepts. `DEED` is the instrument a transfer cites (a registered deed, a court
 * decree or a succession certificate) and the only type a transfer may reference. The others are the
 * records Bangladeshi due diligence relies on: khatian, mutation (namjari) order and DCR, land development
 * tax receipt (dakhila), mouza map, succession (warish) certificate and power of attorney.
 */
export const DOCUMENT_TYPES = [
  'DEED',
  'KHATIAN',
  'MUTATION_ORDER',
  'DCR',
  'LAND_TAX_RECEIPT',
  'MOUZA_MAP',
  'SURVEY',
  'SUCCESSION_CERTIFICATE',
  'POWER_OF_ATTORNEY',
  'MORTGAGE',
  'DISCHARGE',
  'COURT_ORDER',
  'OTHER',
] as const;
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

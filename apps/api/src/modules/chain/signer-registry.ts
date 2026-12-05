import { Injectable } from '@nestjs/common';
import type { Hex } from 'viem';
import { type PrivateKeyAccount, privateKeyToAccount } from 'viem/accounts';

const SIGNER_REF = /^SIGNER_KEY_[A-Z0-9_]{1,48}$/;
const PRIVATE_KEY = /^0x[0-9a-fA-F]{64}$/;

/**
 * Resolves a user's signer reference to a signing account.
 *
 * Development implementation: the reference names an environment variable holding the key. In production,
 * replace this provider with one backed by a key management service (AWS KMS, Azure Key Vault, an HSM),
 * so keys never enter the API's memory; the rest of the API only depends on `resolve()`.
 */
@Injectable()
export class SignerRegistry {
  private readonly accounts = new Map<string, PrivateKeyAccount>();

  resolve(ref: string): PrivateKeyAccount {
    const cached = this.accounts.get(ref);
    if (cached) return cached;
    if (!SIGNER_REF.test(ref)) throw new Error(`Invalid signer reference "${ref}"; expected SIGNER_KEY_*.`);
    const key = process.env[ref];
    if (!key || !PRIVATE_KEY.test(key)) throw new Error(`Signing key ${ref} is not configured.`);
    const account = privateKeyToAccount(key as Hex);
    this.accounts.set(ref, account);
    return account;
  }

  /** Returns the account address for a reference, or null when no usable key is configured. */
  addressOf(ref: string): string | null {
    try {
      return this.resolve(ref).address;
    } catch {
      return null;
    }
  }
}

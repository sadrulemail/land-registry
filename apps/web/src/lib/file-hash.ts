/**
 * SHA-256 fingerprint of a file as 64 lowercase hex characters, computed locally with Web Crypto: the
 * same fingerprint the API anchors on the ledger. Verifying a document never uploads it.
 */
export async function sha256Hex(data: Blob | ArrayBuffer): Promise<string> {
  const bytes = data instanceof Blob ? await data.arrayBuffer() : data;
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Accepts a pasted fingerprint with or without a 0x prefix; returns it in lowercase, or null if invalid. */
export function normalizeSha256(value: string): string | null {
  const trimmed = value.trim().replace(/^0x/i, '');
  return /^[0-9a-f]{64}$/i.test(trimmed) ? trimmed.toLowerCase() : null;
}

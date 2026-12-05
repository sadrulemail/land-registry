/** File types the registry accepts: scanned or digitally signed legal documents and plans. */
export const ALLOWED_MIME_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/tiff'] as const;
export type AllowedMimeType = (typeof ALLOWED_MIME_TYPES)[number];

const SIGNATURES: readonly { type: AllowedMimeType; bytes: readonly number[] }[] = [
  { type: 'application/pdf', bytes: [0x25, 0x50, 0x44, 0x46, 0x2d] }, // "%PDF-"
  { type: 'image/png', bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { type: 'image/jpeg', bytes: [0xff, 0xd8, 0xff] },
  { type: 'image/tiff', bytes: [0x49, 0x49, 0x2a, 0x00] }, // little-endian
  { type: 'image/tiff', bytes: [0x4d, 0x4d, 0x00, 0x2a] }, // big-endian
];

/** Identifies a file by its leading bytes. The type the client declares is never trusted. */
export function detectFileType(data: Buffer): AllowedMimeType | null {
  const match = SIGNATURES.find(
    ({ bytes }) => data.length >= bytes.length && bytes.every((byte, index) => data[index] === byte),
  );
  return match?.type ?? null;
}

const MAX_FILE_NAME = 200;

/**
 * A file name safe to store and show: multer hands over UTF-8 names decoded as Latin-1, so they are
 * re-decoded; any path, control characters and characters Windows forbids are removed.
 */
export function cleanFileName(raw: string): string {
  const decoded = Buffer.from(raw, 'latin1').toString('utf8');
  const name = decoded.includes('\uFFFD') ? raw : decoded;
  const base = name.split(/[\\/]/).pop() ?? '';
  // eslint-disable-next-line no-control-regex
  const cleaned = base.replace(/[\u0000-\u001f\u007f<>:"|?*]/g, '_').trim();
  return cleaned.slice(0, MAX_FILE_NAME) || 'document';
}

/** Content-Disposition for a download, with an ASCII fallback and the exact name per RFC 6266. */
export function attachmentDisposition(fileName: string): string {
  const ascii = fileName.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

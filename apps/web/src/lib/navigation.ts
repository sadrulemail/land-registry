// URL helpers shared by list pages and the sign-in flow. Pure functions, so they are unit tested.

type SearchParam = string | string[] | undefined;

/** The first value of a search parameter, trimmed; undefined when absent or blank. */
export function firstParam(value: SearchParam): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  const trimmed = raw?.trim();
  return trimmed ? trimmed : undefined;
}

/** A 1-based page number from a search parameter; anything that is not a positive integer reads as 1. */
export function pageParam(value: SearchParam): number {
  const raw = firstParam(value);
  if (!raw || !/^\d{1,6}$/.test(raw)) return 1;
  return Math.max(1, Number(raw));
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Record ids in URLs are UUIDs; anything else is a broken link, answered with a 404 before calling the API. */
export function isUuid(value: string): boolean {
  return UUID.test(value);
}

/** `path` with the given query parameters, leaving out empty ones and page 1. */
export function withQuery(path: string, params: Record<string, string | number | undefined | null>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    if (key === 'page' && Number(value) === 1) continue;
    query.set(key, String(value));
  }
  const text = query.toString();
  return text ? `${path}?${text}` : path;
}

/**
 * Where to send someone after they sign in. Only a path on this site is accepted, so a crafted
 * `?next=` link cannot send users to another origin (open redirect). Browsers drop tabs and newlines
 * from URLs, so "/\t/evil.example" would become "//evil.example": control characters are refused too.
 */
export function safeNextPath(value: SearchParam): string {
  const candidate = firstParam(value);
  if (!candidate || !candidate.startsWith('/')) return '/';
  if (candidate.startsWith('//') || candidate.startsWith('/login')) return '/';
  for (const character of candidate) {
    if (character.charCodeAt(0) < 0x20 || character === '\\') return '/';
  }
  return candidate;
}

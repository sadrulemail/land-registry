import 'server-only';
import { cookies, headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { SESSION_COOKIE } from './session';
import type { Me } from './types';

const API_URL = `${process.env.API_INTERNAL_URL ?? 'http://localhost:4100'}/api/v1`;

export class ServerApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = 'ServerApiError';
  }
}

async function request(path: string): Promise<Response> {
  const session = (await cookies()).get(SESSION_COOKIE)?.value;
  const forwardedFor = (await headers()).get('x-forwarded-for');
  const requestHeaders: Record<string, string> = { accept: 'application/json' };
  if (session) requestHeaders.cookie = `${SESSION_COOKIE}=${session}`;
  if (forwardedFor) requestHeaders['x-forwarded-for'] = forwardedFor;
  return fetch(`${API_URL}${path}`, { headers: requestHeaders, cache: 'no-store' });
}

/**
 * GET from the API on behalf of the signed-in user, for Server Components. An expired session sends the
 * user to sign in, a missing record renders the not-found page, and anything else unexpected throws to
 * the nearest error boundary. `accept` lists other statuses whose body is still the answer, such as 503
 * from /health when the service is degraded.
 */
export async function apiGet<T>(path: string, options: { accept?: readonly number[] } = {}): Promise<T> {
  const response = await request(path);
  if (response.status === 401) redirect('/login');
  if (response.status === 404) notFound();
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok && !options.accept?.includes(response.status)) {
    const { code, message } = (body ?? {}) as { code?: string; message?: string | string[] };
    throw new ServerApiError(
      Array.isArray(message) ? message.join('; ') : (message ?? response.statusText),
      response.status,
      code ?? 'ERROR',
    );
  }
  return body as T;
}

/** The signed-in user, or null. Cached per request, so layouts and pages share one lookup. */
export const getMe = cache(async (): Promise<Me | null> => {
  const response = await request('/auth/me');
  if (!response.ok) return null;
  return (await response.json()) as Me;
});

/** The signed-in user; sends anyone else to sign in. */
export async function requireMe(): Promise<Me> {
  const me = await getMe();
  if (!me) redirect('/login');
  return me;
}

import { type NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE } from '@/lib/session';

/**
 * Sends visitors without a session cookie to sign in before a registry page renders. This is only a
 * shortcut: the API checks the session on every request, and the registry layout redirects when the
 * cookie has expired.
 */
export function proxy(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();
  const login = new URL('/login', request.url);
  const next = `${request.nextUrl.pathname}${request.nextUrl.search}`;
  if (next !== '/') login.searchParams.set('next', next);
  return NextResponse.redirect(login);
}

export const config = {
  // Everything except the API proxy, Next.js assets, the public pages and root files such as icon.svg.
  matcher: ['/((?!api/|_next/|login|verify|[^/]+\\.[a-z0-9]+$).*)'],
};

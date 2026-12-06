import type { Dictionary } from './i18n/dictionaries';

/** Error from the API, with its stable `code` (e.g. TRANSFER_ALREADY_PENDING) and readable message. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  /** Sent as JSON. */
  json?: unknown;
  /** Sent as multipart/form-data (file uploads). */
  form?: FormData;
}

/** Calls the API from the browser through the same-origin /api proxy; the session cookie goes along. */
export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { accept: 'application/json' };
  let body: BodyInit | undefined;
  if (options.json !== undefined) {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(options.json);
  } else if (options.form) {
    body = options.form;
  }
  const response = await fetch(`/api/v1${path}`, {
    method: options.method ?? (body ? 'POST' : 'GET'),
    headers,
    body,
    credentials: 'same-origin',
  });
  if (response.status === 204) return undefined as T;
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const { code, message } = (data ?? {}) as { code?: string; message?: string | string[] };
    const text = Array.isArray(message)
      ? message.join(' ')
      : (message ?? `Request failed (${response.status}).`);
    throw new ApiError(text, response.status, code ?? 'ERROR');
  }
  return data as T;
}

/**
 * A failure as the reader should see it. Bangla maps the API's stable error codes to Bangla; English
 * shows the API's own message, which names the field or record involved.
 */
export function errorMessage(error: unknown, t: Dictionary): string {
  if (error instanceof ApiError) {
    if (error.status === 429) return t.errors.tooManyRequests;
    const translated = t.errors.codes[error.code];
    if (translated) return translated;
    if (error.code === 'VALIDATION_FAILED') return t.errors.validation(error.message);
    return error.message;
  }
  if (error instanceof TypeError) return t.errors.unreachable;
  return t.errors.generic;
}

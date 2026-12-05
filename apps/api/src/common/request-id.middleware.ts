import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

const SAFE_ID = /^[\w-]{8,64}$/;

/** Assigns every request a correlation id, reusing a well-formed X-Request-Id from the caller. */
export function requestIdMiddleware(request: Request, response: Response, next: NextFunction): void {
  const incoming = request.header('x-request-id');
  const id = incoming && SAFE_ID.test(incoming) ? incoming : randomUUID();
  request.requestId = id;
  response.setHeader('X-Request-Id', id);
  next();
}

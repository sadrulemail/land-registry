import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';

// Every error the API raises carries a stable, machine-readable `code` next to a message written for people.
// AllExceptionsFilter copies both into the response body.

export function notFound(what: string): NotFoundException {
  return new NotFoundException({ code: 'NOT_FOUND', message: `${what} was not found.` });
}

export function badRequest(code: string, message: string): BadRequestException {
  return new BadRequestException({ code, message });
}

/** The caller's role may not do this, whatever the record. */
export function forbidden(code: string, message: string): ForbiddenException {
  return new ForbiddenException({ code, message });
}

/** The request clashes with the current state of a record (duplicate, already closed, still in use). */
export function conflict(code: string, message: string): ConflictException {
  return new ConflictException({ code, message });
}

/** The request is well-formed but breaks a business rule. */
export function unprocessable(code: string, message: string): UnprocessableEntityException {
  return new UnprocessableEntityException({ code, message });
}

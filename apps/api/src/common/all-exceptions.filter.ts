import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';
import { LedgerRevertError, LedgerUnavailableError, ReconciliationRequiredError } from './errors';

interface ErrorBody {
  statusCode: number;
  code: string;
  message: string | string[];
  requestId: string;
  timestamp: string;
}

const PG_UNIQUE_VIOLATION = '23505';
const PG_OPTIMISTIC_LOCK = 'OptimisticLockVersionMismatchError';

/** Turns every error into one JSON shape: `{ statusCode, code, message, requestId, timestamp }`. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('HTTP');

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const { statusCode, code, message } = this.describe(exception);

    if (statusCode >= 500) {
      const stack = exception instanceof Error ? exception.stack : String(exception);
      this.logger.error(`${request.method} ${request.originalUrl} [${request.requestId}] ${code}`, stack);
    }

    const body: ErrorBody = {
      statusCode,
      code,
      message,
      requestId: request.requestId,
      timestamp: new Date().toISOString(),
    };
    response.status(statusCode).json(body);
  }

  private describe(exception: unknown): Pick<ErrorBody, 'statusCode' | 'code' | 'message'> {
    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const payload = exception.getResponse();
      if (typeof payload === 'string') {
        return { statusCode, code: HttpStatus[statusCode] ?? 'ERROR', message: payload };
      }
      const { code, message } = payload as { code?: unknown; message?: unknown };
      return {
        statusCode,
        code: typeof code === 'string' ? code : (HttpStatus[statusCode] ?? 'ERROR'),
        message:
          typeof message === 'string' || Array.isArray(message)
            ? (message as string | string[])
            : exception.message,
      };
    }
    if (exception instanceof LedgerRevertError) {
      return {
        statusCode: HttpStatus.CONFLICT,
        code: `LEDGER_${toScreamingSnake(exception.errorName)}`,
        message: exception.message,
      };
    }
    if (exception instanceof LedgerUnavailableError) {
      return {
        statusCode: HttpStatus.SERVICE_UNAVAILABLE,
        code: 'LEDGER_UNAVAILABLE',
        message: 'The ledger is not reachable right now. Nothing was recorded; try again shortly.',
      };
    }
    if (exception instanceof ReconciliationRequiredError) {
      return {
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        code: 'RECONCILIATION_REQUIRED',
        message: `Recorded on the ledger (${exception.txHash}) but not saved in the registry database. An operator has been alerted.`,
      };
    }
    if (exception instanceof QueryFailedError) {
      const driverCode = (exception.driverError as { code?: string } | undefined)?.code;
      if (driverCode === PG_UNIQUE_VIOLATION) {
        return { statusCode: HttpStatus.CONFLICT, code: 'CONFLICT', message: 'That record already exists.' };
      }
    }
    if (exception instanceof Error && exception.name === PG_OPTIMISTIC_LOCK) {
      return {
        statusCode: HttpStatus.CONFLICT,
        code: 'STALE_RECORD',
        message: 'Someone else changed this record. Reload and try again.',
      };
    }
    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_ERROR',
      message: 'Unexpected error.',
    };
  }
}

function toScreamingSnake(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toUpperCase();
}

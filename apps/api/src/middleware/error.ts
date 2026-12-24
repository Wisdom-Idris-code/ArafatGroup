import type { NextFunction, Request, Response } from 'express';
import { AppError, ConflictError, NotFoundError, type ErrorDetail } from '../lib/errors.js';

export type ErrorResponseBody = {
  error: {
    code: string;
    message: string;
    details?: ErrorDetail[];
  };
};

/** Builds one response shape for all API errors. */
function toErrorBody(code: string, message: string, details?: readonly ErrorDetail[]): ErrorResponseBody {
  const body: ErrorResponseBody = { error: { code, message } };
  if (details && details.length > 0) {
    body.error.details = details.map((detail) => ({ path: detail.path, message: detail.message }));
  }
  return body;
}

/**
 * Maps known Prisma request errors to safe domain errors.
 * Constraint names, SQL and other database details are never sent to clients.
 */
export function mapPrismaError(err: unknown): AppError | null {
  if (typeof err !== 'object' || err === null) return null;
  const code = (err as { code?: unknown }).code;
  if (typeof code !== 'string') return null;

  switch (code) {
    case 'P2002':
      return new ConflictError('A record with this value already exists.');
    case 'P2003':
      return new ConflictError('The request conflicts with a related record.');
    case 'P2025':
      return new NotFoundError('The requested record was not found.');
    default:
      return null;
  }
}

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json(toErrorBody('NOT_FOUND', 'Not found'));
}

/**
 * Last error handler. Maps domain and known Prisma errors to safe responses.
 * Unexpected errors are logged on the server and return a generic 500 body.
 */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (res.headersSent) return;

  const mapped = err instanceof AppError ? err : mapPrismaError(err);
  if (mapped) {
    res.status(mapped.statusCode).json(toErrorBody(mapped.code, mapped.message, mapped.details));
    return;
  }

  console.error('[api] unhandled error:', err);
  res.status(500).json(toErrorBody('INTERNAL_ERROR', 'Internal server error'));
}

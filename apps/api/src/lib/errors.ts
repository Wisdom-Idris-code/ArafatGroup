export type ErrorDetail = {
  path: string;
  message: string;
};

/**
 * Base class for expected domain errors.
 * The error middleware maps each subclass to an HTTP status and a safe response body.
 */
export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: ErrorDetail[];

  constructor(statusCode: number, code: string, message: string, details?: ErrorDetail[]) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
    this.code = code;
    if (details && details.length > 0) {
      this.details = details;
    }
  }
}

/** Malformed input, empty body, unknown keys or an invalid enum or query value. */
export class BadRequestError extends AppError {
  constructor(message = 'Bad request.', details?: ErrorDetail[]) {
    super(400, 'BAD_REQUEST', message, details);
  }
}

/** Missing record, including a missing correction target. */
export class NotFoundError extends AppError {
  constructor(message = 'Resource not found.') {
    super(404, 'NOT_FOUND', message);
  }
}

/** Duplicate value, stock constraint or a write that conflicts with current state. */
export class ConflictError extends AppError {
  constructor(message = 'Request conflicts with the current state.') {
    super(409, 'CONFLICT', message);
  }
}

/** Business rule violation on valid input. */
export class UnprocessableError extends AppError {
  constructor(message = 'Request cannot be processed.') {
    super(422, 'UNPROCESSABLE', message);
  }
}

/** Missing admin authorization. */
export class ForbiddenError extends AppError {
  constructor(message = 'Forbidden.') {
    super(403, 'FORBIDDEN', message);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized.') {
    super(401, 'UNAUTHORIZED', message);
  }
}

/** A required integration or server setting is missing. */
export class ServiceUnavailableError extends AppError {
  constructor(message = 'Service unavailable.') {
    super(503, 'SERVICE_UNAVAILABLE', message);
  }
}

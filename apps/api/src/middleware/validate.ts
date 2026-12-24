import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ZodType } from 'zod';
import { BadRequestError, type ErrorDetail } from '../lib/errors.js';

export type ValidationTarget = 'params' | 'query' | 'body';

/** Zod schemas for the request components to validate. Missing components are skipped. */
export type RequestValidationSchemas = Partial<Record<ValidationTarget, ZodType>>;

const TARGETS: ValidationTarget[] = ['params', 'query', 'body'];

function formatPath(target: ValidationTarget, path: PropertyKey[]): string {
  if (path.length === 0) return target;
  return `${target}.${path.map(String).join('.')}`;
}

function setParsedValue(req: Request, target: ValidationTarget, value: unknown): void {
  if (target === 'query') {
    // Express 5 defines req.query as a getter. Define an own value instead of assigning.
    Object.defineProperty(req, 'query', {
      value,
      writable: true,
      enumerable: true,
      configurable: true,
    });
    return;
  }
  (req as unknown as Record<string, unknown>)[target] = value;
}

/**
 * Validates the selected request components with Zod and replaces each value with the parsed result.
 * On failure, passes a BadRequestError with the field details to the error middleware.
 */
export function validate(schemas: RequestValidationSchemas): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    const details: ErrorDetail[] = [];

    for (const target of TARGETS) {
      const schema = schemas[target];
      if (!schema) continue;

      const result = schema.safeParse(req[target]);
      if (result.success) {
        setParsedValue(req, target, result.data);
      } else {
        for (const issue of result.error.issues) {
          details.push({
            path: formatPath(target, issue.path),
            message: issue.message,
          });
        }
      }
    }

    if (details.length > 0) {
      next(new BadRequestError('Validation failed.', details));
      return;
    }

    next();
  };
}

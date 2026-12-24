import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  AppError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnprocessableError,
} from './errors.js';

test('each domain error has the planned status, code and default message', () => {
  const cases: Array<[AppError, number, string, string]> = [
    [new BadRequestError(), 400, 'BAD_REQUEST', 'Bad request.'],
    [new NotFoundError(), 404, 'NOT_FOUND', 'Resource not found.'],
    [new ConflictError(), 409, 'CONFLICT', 'Request conflicts with the current state.'],
    [new UnprocessableError(), 422, 'UNPROCESSABLE', 'Request cannot be processed.'],
    [new ForbiddenError(), 403, 'FORBIDDEN', 'Forbidden.'],
  ];

  for (const [error, status, code, message] of cases) {
    assert.ok(error instanceof Error);
    assert.ok(error instanceof AppError);
    assert.equal(error.statusCode, status);
    assert.equal(error.code, code);
    assert.equal(error.message, message);
    assert.equal(error.details, undefined);
  }
});

test('domain errors keep their class name and custom message', () => {
  const notFound = new NotFoundError('Product not found.');
  assert.equal(notFound.name, 'NotFoundError');
  assert.equal(notFound.message, 'Product not found.');

  const conflict = new ConflictError('SKU already exists.');
  assert.equal(conflict.name, 'ConflictError');
  assert.equal(conflict.statusCode, 409);
});

test('bad request details are kept when present', () => {
  const error = new BadRequestError('Validation failed.', [
    { path: 'body.name', message: 'Required' },
  ]);
  assert.deepEqual(error.details, [{ path: 'body.name', message: 'Required' }]);
});

test('empty details are dropped', () => {
  const error = new BadRequestError('Bad input.', []);
  assert.equal(error.details, undefined);
});

import type { NextFunction, Request, Response } from 'express';
import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { ForbiddenError, UnauthorizedError } from '../lib/errors.js';

function base64UrlEncode(value: string): string {
  return Buffer.from(value).toString('base64url');
}

function base64UrlDecode(value: string): string {
  return Buffer.from(value, 'base64url').toString('utf8');
}

function signToken(payload: Record<string, unknown>): string {
  if (!env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured.');
  }
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64UrlEncode(JSON.stringify(payload));
  const secret = env.JWT_SECRET as string;
  const signature = crypto
    .createHmac('sha256', secret)
    .update(`${header}.${body}`)
    .digest('base64url');
  return `${header}.${body}.${signature}`;
}

function verifyToken(token: string): Record<string, unknown> {
  if (!env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured.');
  }
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Invalid token.');
  const headerPart = parts[0] as string;
  const bodyPart = parts[1] as string;
  const signaturePart = parts[2] as string;

  let header: { alg?: unknown; typ?: unknown };
  let payload: Record<string, unknown>;
  try {
    header = JSON.parse(base64UrlDecode(headerPart)) as { alg?: unknown; typ?: unknown };
    payload = JSON.parse(base64UrlDecode(bodyPart)) as Record<string, unknown>;
  } catch {
    throw new Error('Malformed token.');
  }

  if (header.alg !== 'HS256') {
    throw new Error('Unsupported algorithm.');
  }
  if (typeof payload.exp !== 'number') {
    throw new Error('Missing expiry.');
  }
  if (payload.exp < Math.floor(Date.now() / 1000)) {
    throw new Error('Token expired.');
  }

  const secret = env.JWT_SECRET as string;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${headerPart}.${bodyPart}`)
    .digest('base64url');

  let signatureBuffer: Buffer;
  let expectedBuffer: Buffer;
  try {
    signatureBuffer = Buffer.from(signaturePart, 'base64url');
    expectedBuffer = Buffer.from(expected, 'base64url');
  } catch {
    throw new Error('Malformed signature.');
  }
  if (signatureBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(signatureBuffer, expectedBuffer)) {
    throw new Error('Invalid signature.');
  }

  return payload;
}

export function issueAdminToken(email: string): string {
  const now = Math.floor(Date.now() / 1000);
  return signToken({ sub: email, role: 'admin', iat: now, exp: now + 8 * 60 * 60 });
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!env.JWT_SECRET) {
    next(new Error('JWT_SECRET is not configured.'));
    return;
  }
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    next(new UnauthorizedError('Missing bearer token.'));
    return;
  }
  try {
    const payload = verifyToken(header.slice(7));
    if (payload.role !== 'admin') {
      next(new ForbiddenError('Admin role required.'));
      return;
    }
    (req as Request & { admin?: unknown }).admin = payload;
    next();
  } catch {
    next(new UnauthorizedError('Invalid or expired token.'));
  }
}
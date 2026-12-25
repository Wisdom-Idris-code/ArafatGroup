import crypto from 'node:crypto';

/** Creates a cryptographically random opaque token. Never stored in plaintext. */
export function generateToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

/** Hashes an opaque token for storage and lookup. */
export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/** Constant-time string compare for same-length secrets. */
export function safeEqualString(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

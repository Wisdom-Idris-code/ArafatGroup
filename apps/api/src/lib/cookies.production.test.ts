import assert from 'node:assert/strict';
import { test } from 'node:test';

// Verifies production cookie attributes for same-origin Vercel -> Railway calls.
// Uses dummy environment values only. No database connection is opened.
process.env.NODE_ENV = 'production';
process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:5432/test_only';
process.env.JWT_SECRET = 'test-only-secret-that-is-at-least-32-characters-long';
process.env.ADMIN_EMAIL = 'admin@example.com';
// Production startup must also accept a password hash without ADMIN_PASSWORD.
delete process.env.ADMIN_PASSWORD;
process.env.ADMIN_PASSWORD_HASH = '$2b$12$C6UzMDM.H6dfI/f/IKcEe.5Yq6m8G6rYl1YqLQ2YhU2YhU2YhU2Yh';
process.env.WEB_ORIGIN = 'https://frontend.example';
process.env.PROXY_SHARED_SECRET = 'a-production-proxy-secret-that-is-long-enough';

test('production session cookies are host-only, Secure, SameSite=Lax and HttpOnly; CSRF cookie is readable', async () => {
  const { sessionCookieOptions, csrfCookieOptions, setSessionCookie, clearSessionCookie } =
    await import('./cookies.js');

  const session = sessionCookieOptions(60_000);
  assert.deepEqual(session, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60_000,
  });
  assert.equal('domain' in session, false);
  assert.equal(csrfCookieOptions().httpOnly, false);
  assert.equal(csrfCookieOptions().secure, true);
  assert.equal(csrfCookieOptions().sameSite, 'lax');
  assert.equal(csrfCookieOptions().path, '/');
  assert.equal('domain' in csrfCookieOptions(), false);

  const setCalls: unknown[] = [];
  const clearCalls: unknown[] = [];
  const fakeRes = {
    cookie: (...args: unknown[]) => {
      setCalls.push(args);
    },
    clearCookie: (...args: unknown[]) => {
      clearCalls.push(args);
    },
  } as unknown as Parameters<typeof setSessionCookie>[0];

  setSessionCookie(fakeRes, 'arafat_customer_session', 'token', 1000);
  assert.deepEqual(setCalls[0], [
    'arafat_customer_session',
    'token',
    { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 1000 },
  ]);

  clearSessionCookie(fakeRes, 'arafat_customer_session');
  assert.deepEqual(clearCalls[0], [
    'arafat_customer_session',
    { httpOnly: true, secure: true, sameSite: 'lax', path: '/' },
  ]);
});

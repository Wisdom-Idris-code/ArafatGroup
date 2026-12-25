import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { UnauthorizedError } from '../lib/errors.js';
import { hashToken } from '../lib/tokens.js';

// Real-database checks for admin and customer session storage, expiry and
// revocation. Runs only when TEST_DATABASE_URL points to a disposable
// PostgreSQL database.
const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const skip = !testDatabaseUrl
  ? 'TEST_DATABASE_URL is not set. No disposable test database available.'
  : false;

let sharedClient: PrismaClient | undefined;

after(async () => {
  if (sharedClient) await sharedClient.$disconnect();
});

function prefix(): string {
  return `auth-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function setup() {
  process.env.NODE_ENV = 'test';
  const { getPrismaClient } = await import('../lib/prisma.js');
  const { AdminAuthService } = await import('./adminAuthService.js');
  const { CustomerAuthService } = await import('./customerAuthService.js');
  const client = getPrismaClient();
  sharedClient = client;
  return {
    client,
    admin: new AdminAuthService(client, {
      email: 'admin-test@example.com',
      password: 'strong-test-password',
      sessionTtlHours: 1,
    }),
    customers: new CustomerAuthService(client, 1),
  };
}

test(
  'admin login creates a hashed session, logout revokes it and expired sessions are rejected',
  { skip },
  async () => {
    const { client, admin } = await setup();
    const hashes: string[] = [];
    try {
      await assert.rejects(admin.login('admin-test@example.com', 'wrong'), UnauthorizedError);
      await assert.rejects(admin.login('other@example.com', 'strong-test-password'), UnauthorizedError);

      const first = await admin.login('ADMIN-TEST@example.com', 'strong-test-password');
      const firstHash = hashToken(first.token);
      hashes.push(firstHash);
      assert.equal(first.email, 'admin-test@example.com');
      const row = await client.adminSession.findUnique({ where: { tokenHash: firstHash } });
      assert.ok(row);
      assert.notEqual(row.tokenHash, first.token);
      assert.ok(row.expiresAt.getTime() > Date.now());
      assert.equal(row.revokedAt, null);
      const principal = await admin.verifySession(first.token);
      assert.equal(principal?.email, 'admin-test@example.com');
      assert.equal(principal?.sessionId, row.id);

      await admin.logout(first.token);
      assert.equal(await admin.verifySession(first.token), null);
      const revoked = await client.adminSession.findUnique({ where: { tokenHash: firstHash } });
      assert.ok(revoked?.revokedAt instanceof Date);

      // Expired session is rejected even without logout.
      const second = await admin.login('admin-test@example.com', 'strong-test-password');
      const secondHash = hashToken(second.token);
      hashes.push(secondHash);
      await client.adminSession.update({
        where: { tokenHash: secondHash },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      assert.equal(await admin.verifySession(second.token), null);
    } finally {
      if (hashes.length > 0) {
        await client.adminSession.deleteMany({ where: { tokenHash: { in: hashes } } });
      }
    }
  },
);

test(
  'customer password hashing, sessions, logout revocation, expiry and disabled accounts work on the disposable database',
  { skip },
  async () => {
    const { client, customers } = await setup();
    const p = prefix();
    const email = `${p}@example.com`;
    try {
      const registered = await customers.register({ email: `${p}@Example.com`, password: 'correct-horse-battery' });
      assert.equal(registered.customer.email, email);

      const customerRow = await client.customer.findUnique({ where: { email } });
      assert.ok(customerRow);
      assert.match(customerRow.passwordHash, /^\$2[aby]\$12\$/);
      assert.notEqual(customerRow.passwordHash, 'correct-horse-battery');

      const sessionRows = await client.customerSession.findMany({
        where: { customerId: registered.customer.id },
      });
      assert.equal(sessionRows.length, 1);
      assert.equal(sessionRows[0]?.tokenHash, hashToken(registered.token));
      assert.notEqual(sessionRows[0]?.tokenHash, registered.token);

      // Logout revokes only the session that was used.
      const loggedIn = await customers.login(email, 'correct-horse-battery');
      await customers.logout(registered.token);
      assert.equal(await customers.verifySession(registered.token), null);
      assert.ok(await customers.verifySession(loggedIn.token));

      // Expired session is rejected.
      await client.customerSession.update({
        where: { tokenHash: hashToken(loggedIn.token) },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      assert.equal(await customers.verifySession(loggedIn.token), null);

      // Disabled accounts cannot log in and their live sessions stop working.
      const active = await customers.login(email, 'correct-horse-battery');
      assert.ok(await customers.verifySession(active.token));
      await client.customer.update({ where: { id: registered.customer.id }, data: { status: 'DISABLED' } });
      assert.equal(await customers.verifySession(active.token), null);
      await assert.rejects(customers.login(email, 'correct-horse-battery'), UnauthorizedError);
    } finally {
      await client.customer.deleteMany({ where: { email } });
    }
  },
);

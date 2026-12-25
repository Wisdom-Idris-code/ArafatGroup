import assert from 'node:assert/strict';
import { test } from 'node:test';
import bcrypt from 'bcryptjs';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { AdminAuthService } from './adminAuthService.js';
import { CustomerAuthService } from './customerAuthService.js';
import { ConflictError, ServiceUnavailableError, UnauthorizedError } from '../lib/errors.js';

type AdminSessionRow = {
  id: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
  lastUsedAt: Date;
};

function createAdminFake() {
  const sessions: AdminSessionRow[] = [];
  let seq = 0;
  const prisma = {
    adminSession: {
      create: async ({ data }: any) => {
        const row = {
          id: `s${++seq}`,
          tokenHash: data.tokenHash,
          expiresAt: data.expiresAt,
          revokedAt: null,
          createdAt: new Date(),
          lastUsedAt: new Date(),
        };
        sessions.push(row);
        return row;
      },
      findUnique: async ({ where }: any) =>
        sessions.find((row) => row.tokenHash === where.tokenHash) ?? null,
      update: async ({ where, data }: any) => {
        const row = sessions.find((entry) => entry.id === where.id);
        if (row) Object.assign(row, data);
        return row;
      },
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (const row of sessions) {
          if (row.tokenHash === where.tokenHash && row.revokedAt === null) {
            Object.assign(row, data);
            count += 1;
          }
        }
        return { count };
      },
    },
  };
  return { prisma: prisma as unknown as PrismaClient, sessions };
}

const adminConfig = {
  email: 'admin@example.com',
  password: 'strong-admin-password',
  sessionTtlHours: 8,
};

test('admin login accepts correct credentials and stores only a hashed session token', async () => {
  const { prisma, sessions } = createAdminFake();
  const service = new AdminAuthService(prisma, adminConfig);
  const result = await service.login('ADMIN@example.com', 'strong-admin-password');
  assert.equal(result.email, 'admin@example.com');
  assert.ok(result.token.length > 20);
  assert.equal(sessions.length, 1);
  assert.notEqual(sessions[0]?.tokenHash, result.token);
  assert.ok(await service.verifySession(result.token));
});

test('admin login rejects wrong credentials with a generic error', async () => {
  const { prisma } = createAdminFake();
  const service = new AdminAuthService(prisma, adminConfig);
  await assert.rejects(
    service.login('admin@example.com', 'wrong'),
    (error: unknown) => error instanceof UnauthorizedError && error.message === 'Invalid email or password.',
  );
  await assert.rejects(
    service.login('other@example.com', 'strong-admin-password'),
    (error: unknown) => error instanceof UnauthorizedError,
  );
});

test('admin login supports a bcrypt password hash', async () => {
  const { prisma } = createAdminFake();
  const passwordHash = await bcrypt.hash('hashed-password', 4);
  const service = new AdminAuthService(prisma, { ...adminConfig, password: undefined, passwordHash });
  const result = await service.login('admin@example.com', 'hashed-password');
  assert.ok(await service.verifySession(result.token));
  await assert.rejects(service.login('admin@example.com', 'wrong'), UnauthorizedError);
});

test('admin login returns 503 when credentials are not configured', async () => {
  const { prisma } = createAdminFake();
  const service = new AdminAuthService(prisma, { sessionTtlHours: 8 });
  await assert.rejects(service.login('admin@example.com', 'x'), ServiceUnavailableError);
});

test('admin logout revokes the session and expired sessions are rejected', async () => {
  const { prisma, sessions } = createAdminFake();
  const service = new AdminAuthService(prisma, adminConfig);
  const result = await service.login('admin@example.com', 'strong-admin-password');
  await service.logout(result.token);
  assert.ok(sessions[0]?.revokedAt instanceof Date);
  assert.equal(await service.verifySession(result.token), null);

  const second = await service.login('admin@example.com', 'strong-admin-password');
  if (sessions[1]) sessions[1].expiresAt = new Date(Date.now() - 1000);
  assert.equal(await service.verifySession(second.token), null);
});

type CustomerRow = {
  id: string;
  email: string;
  passwordHash: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  status: 'ACTIVE' | 'DISABLED';
};
type SessionRow = {
  id: string;
  customerId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  lastUsedAt: Date;
};

function createCustomerFake() {
  const customers: CustomerRow[] = [];
  const sessions: SessionRow[] = [];
  let cseq = 0;
  let sseq = 0;
  const db = {
    customer: {
      create: async ({ data }: any) => {
        if (customers.some((row) => row.email === data.email)) {
          const error = new Error('unique') as Error & { code?: string };
          error.code = 'P2002';
          throw error;
        }
        const row: CustomerRow = {
          id: `c${++cseq}`,
          email: data.email,
          passwordHash: data.passwordHash,
          firstName: data.firstName ?? null,
          lastName: data.lastName ?? null,
          phone: data.phone ?? null,
          status: 'ACTIVE',
        };
        customers.push(row);
        return row;
      },
      findUnique: async ({ where }: any) => {
        if (where.id) return customers.find((row) => row.id === where.id) ?? null;
        return customers.find((row) => row.email === where.email) ?? null;
      },
    },
    customerSession: {
      create: async ({ data }: any) => {
        const row: SessionRow = {
          id: `cs${++sseq}`,
          customerId: data.customerId,
          tokenHash: data.tokenHash,
          expiresAt: data.expiresAt,
          revokedAt: null,
          lastUsedAt: new Date(),
        };
        sessions.push(row);
        return row;
      },
      findUnique: async ({ where }: any) => {
        const row = sessions.find((entry) => entry.tokenHash === where.tokenHash);
        if (!row) return null;
        const customer = customers.find((entry) => entry.id === row.customerId);
        return { ...row, customer };
      },
      update: async ({ where, data }: any) => {
        const row = sessions.find((entry) => entry.id === where.id);
        if (row) Object.assign(row, data);
        return row;
      },
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (const row of sessions) {
          if (row.tokenHash === where.tokenHash && row.revokedAt === null) {
            Object.assign(row, data);
            count += 1;
          }
        }
        return { count };
      },
    },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(db),
  };
  return { prisma: db as unknown as PrismaClient, customers, sessions };
}

test('customer registration hashes passwords and rejects duplicate emails', async () => {
  const { prisma, customers } = createCustomerFake();
  const service = new CustomerAuthService(prisma, 1);
  const result = await service.register({
    email: 'Buyer@Example.com',
    password: 'correct-horse-battery',
    firstName: 'Ada',
  });
  assert.equal(result.customer.email, 'buyer@example.com');
  assert.equal(customers.length, 1);
  assert.notEqual(customers[0]?.passwordHash, 'correct-horse-battery');
  assert.ok(await bcrypt.compare('correct-horse-battery', customers[0]?.passwordHash as string));

  await assert.rejects(
    service.register({ email: 'buyer@example.com', password: 'another-password' }),
    ConflictError,
  );
});

test('customer login checks the hash, rejects invalid credentials and supports logout', async () => {
  const { prisma, sessions } = createCustomerFake();
  const service = new CustomerAuthService(prisma, 1);
  await service.register({ email: 'buyer@example.com', password: 'correct-horse-battery' });

  await assert.rejects(
    service.login('buyer@example.com', 'wrong-password'),
    (error: unknown) => error instanceof UnauthorizedError && error.message === 'Invalid email or password.',
  );
  await assert.rejects(
    service.login('nobody@example.com', 'correct-horse-battery'),
    (error: unknown) => error instanceof UnauthorizedError && error.message === 'Invalid email or password.',
  );

  const login = await service.login('buyer@example.com', 'correct-horse-battery');
  assert.ok(await service.verifySession(login.token));
  await service.logout(login.token);
  assert.equal(await service.verifySession(login.token), null);
  assert.ok(sessions.some((row) => row.revokedAt !== null));
});

test('customer sessions expire and disabled accounts cannot authenticate', async () => {
  const { prisma, customers, sessions } = createCustomerFake();
  const service = new CustomerAuthService(prisma, 1);
  const registered = await service.register({ email: 'buyer@example.com', password: 'correct-horse-battery' });
  const row = sessions.find((entry) => entry.customerId === registered.customer.id);
  if (row) row.expiresAt = new Date(Date.now() - 1000);
  assert.equal(await service.verifySession(registered.token), null);

  if (customers[0]) customers[0].status = 'DISABLED';
  await assert.rejects(service.login('buyer@example.com', 'correct-horse-battery'), UnauthorizedError);
});

import type { PrismaClient } from '../../generated/prisma/client.js';
import { env } from '../config/env.js';
import { ConflictError, UnauthorizedError } from '../lib/errors.js';
import { hashPassword, verifyPassword, verifyPasswordDummy } from '../lib/passwords.js';
import { generateToken, hashToken } from '../lib/tokens.js';
import type { CustomerPrincipal } from '../middleware/auth.js';

export type CustomerRegisterInput = {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
};

export type CustomerLoginResult = {
  customer: CustomerPrincipal;
  token: string;
  expiresAt: Date;
  maxAgeMs: number;
};

function toPrincipal(customer: {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
}): CustomerPrincipal {
  return {
    id: customer.id,
    email: customer.email,
    firstName: customer.firstName,
    lastName: customer.lastName,
  };
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

/**
 * Customer accounts and opaque revocable sessions.
 * Passwords are hashed with bcrypt (cost 12). Session tokens are stored as
 * SHA-256 hashes only. Login failures use one generic message and run one
 * bcrypt compare even when the email is unknown.
 */
export class CustomerAuthService {
  private readonly maxAgeMs: number;

  constructor(
    private readonly prisma: PrismaClient,
    sessionTtlHours: number = env.CUSTOMER_SESSION_TTL_HOURS,
  ) {
    this.maxAgeMs = Math.round(sessionTtlHours * 60 * 60 * 1000);
  }

  async register(input: CustomerRegisterInput): Promise<CustomerLoginResult> {
    const email = normalizeEmail(input.email);
    const passwordHash = await hashPassword(input.password);
    const token = generateToken();
    const expiresAt = new Date(Date.now() + this.maxAgeMs);

    try {
      const customer = await this.prisma.$transaction(async (tx) => {
        const created = await tx.customer.create({
          data: {
            email,
            passwordHash,
            firstName: input.firstName?.trim() || null,
            lastName: input.lastName?.trim() || null,
            phone: input.phone?.trim() || null,
          },
          select: { id: true, email: true, firstName: true, lastName: true },
        });
        await tx.customerSession.create({
          data: {
            customerId: created.id,
            tokenHash: hashToken(token),
            expiresAt,
          },
        });
        return created;
      });

      return { customer: toPrincipal(customer), token, expiresAt, maxAgeMs: this.maxAgeMs };
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictError('Unable to create an account with these details.');
      }
      throw error;
    }
  }

  async login(emailInput: string, passwordInput: string): Promise<CustomerLoginResult> {
    const email = normalizeEmail(emailInput);
    const customer = await this.prisma.customer.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        passwordHash: true,
        status: true,
      },
    });

    if (!customer) {
      await verifyPasswordDummy(passwordInput);
      throw new UnauthorizedError('Invalid email or password.');
    }

    const passwordOk = await verifyPassword(passwordInput, customer.passwordHash);
    if (!passwordOk || customer.status !== 'ACTIVE') {
      throw new UnauthorizedError('Invalid email or password.');
    }

    const token = generateToken();
    const expiresAt = new Date(Date.now() + this.maxAgeMs);
    await this.prisma.customerSession.create({
      data: {
        customerId: customer.id,
        tokenHash: hashToken(token),
        expiresAt,
      },
    });

    return { customer: toPrincipal(customer), token, expiresAt, maxAgeMs: this.maxAgeMs };
  }

  async verifySession(token: string): Promise<CustomerPrincipal | null> {
    const tokenHash = hashToken(token);
    const session = await this.prisma.customerSession.findUnique({
      where: { tokenHash },
      include: {
        customer: {
          select: { id: true, email: true, firstName: true, lastName: true, status: true },
        },
      },
    });
    if (
      !session ||
      session.revokedAt ||
      session.expiresAt.getTime() <= Date.now() ||
      session.customer.status !== 'ACTIVE'
    ) {
      return null;
    }
    await this.prisma.customerSession.update({
      where: { id: session.id },
      data: { lastUsedAt: new Date() },
    });
    return toPrincipal(session.customer);
  }

  async logout(token: string): Promise<void> {
    await this.prisma.customerSession.updateMany({
      where: { tokenHash: hashToken(token), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async getMe(customerId: string): Promise<CustomerPrincipal> {
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
      select: { id: true, email: true, firstName: true, lastName: true },
    });
    if (!customer) {
      throw new UnauthorizedError('Customer not found.');
    }
    return toPrincipal(customer);
  }
}

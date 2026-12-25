import type { PrismaClient } from '../../generated/prisma/client.js';
import { env } from '../config/env.js';
import {
  ServiceUnavailableError,
  UnauthorizedError,
} from '../lib/errors.js';
import { verifyPassword } from '../lib/passwords.js';
import { generateToken, hashToken, safeEqualString } from '../lib/tokens.js';
import type { AdminPrincipal } from '../middleware/auth.js';

export type AdminAuthConfig = {
  email?: string | undefined;
  password?: string | undefined;
  passwordHash?: string | undefined;
  sessionTtlHours: number;
};

function configFromEnv(): AdminAuthConfig {
  return {
    email: env.ADMIN_EMAIL,
    password: env.ADMIN_PASSWORD,
    passwordHash: env.ADMIN_PASSWORD_HASH,
    sessionTtlHours: env.ADMIN_SESSION_TTL_HOURS,
  };
}

export type AdminLoginResult = {
  email: string;
  token: string;
  expiresAt: Date;
  maxAgeMs: number;
};

/**
 * Admin authentication with opaque httpOnly session cookies.
 * Sessions are stored hashed in AdminSession and can be revoked on logout.
 * The single admin identity comes from ADMIN_EMAIL and ADMIN_PASSWORD
 * (or ADMIN_PASSWORD_HASH when set). No admin account creation endpoint exists.
 */
export class AdminAuthService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly config: AdminAuthConfig = configFromEnv(),
  ) {}

  private requireConfig(): Required<Pick<AdminAuthConfig, 'email'>> & AdminAuthConfig {
    if (!this.config.email || (!this.config.password && !this.config.passwordHash)) {
      throw new ServiceUnavailableError('Admin authentication is not configured.');
    }
    return this.config as Required<Pick<AdminAuthConfig, 'email'>> & AdminAuthConfig;
  }

  async login(emailInput: string, passwordInput: string): Promise<AdminLoginResult> {
    const config = this.requireConfig();
    const configuredEmail = (config.email as string).trim().toLowerCase();
    const email = emailInput.trim().toLowerCase();
    const emailMatch = safeEqualString(email, configuredEmail);

    let passwordMatch = false;
    if (config.passwordHash) {
      passwordMatch = await verifyPassword(passwordInput, config.passwordHash);
    } else if (config.password) {
      passwordMatch = safeEqualString(passwordInput, config.password);
    }

    if (!emailMatch || !passwordMatch) {
      throw new UnauthorizedError('Invalid email or password.');
    }

    const token = generateToken();
    const maxAgeMs = Math.round(config.sessionTtlHours * 60 * 60 * 1000);
    const expiresAt = new Date(Date.now() + maxAgeMs);
    await this.prisma.adminSession.create({
      data: { tokenHash: hashToken(token), expiresAt },
    });

    return { email: configuredEmail, token, expiresAt, maxAgeMs };
  }

  async verifySession(token: string): Promise<AdminPrincipal | null> {
    if (!this.config.email) return null;
    const tokenHash = hashToken(token);
    const session = await this.prisma.adminSession.findUnique({ where: { tokenHash } });
    if (!session || session.revokedAt || session.expiresAt.getTime() <= Date.now()) {
      return null;
    }
    await this.prisma.adminSession.update({
      where: { id: session.id },
      data: { lastUsedAt: new Date() },
    });
    return {
      email: this.config.email.trim().toLowerCase(),
      sessionId: session.id,
    };
  }

  async logout(token: string): Promise<void> {
    await this.prisma.adminSession.updateMany({
      where: { tokenHash: hashToken(token), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}

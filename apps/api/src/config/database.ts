// Runtime database connection selection and the test-database safety guard.
// Pure functions: this module opens no connection and never logs values.
// Error messages print variable names and a short reason only. They never print
// a connection string, password, username or Supabase project reference.

export type DatabaseEnv = {
  DATABASE_URL?: string | undefined;
  TEST_DATABASE_URL?: string | undefined;
  MIGRATION_URL?: string | undefined;
};

export type DatabaseEndpoint = {
  host: string;
  port: string;
  database: string;
};

type SupabaseIdentity = {
  isSupabaseHost: boolean;
  projectRef: string | null;
};

const LIVE_VARIABLES = ['DATABASE_URL', 'MIGRATION_URL'] as const;

/** Error for a database configuration or safety check failure. The message is safe to show. */
export class DatabaseConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DatabaseConfigError';
  }
}

function parseEndpoint(value: string): DatabaseEndpoint | null {
  try {
    const url = new URL(value);
    if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') return null;
    const host = url.hostname.toLowerCase();
    const port = url.port || '5432';
    const database = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
    if (!host || !database) return null;
    return { host, port, database };
  } catch {
    return null;
  }
}

function supabaseIdentity(value: string): SupabaseIdentity | null {
  try {
    const url = new URL(value);
    if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') return null;
    const host = url.hostname.toLowerCase();
    const isSupabaseHost =
      host === 'supabase.co' ||
      host.endsWith('.supabase.co') ||
      host === 'supabase.com' ||
      host.endsWith('.supabase.com');
    if (!isSupabaseHost) return { isSupabaseHost: false, projectRef: null };

    // Direct connection host: db.<project-ref>.supabase.co
    const direct = /^db\.([a-z0-9]+)\.supabase\.co$/.exec(host);
    if (direct?.[1]) return { isSupabaseHost: true, projectRef: direct[1].toLowerCase() };

    // Pooler connection host: *.pooler.supabase.com with username postgres.<project-ref>
    if (host.endsWith('.pooler.supabase.com')) {
      try {
        const username = decodeURIComponent(url.username);
        const pooler = /^postgres\.([a-z0-9]+)$/i.exec(username);
        if (pooler?.[1]) return { isSupabaseHost: true, projectRef: pooler[1].toLowerCase() };
      } catch {
        // Unreadable username. Treat as a Supabase host without a project reference.
      }
    }

    return { isSupabaseHost: true, projectRef: null };
  } catch {
    return null;
  }
}

function sameEndpoint(a: DatabaseEndpoint, b: DatabaseEndpoint): boolean {
  return a.host === b.host && a.port === b.port && a.database === b.database;
}

/**
 * Fails closed unless TEST_DATABASE_URL is confidently separate from every
 * configured live database (DATABASE_URL and MIGRATION_URL, when present).
 * Compare rules: same endpoint (host, port, database) fails. Same Supabase
 * project reference through another hostname also fails. Unreadable or
 * uncomparable Supabase identity fails.
 */
export function assertTestDatabaseIsSeparate(vars: DatabaseEnv): void {
  const testUrl = vars.TEST_DATABASE_URL;
  if (!testUrl) {
    throw new DatabaseConfigError(
      'TEST_DATABASE_URL is not set. Test mode never falls back to DATABASE_URL or MIGRATION_URL.',
    );
  }

  const testEndpoint = parseEndpoint(testUrl);
  const testIdentity = supabaseIdentity(testUrl);
  if (!testEndpoint || !testIdentity) {
    throw new DatabaseConfigError('TEST_DATABASE_URL is not a valid PostgreSQL connection URL.');
  }

  if (testIdentity.isSupabaseHost && !testIdentity.projectRef) {
    throw new DatabaseConfigError(
      'TEST_DATABASE_URL uses a Supabase host, but its project reference cannot be read. Cannot confirm that it is separate from the live database.',
    );
  }

  for (const name of LIVE_VARIABLES) {
    const liveUrl = vars[name];
    if (!liveUrl) continue;

    const liveEndpoint = parseEndpoint(liveUrl);
    const liveIdentity = supabaseIdentity(liveUrl);
    if (!liveEndpoint || !liveIdentity) {
      throw new DatabaseConfigError(
        `${name} is not a valid PostgreSQL connection URL. Cannot confirm that TEST_DATABASE_URL is separate.`,
      );
    }

    if (sameEndpoint(testEndpoint, liveEndpoint)) {
      throw new DatabaseConfigError(
        `TEST_DATABASE_URL matches the host, port and database name of ${name}.`,
      );
    }

    if (!liveIdentity.isSupabaseHost) continue;

    if (!liveIdentity.projectRef) {
      throw new DatabaseConfigError(
        `${name} uses a Supabase host, but its project reference cannot be read. Cannot confirm that TEST_DATABASE_URL is separate.`,
      );
    }

    if (testIdentity.isSupabaseHost && testIdentity.projectRef === liveIdentity.projectRef) {
      throw new DatabaseConfigError(`TEST_DATABASE_URL targets the same Supabase project as ${name}.`);
    }
  }

  // A Supabase test URL needs a configured live Supabase project reference to compare against.
  if (testIdentity.isSupabaseHost) {
    const hasLiveSupabaseRef = LIVE_VARIABLES.some((name) => {
      const liveUrl = vars[name];
      if (!liveUrl) return false;
      const identity = supabaseIdentity(liveUrl);
      return Boolean(identity?.isSupabaseHost && identity.projectRef);
    });
    if (!hasLiveSupabaseRef) {
      throw new DatabaseConfigError(
        'TEST_DATABASE_URL uses a Supabase host, but no live Supabase project reference is configured to confirm that it is separate.',
      );
    }
  }
}

/**
 * Selects the runtime connection string by mode. One variable per mode, no fallback.
 * Runtime: DATABASE_URL. Test mode (NODE_ENV=test): TEST_DATABASE_URL only.
 * Migration commands use MIGRATION_URL through apps/api/prisma7.config.ts.
 */
export function resolveRuntimeDatabaseUrl(nodeEnv: string, vars: DatabaseEnv): string {
  if (nodeEnv === 'test') {
    assertTestDatabaseIsSeparate(vars);
    // The guard already requires TEST_DATABASE_URL.
    return vars.TEST_DATABASE_URL as string;
  }

  const databaseUrl = vars.DATABASE_URL;
  if (!databaseUrl) {
    throw new DatabaseConfigError('DATABASE_URL is not set. The running API requires DATABASE_URL.');
  }
  if (!parseEndpoint(databaseUrl)) {
    throw new DatabaseConfigError('DATABASE_URL is not a valid PostgreSQL connection URL.');
  }
  return databaseUrl;
}

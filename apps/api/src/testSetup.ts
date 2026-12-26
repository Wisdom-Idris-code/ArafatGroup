// Loaded before any test file. When a disposable database is configured, force
// test mode so statically imported modules never load development or
// production database settings. Without TEST_DATABASE_URL the previous
// behaviour is kept and integration tests skip themselves.
if (process.env.TEST_DATABASE_URL) {
  process.env.NODE_ENV = 'test';
}

// Provide a test-only proxy secret when one is not set. The test command always
// loads this file, so unit tests that load env.ts in development mode keep a
// valid configuration without touching the real .env file.
process.env.PROXY_SHARED_SECRET ||= 'test-only-proxy-secret-that-is-long-enough';

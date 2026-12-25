// Loaded before any test file. When a disposable database is configured, force
// test mode so statically imported modules never load development or
// production database settings. Without TEST_DATABASE_URL the previous
// behaviour is kept and integration tests skip themselves.
if (process.env.TEST_DATABASE_URL) {
  process.env.NODE_ENV = 'test';
}

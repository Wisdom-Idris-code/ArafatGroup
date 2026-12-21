import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/server.ts'],
  format: ['esm'],
  platform: 'node',
  target: 'node20',
  clean: true,
  sourcemap: true,
  // Bundle the shared workspace package, because it is TypeScript source.
  noExternal: ['@arafat/shared'],
});

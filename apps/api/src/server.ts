import { createApp } from './app.js';
import { env } from './config/env.js';

const app = createApp();
const isProduction = env.NODE_ENV === 'production';
const port = isProduction ? (env.PORT ?? env.API_PORT) : env.API_PORT;
const host = isProduction ? '0.0.0.0' : env.HOST;

app.listen(port, host, () => {
  console.log(`[api] listening on http://${host}:${port} (${env.NODE_ENV})`);
});

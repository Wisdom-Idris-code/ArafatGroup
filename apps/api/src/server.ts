import { createApp } from './app.js';
import { env } from './config/env.js';

const app = createApp();

app.listen(env.API_PORT, env.HOST, () => {
  console.log(`[api] listening on http://${env.HOST}:${env.API_PORT} (${env.NODE_ENV})`);
});

# ARAFAT GROUP — Deployment and Rollback

## Architecture (Phase 11 Option B)

- The storefront runs on Vercel. The browser calls the same origin under `/api/v1/*`.
- `vercel.json` at the repository root uses `routes` to forward `/api/(.*)` to
  `https://arafatapi-production.up.railway.app/api/$1`. A `request.headers`
  transform with `op: set` injects `x-vercel-proxy-secret` from the server-side
  `PROXY_SHARED_SECRET` environment variable. Because the operation is `set`, a
  visitor cannot supply their own value. The route order is API proxy, then
  `filesystem`, then the SPA fallback to `/index.html`.
- The API runs on Railway. `apps/api/src/middleware/proxyAuth.ts` checks
  `x-vercel-proxy-secret` with a timing-safe comparison on every request before
  any route, CSRF check or rate limiter. A request without the correct secret is
  rejected with 401. This includes `/api/v1/health`, the public catalogue and
  direct Railway requests.
- `PROXY_SHARED_SECRET` is server-side only. It must never appear in a `VITE_`
  variable or in the frontend bundle.

## Build

- Root build: `npm run build`
- API build: `npm run build -w @arafat/api`
- Web build: `npm run build -w @arafat/web`
- The API `prebuild` script runs `prisma generate` before `tsup`. The generated
  client is not committed, so a clean build always regenerates it.

## API on Railway

- Build command: `npm run build -w @arafat/api`
- Start command: `npm run start -w @arafat/api` (`node dist/server.js`)
- In production the API binds to `0.0.0.0` and uses Railway's `PORT`. It falls
  back to `API_PORT` only if `PORT` is not set.
- `NODE_ENV=production` is required. If it is unset, validation falls back to
  `development` and still requires `PROXY_SHARED_SECRET`, but production-only
  checks such as HTTPS `WEB_ORIGIN`, `JWT_SECRET` and admin credentials would
  not run.

### Required Railway environment variables

| Variable | Notes |
|---|---|
| `NODE_ENV` | Must be `production`. |
| `DATABASE_URL` | Runtime PostgreSQL connection. Use the Supabase Session Pooler on port 5432 with `sslmode=require`. Never use port 6543. |
| `PROXY_SHARED_SECRET` | At least 16 characters. Must equal the Vercel value. Required whenever `NODE_ENV` is not `test`. |
| `WEB_ORIGIN` | Exact HTTPS origin of the storefront, for example `https://arafat-group5.vercel.app`. No path, query or wildcard. |
| `JWT_SECRET` | At least 32 characters. |
| `ADMIN_EMAIL` | Valid administrator email. |
| `ADMIN_PASSWORD` or `ADMIN_PASSWORD_HASH` | One is required. The bcrypt hash takes priority when both are set. |

### Railway-provided or optional variables

| Variable | Notes |
|---|---|
| `PORT` | Injected by Railway. |
| `API_PORT` | Fallback port, default `4000`. |
| `HOST` | Local development only. Production always binds `0.0.0.0`. |
| `ADMIN_SESSION_TTL_HOURS` | Default `8`. |
| `CUSTOMER_SESSION_TTL_HOURS` | Default `720`. |
| `CLOUDINARY_URL` or `CLOUDINARY_CLOUD_NAME` + `CLOUDINARY_API_KEY` + `CLOUDINARY_API_SECRET` | Optional for startup. Needed for image features. Keep server-side only. |

### Migration-only variable

| Variable | Notes |
|---|---|
| `MIGRATION_URL` | Used only by Prisma migration commands (`prisma7.config.ts`). Not used by the running API. Never set `TEST_DATABASE_URL` in production. |

Startup validation prints only missing or invalid variable names, never values.
The API exits when validation fails.

## Frontend on Vercel

| Setting | Value |
|---|---|
| Root Directory | Repository root. Required so the root `vercel.json` is read. |
| Install Command | `npm install` |
| Build Command | `npm run build -w @arafat/web` |
| Output Directory | `apps/web/dist` |
| Framework Preset | Vite |

### Vercel environment variables

| Variable | Notes |
|---|---|
| `PROXY_SHARED_SECRET` | Server-side. Same value as Railway. Used by the `vercel.json` transform. Never prefix it with `VITE_`. |
| `VITE_API_BASE_URL` | Set to `/api/v1` so browser calls stay same-origin through the proxy. |
| `VITE_CLOUDINARY_CLOUD_NAME` | Public value. Needed if the storefront loads Cloudinary media. |

## Proxy authentication and client IP

- `app.set('trust proxy', false)` is always used. Express does not trust any
  proxy hop by itself.
- After the shared secret passes, `createProxyAuth()` extracts the visitor IP
  from `x-real-ip`, then from the leftmost entry of `x-forwarded-for`. The value
  is validated with `node:net isIP` (IPv4 and IPv6).
- The verified IP is written to `req.ip` with `Object.defineProperty`. The
  rate limiters then key on that verified IP.
- A request without the correct secret cannot change `req.ip` or the rate-limit
  identity.
- `x-vercel-forwarded-for` is not trusted because Vercel does not document that
  it overwrites a client-supplied value.
- The limiter disables only the `xForwardedForHeader` validation because
  `trust proxy` is intentionally false. All other limiter validation stays on.

## Database

- PostgreSQL on Supabase.
- Apply migrations with `MIGRATION_URL`: `npm run db:migrate:deploy -w @arafat/api`.
- Do not run `db:migrate` (development) in production.
- Back up the database before applying migrations.
- Never use the live database for tests. Use `TEST_DATABASE_URL` pointing to a
  disposable database.
- Current migrations: `20261222000000_init_catalogue` and
  `20261225000000_commerce_foundation`.

## Deployment triggers and release coordination

- The repository has no GitHub Actions workflows, deploy hook scripts, Railway
  config file, or Vercel project link file. Railway and Vercel deployment
  triggers are configured in their dashboards.
- If the Railway and Vercel Git integrations are connected to `main`, a push to
  `main` can deploy both services at the same time. Verify the production branch
  and trigger settings in both dashboards before release.
- The two services are linked by `PROXY_SHARED_SECRET`, so the release is
  coordinated:
  1. Set `PROXY_SHARED_SECRET` on Railway and Vercel, and set all other
     required variables, before pushing the release commit.
  2. Prefer the Vercel deployment first. The new Vercel build calls the proxy and
     works against the old Railway API, which ignores the extra header.
  3. Then deploy Railway. Once Railway enforces the secret, the new Vercel proxy
     continues to work because it sends the same secret.
  4. If Railway finishes first while the old Vercel build is still live, direct
     Railway calls from that old build get 401 until the Vercel deploy finishes.
     Use a low-traffic window and monitor both deployments.
- Do not rotate `PROXY_SHARED_SECRET` on only one service. During rotation, set
  the new value on both services in a coordinated step.

## Verification after deployment

- Through Vercel: `GET /api/v1/health` returns 200 and `GET /api/v1/products`
  returns 200. There is no `X-Vercel-Error: NOT_FOUND`.
- Direct Railway: `GET /api/v1/health` without the secret returns 401. A wrong
  secret returns 401. A request with the correct secret returns 200.
- Logs: no `ERR_ERL_UNEXPECTED_X_FORWARDED_FOR` warning. Rejected direct
  requests show the proxy-auth rejection log without secret values.
- Rate limiting keys on the visitor IP. Responses include `RateLimit-*`
  headers.
- CSRF, cookies and session flows work through the Vercel origin.
- Authenticated responses keep `Cache-Control: no-store`. Public catalogue GETs
  may use the short public cache.
- Cloudinary images load through the storefront.
- Database migration status is current.

## Rollback

- Record the current Railway and Vercel deployment IDs before release.
- Roll back both services together. An old Vercel build calls Railway directly
  without the secret, so a hardened Railway rejects it.
- Vercel: restore the previous deployment.
- Railway: restore the previous deployment.
- Database rollback requires a restore from backup. Prisma migrations are
  forward-only. Do not edit applied migration files.

## Rate limiting

- `POST /api/v1/admin/auth/login` and `POST /api/v1/auth/login`: 5 requests per
  15 minutes per client IP.
- Public catalogue endpoints (`/products`, `/categories`, `/collections`):
  300 requests per 15 minutes per client IP.
- Protected admin endpoints (`/api/v1/admin/*`): 120 requests per 15 minutes
  per client IP.
- Rate-limited responses use HTTP 429 and the normal JSON error shape:
  `{ "error": { "code": "RATE_LIMITED", "message": "..." } }`.
- Standard `RateLimit-*` headers are included. Legacy `X-RateLimit-*` headers
  are disabled.

## Checks before release

- `npm run typecheck`
- `npm run test -w @arafat/api`
- `npm run test -w @arafat/web`
- `npm run build`
- Prisma schema validation: `npm run db:validate -w @arafat/api`

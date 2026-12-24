# ARAFAT GROUP

Premium furniture e-commerce platform built with React, Vite, Express, Prisma and PostgreSQL.

## Structure

- `apps/web` — React storefront and admin interface.
- `apps/api` — Express API and Prisma data layer.
- `packages/shared` — shared types and helpers.

## Requirements

- Node.js 20 or newer.
- npm.
- PostgreSQL database, or a Supabase project.

## Setup

1. Install dependencies:

```bash
npm install
```

2. Copy environment values into a private `.env` file in the project root. Use `.env.example` as the reference.

3. Configure the web app in `apps/web/.env.local`:

```bash
VITE_CLOUDINARY_CLOUD_NAME=your-cloud-name
VITE_API_BASE_URL=http://127.0.0.1:4000/api/v1
```

4. Generate the Prisma client:

```bash
npm run db:generate -w @arafat/api
```

5. Apply database migrations:

```bash
npm run db:migrate:deploy -w @arafat/api
```

## Development

Run the API and web app in separate terminals:

```bash
npm run dev:api
npm run dev:web
```

- API: `http://127.0.0.1:4000`
- Web: `http://127.0.0.1:5173`

## Scripts

From the project root:

```bash
npm run build        # build web and API
npm run typecheck    # typecheck shared, API and web
npm run format       # format the codebase
npm run format:check # check formatting
```

Workspace scripts:

```bash
npm run test -w @arafat/api
npm run test -w @arafat/web
npm run build -w @arafat/api
npm run build -w @arafat/web
```

## Environment variables

See `.env.example` for the full list. Important values:

- `DATABASE_URL` — runtime PostgreSQL connection. Use the Supabase Session Pooler on port 5432.
- `MIGRATION_URL` — migration-only PostgreSQL connection.
- `TEST_DATABASE_URL` — disposable database for integration tests only.
- `JWT_SECRET` — at least 32 characters.
- `ADMIN_EMAIL` and `ADMIN_PASSWORD` — admin login credentials.
- `WEB_ORIGIN` — allowed frontend origin for CORS.
- Cloudinary server variables — never expose these in frontend code.

## Testing

Run all API tests:

```bash
npm run test -w @arafat/api
```

Run web tests:

```bash
npm run test -w @arafat/web
```

The 14 skipped API tests are database integration tests. They require `TEST_DATABASE_URL` to point to a disposable PostgreSQL database.

## Deployment

See `docs/deployment.md` for deployment and rollback guidance. `docs/` is ignored by Git by default for this project. Keep production secrets out of version control.
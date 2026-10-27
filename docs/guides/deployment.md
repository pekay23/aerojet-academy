# Deployment Guide

## Vercel (Recommended)

1. Push code to GitHub
2. Import project in Vercel
3. Set environment variables (see below)
4. Deploy

### Environment Variables for Production

- `DATABASE_URL` — Neon PostgreSQL **pooler** connection string (must be set for Production AND Development environments)
- `DIRECT_URL` — Neon direct connection string (used as fallback in dev)
- `NEXTAUTH_URL` — Production URL
- `NEXTAUTH_SECRET` — Generate with `openssl rand -base64 32`
- `RESEND_API_KEY` — For emails
- `CRON_SECRET` — For cron job authentication (required — all cron endpoints validate this)
- `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` — Payments
- `SUPABASE_DATABASE_URL` / `NEXT_PUBLIC_SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` — Supabase mirror + Realtime
- `UPLOADTHING_SECRET` / `UPLOADTHING_APP_ID` — UploadThing dual credentials

### Database Adapter — IMPORTANT

The project uses `@prisma/adapter-pg` with the standard `pg` PostgreSQL driver. **Do NOT switch to `@prisma/adapter-neon`** — the `ws` WebSocket module required by the Neon serverless adapter does not work in Vercel's Turbopack serverless bundles. See `docs/audits/known-issues.md` for details.

Local exception: `next dev` may dynamically select the Neon adapter for `*.neon.tech` URLs to avoid local TCP connection stalls. Production and Vercel runtime must remain on `@prisma/adapter-pg`.

## Local Development Database

The deployed Vercel app must stay on `@prisma/adapter-pg` with the standard `pg` driver. For `next dev`, `lib/prisma/db-base.ts` keeps that production path untouched but uses a local-only Neon WebSocket adapter when the app is running in development against a `*.neon.tech` URL. This avoids the 60s TCP handshake hangs that can happen on some local networks while still preserving Prisma transaction support.

Local runtime connection priority:

1. `LOCAL_DATABASE_URL` if set, for a local Postgres database or a dedicated dev URL.
2. `DATABASE_URL`, normally the Neon pooler URL.
3. `DIRECT_URL`, only as a fallback.

Optional local overrides:

- `AEROJET_LOCAL_DB_ADAPTER=pg` forces the standard `pg` adapter in `next dev`.
- `AEROJET_LOCAL_DB_ADAPTER=neon` forces the local Neon adapter in `next dev`.
- `DB_CONNECT_TIMEOUT_MS=10000` changes the local TCP adapter's fail-fast timeout.

## Cron Jobs (Vercel)

The repository currently declares 19 schedules in `vercel.json`. Cron requests require the configured `CRON_SECRET`; check the route handlers and deployment configuration before relying on a scheduled task.

| Endpoint                               | Schedule (UTC) |
| -------------------------------------- | -------------- |
| `/api/cron/check-events`               | `0 1 * * *`    |
| `/api/cron/check-pools`                | `0 2 * * *`    |
| `/api/cron/milestone-reminders`        | `0 9 * * *`    |
| `/api/cron/send-reminders`             | `0 10 * * *`   |
| `/api/cron/payment-deadlines`          | `0 3 * * *`    |
| `/api/cron/backup`                     | `0 4 * * *`    |
| `/api/cron/bek-rotation`               | `0 4 * * *`    |
| `/api/cron/cleanup-audit-logs`         | `0 0 1 * *`    |
| `/api/cron/expire-bundles`             | `0 0 * * *`    |
| `/api/cron/cleanup-abandoned-accounts` | `0 5 * * *`    |
| `/api/cron/scheduled-reports`          | `0 8 * * *`    |
| `/api/cron/sync-check`                 | `0 4 * * 1`    |
| `/api/cron/supabase-mirror`            | `30 4 * * *`   |
| `/api/cron/gdpr-retention`             | `0 3 * * 1`    |
| `/api/cron/aptitude-reminders`         | `0 11 * * *`   |
| `/api/cron/interview-reminders`        | `0 12 * * *`   |
| `/api/cron/modular-deadlines`          | `0 13 * * *`   |
| `/api/cron/renewal-reminders`          | `0 6 * * *`    |
| `/api/cron/exam-reconciliation`        | `0 4 * * *`    |

## Database Changes and Mirror

The repository provides `bun run db:push` for schema push and `bun run db:generate` for Prisma client generation. These commands have different effects: schema push changes the target database. Review the target, the schema, and any applicable change process before running it.

The checkout contains SQL files under `prisma/migrations/`, but no versioned Prisma migration directories. Do not assume `prisma migrate deploy` applies those standalone SQL files.

The package defines `db:push:supabase` and `postdb:push` scripts using `scripts/sync-supabase-schema.mjs`. `scripts/sync-data-to-supabase.mjs` is a separate data backfill script. Review their environment requirements and effects before running them. The previously referenced logical-replication guide is not present in this checkout; verify the live mirror configuration separately.

## Files / uploads

`UploadThing` is the primary file store; `supabase-mirror` keeps a copy in
Supabase storage nightly.

## Reverse proxy / middleware

`proxy.ts` at the repo root is **images-only** — it gates `/api/images/*`
(auth + hotlink/header protection) and sets image security headers. It does
**not** enforce portal auth for `/staff`, `/instructor`, `/student`,
`/examiner`, `/applicant`, or their `/api/*` siblings.

Portal auth is enforced in three layers:

1. **Portal layouts** — each portal's `layout.tsx` calls
   `requireStaff`/`requireInstructor`/`requireStudent`/etc. from
   `lib/auth/helpers.ts` as the primary gate.
2. **Route handlers / server actions** — call `requireAdmin()`/`requireAuth()`
   /`requireStaff()`/`requirePermission()` directly; thrown `'Unauthorized'`/
   `'Forbidden'` strings are caught by `withErrorHandler` and converted to
   401/403.
3. **Edge proxy** (`proxy.ts`) — images-only; does not gate portal routes.

## Webhooks

- `POST /api/webhooks/resend` — Resend email events
- `POST /api/webhooks/stripe` — Stripe payment events
- `POST /api/webhooks/uploadthing` — UploadThing events

## Smoke test after deploy

```bash
curl https://your-domain.example/api/health
# 200 OK + a JSON body
```

## Deployment Cleanup (Vercel)

When cleaning up Vercel deployments via the dashboard or API:

- **Always preserve the live production deployment** on the `main` branch (`target: "production"`)
- Only delete preview/stale deployments to free up Hobby plan resources
- If using the Vercel API directly, filter by `readyState: "READY"` and exclude `target: "production"` before deletion

### CI/CD Status

The project has GitHub Actions workflows under `.github/workflows/`:

- `ci.yml` — runs on push/PR to `main` and `dev` (not `develop`)
- `deploy-production.yml` — deploys to Vercel production on push to `main`
- `exam-crons.yml` — runs exam processing cron jobs every 5 minutes via GitHub Actions (Vercel Hobby doesn't support high-frequency crons)
- `release.yml` — tags releases on push to `main`

If GitHub Actions minutes are exhausted (common on free accounts), use manual Vercel deployments
via the Vercel CLI or dashboard instead.

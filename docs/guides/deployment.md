# Cloudflare deployment guide

Aerojet Academy uses Next.js App Router on Cloudflare Workers through OpenNext. Keep Neon PostgreSQL, Supabase and other configured providers; the hosting migration does not migrate or reset the database. Workers Paid is needed for reliable CPU-bound authentication and server rendering. Do not weaken password hashing or security controls to meet the Free CPU limit.

## Hosting and scheduler cutover

Production now runs on the Cloudflare Worker `aerojet-academy` at both `https://aerojet-academy.com` and `https://www.aerojet-academy.com`. The current configuration explicitly declares both custom domains and disables public version-preview URLs. Vercel is not a release dependency; its Git auto-deploys and legacy cron definitions are disabled, and the GitHub exam workflow is retired. Preserve the existing Cloudflare-protected read-only preview independently.

The December 23, 2026 release moved OpenNext's generated server handler into a lazily loaded separate Worker ESM. Hosted startup validation succeeded for the promoted split version (approximately 56 ms), after the previous monolithic entry exceeded startup limits. All five portal roles, real PDF samples, public homepage assets, certificate and authorization gates were verified in isolated fixtures before cutover. The production database and integration bindings are retained, not recreated.

## Build and validate

Use a credential-free checkout with the exact committed lockfile, Bun 1.5.0 and supported Node 24+. Do not copy real `.env*` files into a deployment build directory. `scripts/cloudflare-build.mjs` uses the intended public configuration and replaces generated runtime environment files with an empty stub; server-only secrets belong in Worker bindings. The pinned patches in `patches/` make PDF rendering compatible with workerd and the build helper derives the original Yoga WASM bytes with a pinned SHA-256 check. The split helper independently prebundles the server through the same Wrangler compatibility flags, puts its handler and two WASM modules in `.open-next/lazy-server/`, and rewrites only OpenNext’s generated dynamic server import. Both production and staging use the narrow external module rules. Never remove these rules or inline the large handler into the entrypoint.

```sh
bun --no-env-file install --frozen-lockfile
bun --no-env-file run test --run
bun --no-env-file run cf:build
bun --no-env-file run cf:validate
bun test scheduler/schedule.test.mjs
bunx --no-install wrangler deploy --config scheduler/wrangler.jsonc --dry-run
```

The split build should emit a small Worker entrypoint (about 1.5 MiB for the December 2026 release) and a separately attached server module with Prisma/Yoga WASM. Compare startup with `bunx --no-install wrangler check startup --config wrangler.jsonc`. Dry-run validates the bundle but does not guarantee successful hosted startup or runtime behavior. A new Worker version needs hosted staging verification. Review bundle size and production instance startup errors; a transient startup failure is not a reason to repeatedly redeploy an unsuitable build.

## Staging (required before production)

`cloudflare/staging.jsonc` deploys `aerojet-academy-staging` using an independently authenticated wrapper and separately provisioned fixture database. The build helper generates the relocated staging entrypoint with the same split module base directory as production. Its external delivery integrations and Supabase backup are disabled. Never point staging or test scripts at production credentials or data. Browser smoke tests block requests to other origins and WebSockets. Public configuration is compiled into the application, so staging browser traffic must remain isolated from production services.

```sh
bun --no-env-file run cf:deploy:staging
# Supply STAGING_TOKEN securely in the test process environment only.
ACADEMY_TEST_STAGING=1 bun run cf:test
# The Access edge must additionally authorize the automation; the token alone is not an edge bypass.
```

The smoke suite checks all five portal roles, credentials and sessions, staff PDF sample previews for transcript/certificate/invoice/financial report, unauthorized/nonstaff preview denial, and unknown certificate/medical route behavior. The public certificate API returns a genuine 404; streamed Next.js not-found pages may return 200 while rendering the correct not-found UI and noindex metadata. Validate actual application behavior in a fixture, not by sending emails, charging payments, creating real certificates or invoking live cron endpoints.

For local integration, the isolated test scripts target hardcoded loopback PostgreSQL at `127.0.0.1:55482`. Seed and RLS setup are deliberately restricted to that fixture. Do not use production Prisma migration or reset commands for testing; schema changes require separate review and backup.

## Private browser staging access

The original staging Worker has the split app and signed Access wrapper deployed. Its existing fixture bindings and private automation token are preserved. The separate read-only preview continues to use the staging service binding. Both hostnames are protected by their own exact Cloudflare Access application; public requests and forged assertions are denied. A successful authorized owner email-PIN session is the end-to-end browser confirmation, not an ordinary public HTTP 200.

The staging-only wrapper can additionally accept a signed Cloudflare Access application JWT. Configure the staging Worker bindings `STAGING_ACCESS_TEAM_DOMAIN` (fixed HTTPS Zero Trust team origin), `STAGING_ACCESS_AUD` (the exact application audience tag), and `STAGING_ACCESS_EMAIL` (the explicitly allowed verified owner). The owner address belongs in the staging environment, not committed config. The wrapper confirms RS256 signature against the trusted team JWKS, issuer, audience, required time claims, app-token type, and exact owner email. It fails closed if Access configuration is absent or verification fails. Never use a bypass policy or trust an unverified email header.

Keep the existing private `STAGING_TOKEN` alternate only for authorized automated checks. Once an Access edge application is enabled, automation must also authenticate through its own approved Access policy; the app token does not bypass Cloudflare Access. Staging OTP access does not grant academy portal permissions, use production data or enable external delivery integrations. Test the wrapper with `bun test cloudflare/access-gate.test.mjs`, verify unauthenticated/forged traffic is denied, and separately confirm the authorized browser can load real assets. The production Worker does not import the staging gate.

When the full staging bundle is too slow to redeploy, the separately protected `aerojet-academy-preview` Worker serves a **read-only public-site preview** via the existing staging service binding. Its exact hostname has its own owner-only Access application/AUD. Configure that issuer, audience, and owner as Worker variables and stage token only as a secret; do not copy the token into source. `cloudflare/preview-front.jsonc` preserves those existing bindings. The front never forwards browser cookies or Access assertions, only the private stage token over the service binding; GET/HEAD marketing pages and assets are allowed, portal/API/register/write requests are denied. It is not a full academy login or data preview. Keep preview URLs disabled. Validate with `bun test cloudflare/preview-front.test.mjs` and user OTP login before claiming the live preview is accessible.

## Production release and secrets

Promote the exact reviewed artifact, not a developer's old `.open-next` directory. Set the correct Cloudflare account and verify the target Worker name before deploying. `wrangler.jsonc` uses `keep_vars: true` to retain existing runtime variables and bindings. Required names include `DATABASE_URL`, `NEXTAUTH_SECRET`, `GOOGLE_CLIENT_SECRET`, `RESEND_API_KEY`, `UPLOADTHING_SECRET`, `CRON_SECRET`; public URL, OAuth client ID and UploadThing app ID are configured as vars. Keep `DIRECT_URL` for controlled migrations. Never print or commit secret values.

Check the deployment's existing integrations before cutover:

- Neon: preserve the existing PostgreSQL database and request-scoped real Prisma client and extensions. Never substitute an incomplete SQL emulation or bypass RLS/soft-delete.
- Auth: keep the existing session secret, OAuth callbacks and passkey relying-party/origins consistent with the canonical hostname.
- Supabase: preserve URL, anon and service-role keys, database credentials, and the intended `SUPABASE_BACKUP_ENABLED` value. The mirror checks for literal `true`.
- UploadThing: preserve file storage and webhook settings. Supabase mirror is a separate configured backup path.
- Resend and Stripe: preserve production provider and webhook secrets if enabled. Stripe webhook returns 503 without its secret and signing secret.
- Upstash: preserve the existing Redis URL and token if available. Without them the async heartbeat and report-preview limiter falls back to isolate-local memory. The separate database-backed login lockout is unchanged. Synchronous rate-limit paths already use isolate-local fallback.

Do not enable `.github/workflows/deploy-production.yml` until reviewed code is committed, the Cloudflare CI token is configured, and production is validated. Its `CLOUDFLARE_RELEASES_ENABLED` variable is a deliberate release gate. The Cloudflare-only workflow builds and typechecks the reviewed commit, uploads an inactive Worker version (hosted startup validation), reconfirms main, promotes only the tagged version, and performs read-only smoke checks. It does not invoke legacy hosting or scheduled jobs. Production builds must never terminate database sessions, reset schema or run unreviewed migrations.

```sh
bun --no-env-file x --no-install wrangler versions upload --config wrangler.jsonc
# Verify inactive upload succeeded and confirm the active version is unchanged.
bun --no-env-file x --no-install wrangler versions deploy VERSION_ID@100% --config wrangler.jsonc --yes
bun --no-env-file run cf:smoke https://aerojet-academy.com
```

Move the canonical and www domains only once production is healthy. Preserve existing DNS and mail records, TLS and OAuth/webhook callback destinations. Confirm the public entry page and `/api/health` from the final domain. Keep an authorized rollback version available; a Worker code rollback does not restore database mutations.

## Scheduler and legacy handoff

The separate `scheduler/wrangler.jsonc` Worker has one five-minute UTC trigger and a Durable Object claim store. Both `DAILY_ENABLED` and `EXAMS_ENABLED` are now intentionally `true`, with `keep_vars: true` preserving the deployed flags and securely provisioned matching cron secret. The legacy 19 Vercel schedules and GitHub exam workflow were disabled before normal Cloudflare scheduling was enabled. Preserve the flags, do not create a second scheduler, and never replay a missed job without reconciliation. See `scheduler/README.md` for the 19 daily/weekly/monthly and two exam jobs.

The following is a first-time or disaster-recovery handoff procedure, not an instruction to re-run the completed cutover.

1. Verify production health, DB access, required secrets, and existing last-successful job history without manually firing live jobs.
2. Confirm the scheduler is bound only to the production app and remains disabled. Provision the same securely managed `CRON_SECRET` on the app and scheduler. If the old value cannot be verified, rotate both only during a controlled legacy shutdown with both new flags off.
3. Disable and drain the old Vercel cron definitions before switching the daily group on; disable and drain the GitHub `exam-crons.yml` workflow before switching the exam group on. The Durable Object prevents duplicate claims only within Cloudflare, not across providers.
4. Enable each group separately for its next normal schedule and reconcile the outcome in application/scheduler logs. Do not bulk replay missed jobs. Backups, payments, retention, account cleanup, email reminders and exam state changes have real side effects; investigate each missed or failed slot before replay.
5. Record the actual handoff and rollback version. Preserve the enabled scheduler configuration on later releases. Leave old hosting disconnected after verified cutover; do not use it as an automatic deployment target.

## Reverse proxy and webhooks

`proxy.ts` protects `/api/images/*` and image hotlink/security headers. It does not provide portal authentication. Portal layouts and each route/action enforce the role and permissions. OpenNext Node middleware support is experimental; keep verifying the actual authorization paths.

Webhook handlers:

- `POST /api/webhooks/resend` — email events
- `POST /api/webhooks/stripe` — payment events
- `POST /api/webhooks/uploadthing` — file events

The `/api/pdf/test-template` preview route is staff/admin-only; it generates synthetic samples and is not the user-facing certificate or invoice download route.

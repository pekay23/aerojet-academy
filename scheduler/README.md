# Academy scheduler

One five-minute UTC trigger calls the academy Worker through its APP binding.
DAILY_ENABLED controls 19 daily, weekly and monthly jobs. EXAMS_ENABLED
controls two five-minute POSTs. Both switches are now intentionally "true" in production after the legacy scheduler handoff. The matching CRON_SECRET is stored as Worker secrets only; never copy it into source. The checked-in configuration has keep_vars enabled to preserve runtime settings.

## Verify from repository root

    bun test scheduler/schedule.test.mjs
    bunx wrangler deploy --config scheduler/wrangler.jsonc --dry-run

## First-time / disaster-recovery handoff

The December 23, 2026 production handoff is completed. The following procedure is retained for disaster recovery only. Do not re-enable Vercel/GitHub schedules or execute production jobs manually. Before a new first-time handoff use an explicitly disabled scheduler config; the checked-in config now preserves enabled production flags.

1. Deploy the application first. Confirm the service name, production database,
   cron authentication and hostname. Test authenticated responses in staging
   with an isolated database and disabled external deliveries.
2. Deploy the scheduler with both switches off. Set its CRON_SECRET to match
   the app through the secure interactive prompt.

       bunx wrangler deploy --config scheduler/wrangler.jsonc
       bunx wrangler secret put CRON_SECRET --config scheduler/wrangler.jsonc

3. Confirm trigger delivery in Workers logs while disabled. Configure alerts for
   failed invocations and missing expected runs.
4. Between daily jobs, record last successful executions and disable all 19 old
   Vercel schedules. Verify pending runs have finished. Change DAILY_ENABLED
   to "true" in scheduler/wrangler.jsonc and redeploy the scheduler.
5. Immediately after a successful exam cycle, disable the GitHub workflow
   exam-crons.yml and drain pending runs. Enable EXAMS_ENABLED and redeploy.
   Confirm both POSTs finish on the next tick and check exam backlog.
6. Reconcile execution logs against expected schedules including weekly and
   monthly jobs. Preserve enabled config on subsequent releases. For rollback,
   disable the affected group and confirm it has drained before restarting
   the previous scheduler. Check for missed slots during either transition.

The Durable Object claims each job before dispatch. This rejects repeated or
older slots within this Worker only. It cannot coordinate with other schedulers.
A crash or failure after a claim requires manual reconciliation. Inspect the
application audit trail before replaying any missed work. No automatic replay
is attempted because some endpoints send email or change records.

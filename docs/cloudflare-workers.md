# Cloudflare Workers deployment

This repository uses the OpenNext Cloudflare adapter to run the existing Next.js App Router application on Cloudflare Workers. The adapter supports Next.js 16; the app remains a Node.js-runtime Next.js app and uses the Workers `nodejs_compat` layer.

## Current status

This is deployment scaffolding, not a production deployment. Do not run `pnpm cloudflare:deploy` until the compatibility checklist below passes. The application currently uses `firebase-admin` for session-cookie verification and privileged Firestore access. Its complete runtime compatibility with Workers must be proven in the local Workers preview before selecting Cloudflare for production.

## Local setup

1. Install the OpenNext adapter and Wrangler as development dependencies when preparing the local environment:

   ```bash
   pnpm add -D @opennextjs/cloudflare wrangler
   ```

   The package scripts currently use `pnpm dlx` so the deployment scaffold does not force a lockfile change before local compatibility testing. After installing the dependencies, the scripts will resolve the locally installed tools.

2. Copy the required application environment values into the local Worker environment. Keep service-account credentials and `CRON_SECRET` out of Git:

   ```bash
   cp .env.example .dev.vars
   ```

   Populate `NEXT_PUBLIC_FIREBASE_*`, `FIREBASE_SERVICE_ACCOUNT_JSON`, `OPERATIONS_HOSTNAME`, and a strong random `CRON_SECRET`. Use a non-production Firebase project for testing where possible.

3. Generate Cloudflare binding types and build/preview:

   ```bash
   pnpm cloudflare:types
   pnpm cloudflare:preview
   ```

   Preview runs the built app in the local Workers runtime, not the regular Next.js development server.

## Scheduled notifications

`wrangler.jsonc` configures a daily Cron Trigger at 06:00 UTC (09:00 East Africa Time). `cloudflare-worker.ts` forwards the scheduled invocation directly to the existing Next.js reminder route through the generated OpenNext handler. It supplies the `CRON_SECRET` from the Worker environment; it does not make a public request to the deployed hostname.

Set the secret with Wrangler after authenticating to the intended Cloudflare account:

```bash
pnpm dlx wrangler secret put CRON_SECRET
```

Do not add the secret to `wrangler.jsonc`, `.env.example`, source control, or client-visible variables.

## Required compatibility gate

Before production deployment, test all of the following in `pnpm cloudflare:preview`:

- Firebase Admin initialization from `FIREBASE_SERVICE_ACCOUNT_JSON`.
- Firebase Authentication session-cookie verification, revocation checks, and custom claims.
- Firestore reads, queries, transactions, and writes across admin APIs.
- Login, logout, protected pages, role checks, and all CRUD workflows.
- File upload/download flows and any server-side image or document processing.
- Notification list, unread count, mark-read, event generation, and scheduled reminders.
- CPU usage for representative SSR and API requests against the Workers Free 10 ms per-invocation CPU limit.
- Worker bundle size against the 64 MiB limit and subrequest count against the Free limit.

The current reminder scan is bounded to 500 records per source. Its CPU usage and Firestore query compatibility must be measured; if it exceeds the Free-plan CPU allowance, split the work into bounded jobs or reconsider the hosting plan.

If Firebase Admin or any required Node API is incompatible, stop the migration and evaluate a targeted Firestore REST/Auth implementation. Do not weaken authentication or replace privileged server-side access with client-side credentials as a workaround.

## Deployment

Only after the compatibility gate passes and the account/plan is confirmed:

```bash
pnpm cloudflare:deploy
```

Configure the public Firebase web settings and other required build-time variables in the Cloudflare Worker build environment. Configure `FIREBASE_SERVICE_ACCOUNT_JSON` and `CRON_SECRET` as Worker secrets. Bind the desired custom domain in Cloudflare and set `OPERATIONS_HOSTNAME` to the internal workspace hostname.

## Notes

- The Vercel-specific Cron configuration has been removed. Scheduling now belongs to the Cloudflare Worker.
- The application still uses Firebase Authentication and Firestore; this change does not migrate data.
- OpenNext supports the Next.js 16 line, but this does not guarantee that every third-party Node.js dependency works in Workers.
- The Workers Free plan currently has a 10 ms CPU limit per request/Cron invocation, 100,000 requests per day, 128 MiB memory, and 64 MiB Worker bundle size. Verify current limits before deployment.

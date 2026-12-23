// OpenNext generates this module during `pnpm cloudflare:build`.
// @ts-ignore - generated build output is not present during ordinary typechecking.
import handler from "./.open-next/worker.js";

type WorkerEnv = {
  CRON_SECRET?: string;
};

type ScheduledEventLike = {
  cron: string;
  scheduledTime: number;
};

type ExecutionContextLike = {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
};

export default {
  fetch: handler.fetch,

  async scheduled(
    _event: ScheduledEventLike,
    env: WorkerEnv,
    ctx: ExecutionContextLike,
  ) {
    if (!env.CRON_SECRET) {
      throw new Error("CRON_SECRET is not configured for this Cloudflare Worker.");
    }

    const request = new Request(
      "https://reel-span-internal.invalid/api/admin/notifications/reminders",
      {
        method: "GET",
        headers: {
          authorization: `Bearer ${env.CRON_SECRET}`,
          "cache-control": "no-store",
        },
      },
    );

    // Invoke the same Next.js route through OpenNext; no public HTTP call or
    // separately exposed cron URL is required.
    const response = await handler.fetch(request, env, ctx);

    if (!response.ok) {
      throw new Error(`Scheduled notification run failed with HTTP ${response.status}.`);
    }
  },
};

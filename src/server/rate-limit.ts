import { sql } from "drizzle-orm";
import type { Executor } from "@/lib/db/driver";
import { rowsOf } from "@/lib/db/driver";

/**
 * Fixed-window rate limiter backed by Postgres, so limits hold across serverless instances.
 * Returns true when the call is allowed.
 */
export async function consumeRateLimit(db: Executor, bucket: string, limit: number, windowSeconds: number) {
  const windowStart = new Date(Math.floor(Date.now() / (windowSeconds * 1000)) * windowSeconds * 1000);
  const result = await db.execute(sql`
    insert into rate_limits (bucket, window_start, hits) values (${bucket}, ${windowStart.toISOString()}, 1)
    on conflict (bucket, window_start) do update set hits = rate_limits.hits + 1
    returning hits`);
  const [row] = rowsOf<{ hits: number }>(result);
  if (Math.random() < 0.02) {
    await db.execute(sql`delete from rate_limits where window_start < now() - interval '1 day'`);
  }
  return Number(row?.hits ?? 0) <= limit;
}

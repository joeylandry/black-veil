/**
 * Build step for demo mode (Vercel deployments of the preview copy; see src/lib/demo.ts).
 *
 * Starting PGlite from scratch (initdb) costs ~1.5 s on every cold serverless instance. This builds the demo
 * database once at build time (migrations + base seed + preview seed) and saves it as db/demo-snapshot.tar.gz;
 * at runtime demo mode loads that snapshot instead (~0.5 s). Outside demo mode it does nothing.
 */
import { writeFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { demoMode } from "../src/lib/demo";
import { demoSnapshotPath } from "../src/lib/db/demo-snapshot";
import { runMigrations } from "../src/lib/db/migrate";
import { seedBase, seedLocalPreview } from "../src/lib/db/seed";
import type { AppDb } from "../src/lib/db/driver";

async function main() {
  if (!demoMode()) {
    console.log("[demo-snapshot] Not in demo mode; skipping.");
    return;
  }
  if (process.env.DEMO_DATABASE_URL || process.env.DEMO_POSTGRES_URL) {
    console.log("[demo-snapshot] Demo mode uses DEMO_DATABASE_URL; no snapshot needed.");
    return;
  }
  const client = new PGlite();
  await runMigrations({
    exec: async (text) => void (await client.exec(text)),
    query: async <T,>(text: string, params: unknown[] = []) => (await client.query<T>(text, params)).rows,
  });
  const db = drizzle(client) as unknown as AppDb;
  await seedBase(db);
  await seedLocalPreview(db);
  const dump = await client.dumpDataDir("gzip");
  writeFileSync(demoSnapshotPath(), Buffer.from(await dump.arrayBuffer()));
  await client.close();
  console.log(`[demo-snapshot] Wrote ${demoSnapshotPath()} (${dump.size} bytes).`);
}

main().catch((error) => {
  console.error("[demo-snapshot] failed", error);
  process.exit(1);
});

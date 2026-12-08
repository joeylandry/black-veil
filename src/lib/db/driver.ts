import path from "node:path";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { runMigrations, type MigrationDriver } from "./migrate";
import { demoMode } from "../demo";
import { demoSnapshotPath } from "./demo-snapshot";

export type AppDb = PgDatabase<PgQueryResultHKT>;
export type Executor = AppDb | Parameters<Parameters<AppDb["transaction"]>[0]>[0];

export type Driver = { db: AppDb; migrator: MigrationDriver; kind: "postgres" | "pglite"; close(): Promise<void> };

export function localDataDir() {
  return process.env.LOCAL_DB_DIR || path.join(process.cwd(), ".data", "pglite");
}

/**
 * Builds a database driver. `memory: true` gives a throwaway in-memory PGlite (tests). Otherwise
 * DATABASE_URL selects Postgres, and its absence selects the on-disk local PGlite database.
 */
export async function createDriver(opts: { memory?: boolean; autoInit?: boolean } = {}): Promise<Driver> {
  // Demo mode (Vercel previews) never touches DATABASE_URL. It uses DEMO_DATABASE_URL when that is set (one
  // shared database, so what a tester saves is there on every server instance), else a throwaway in-memory one.
  const demo = demoMode();
  const demoUrl = demo && !opts.memory ? process.env.DEMO_DATABASE_URL || process.env.DEMO_POSTGRES_URL : undefined;
  if (demoUrl) return demoPostgres(demoUrl, Boolean(opts.autoInit));
  const memory = opts.memory || demo;
  const url = process.env.DATABASE_URL;
  if (url && !memory) {
    const { default: postgres } = await import("postgres");
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const client = postgres(url, { prepare: false, max: Number(process.env.DATABASE_POOL_MAX || 5) });
    return {
      kind: "postgres",
      db: drizzle(client) as unknown as AppDb,
      migrator: {
        exec: async (text) => void (await client.unsafe(text)),
        query: async <T,>(text: string, params: unknown[] = []) =>
          (await client.unsafe(text, params as never[])) as unknown as T[],
      },
      close: () => client.end(),
    };
  }

  if (!memory && process.env.NODE_ENV === "production" && process.env.ALLOW_LOCAL_DB !== "1") {
    throw new Error("DATABASE_URL is not set. Production requires a Postgres database (see README).");
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  let client: InstanceType<typeof PGlite>;
  if (memory && demo && existsSync(demoSnapshotPath())) {
    // Demo mode: start from the database prebuilt at build time instead of running initdb (much faster cold start).
    client = new PGlite({ loadDataDir: new Blob([readFileSync(demoSnapshotPath())]) });
  } else if (memory) {
    client = new PGlite();
  } else {
    const dir = localDataDir();
    mkdirSync(dir, { recursive: true });
    client = new PGlite(dir);
  }
  const migrator: MigrationDriver = {
    exec: async (text) => void (await client.exec(text)),
    query: async <T,>(text: string, params: unknown[] = []) => (await client.query<T>(text, params)).rows,
  };
  const db = drizzle(client) as unknown as AppDb;
  const driver: Driver = { kind: "pglite", db, migrator, close: () => client.close() };

  if (opts.autoInit) {
    await runMigrations(migrator);
    const { seedBase, seedLocalPreview, isSeeded } = await import("./seed");
    if (!(await isSeeded(db))) {
      await seedBase(db);
      await seedLocalPreview(db, { log: true });
    }
  }
  return driver;
}

/**
 * Demo mode with a shared Postgres database (DEMO_DATABASE_URL). On first use it applies migrations and loads
 * the demo data if the database is empty, holding an advisory lock so instances starting together do not race.
 */
async function demoPostgres(url: string, autoInit: boolean): Promise<Driver> {
  const { default: postgres } = await import("postgres");
  const { drizzle } = await import("drizzle-orm/postgres-js");
  const client = postgres(url, { prepare: false, max: Number(process.env.DATABASE_POOL_MAX || 5) });
  const migrator: MigrationDriver = {
    exec: async (text) => void (await client.unsafe(text)),
    query: async <T,>(text: string, params: unknown[] = []) => (await client.unsafe(text, params as never[])) as unknown as T[],
  };
  const db = drizzle(client) as unknown as AppDb;
  if (autoInit) {
    // Migrations (which open their own transactions) and the lock use one reserved connection; seeding uses the pool.
    const conn = await client.reserve();
    try {
      await conn`select pg_advisory_lock(726019)`;
      await runMigrations({
        exec: async (text) => void (await conn.unsafe(text)),
        query: async <T,>(text: string, params: unknown[] = []) => (await conn.unsafe(text, params as never[])) as unknown as T[],
      });
      const { seedBase, seedLocalPreview, isSeeded } = await import("./seed");
      if (!(await isSeeded(db))) {
        await seedBase(db);
        await seedLocalPreview(db);
      }
    } finally {
      await conn`select pg_advisory_unlock(726019)`.catch(() => undefined);
      conn.release();
    }
  }
  return { kind: "postgres", db, migrator, close: () => client.end() };
}

/** Normalises raw `db.execute()` results: postgres-js returns an array, PGlite returns `{ rows }`. */
export function rowsOf<T>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[];
  return ((result as { rows?: T[] }).rows ?? []) as T[];
}

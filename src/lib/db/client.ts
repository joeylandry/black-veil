import "server-only";
import { createDriver, type AppDb } from "./driver";

export type { AppDb, Executor } from "./driver";

type Holder = { promise?: Promise<AppDb>; override?: AppDb };
const holder: Holder = ((globalThis as { __blackVeilDb?: Holder }).__blackVeilDb ??= {});

/**
 * The application's database. With DATABASE_URL set (production: Supabase Postgres) it connects there;
 * migrations are run separately with `npm run db:migrate`. Without it — local preview only — it opens an
 * embedded PGlite database under .data/, applies migrations, and seeds it on first use.
 */
export function getDb(): Promise<AppDb> {
  if (holder.override) return Promise.resolve(holder.override);
  holder.promise ??= createDriver({ autoInit: true }).then((d) => d.db);
  return holder.promise;
}

/** Tests inject an in-memory database here. */
export function setDbForTests(db: AppDb | undefined) {
  holder.override = db;
}

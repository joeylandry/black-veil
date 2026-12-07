import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

/** Minimal driver surface the migration runner needs; satisfied by both PGlite and postgres-js. */
export type MigrationDriver = {
  /** Run a multi-statement SQL script. */
  exec(sqlText: string): Promise<void>;
  /** Run a single parameterised query and return its rows. */
  query<T = Record<string, unknown>>(sqlText: string, params?: unknown[]): Promise<T[]>;
};

export function migrationsDir() {
  return path.join(process.cwd(), "db", "migrations");
}

/**
 * Applies every db/migrations/*.sql file that has not been applied yet, in filename order, each in its
 * own transaction, recording it in schema_migrations. Safe to run repeatedly.
 */
export async function runMigrations(driver: MigrationDriver, dir = migrationsDir()) {
  await driver.exec(
    `create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now());
     alter table schema_migrations enable row level security;`,
  );
  const applied = new Set((await driver.query<{ name: string }>("select name from schema_migrations")).map((r) => r.name));
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  const ran: string[] = [];
  for (const file of files) {
    if (applied.has(file)) continue;
    const body = readFileSync(path.join(dir, file), "utf8");
    const escaped = file.replace(/'/g, "''");
    await driver.exec(`begin;\n${body}\n;insert into schema_migrations(name) values ('${escaped}');\ncommit;`);
    ran.push(file);
  }
  return ran;
}

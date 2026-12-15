import "server-only";
import { SANDBOXES } from "@/simulations/data/sandboxes";

/**
 * Real PostgreSQL for the SQL workbench. Participant queries run against a separate in-memory PGlite database
 * that contains only the fictional simulation datasets — never the application database.
 *
 * Guards (PGlite has no working statement_timeout, so cost is bounded up front):
 *   • one SELECT/WITH statement only; no data modification, no session commands;
 *   • a deny-list of functions that can loop, sleep, allocate or read the server (generate_series, pg_*, …);
 *   • every query runs as the unprivileged role `bv_sandbox` (SELECT on the sandbox schemas only) inside a
 *     READ ONLY transaction that is always rolled back;
 *   • the planner's estimated cost (EXPLAIN) must be under a ceiling that legitimate queries on these small
 *     tables never approach, which rejects runaway cross joins before they execute;
 *   • results are capped at MAX_ROWS rows.
 */

type PG = { exec(sql: string): Promise<unknown>; query<T>(sql: string, params?: unknown[], opts?: { rowMode?: "array" | "object" }): Promise<{ rows: T[]; fields: { name: string; dataTypeID: number }[] }> };

const MAX_ROWS = 500;
const MAX_COST = 250_000;
const holder = (globalThis as { __bvSandbox?: { db?: Promise<PG>; queue: Promise<unknown> } }).__bvSandbox ??= { queue: Promise.resolve() };

async function open(): Promise<PG> {
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite() as unknown as PG;
  await db.exec("create role bv_sandbox nologin;");
  for (const box of Object.values(SANDBOXES)) {
    await db.exec(`create schema ${box.id}; set search_path = ${box.id};\n${box.sql()}\nanalyze;`);
    await db.exec(`grant usage on schema ${box.id} to bv_sandbox; grant select on all tables in schema ${box.id} to bv_sandbox; reset search_path;`);
  }
  return db;
}

function sandboxDb() {
  holder.db ??= open().catch((e) => {
    holder.db = undefined;
    throw e;
  });
  return holder.db;
}

/** Serialises access: PGlite is single-connection and transactions must not interleave. */
function exclusive<T>(fn: () => Promise<T>): Promise<T> {
  const run = holder.queue.then(fn, fn);
  holder.queue = run.catch(() => undefined);
  return run;
}

export type SqlResult = { ok: true; columns: string[]; rows: (string | number | null)[][]; truncated: boolean; ms: number } | { ok: false; error: string };

const DENY = /\b(generate_series|pg_[a-z_]+|lo_[a-z_]+|repeat|lpad|rpad|set_config|current_setting|dblink|copy|recursive|txid_[a-z_]+|nextval|setval|clock_timestamp|statement_timestamp)\b/i;
const FORBIDDEN_START = /^(insert|update|delete|merge|create|alter|drop|truncate|grant|revoke|set|reset|begin|commit|rollback|start|savepoint|release|lock|vacuum|analyze|copy|call|do|listen|notify|prepare|execute|discard|load|refresh|cluster|reindex|comment|security|import)\b/i;

/** Strips comments and a trailing semicolon; rejects anything that is not a single read query. */
export function checkQuery(raw: string): { ok: true; sql: string } | { ok: false; error: string } {
  if (raw.length > 8000) return { ok: false, error: "The query is too long (8,000 characters maximum)." };
  const sql = raw.replace(/--[^\n]*/g, " ").replace(/\/\*[\s\S]*?\*\//g, " ").trim().replace(/;\s*$/, "").trim();
  if (!sql) return { ok: false, error: "Enter a query." };
  if (sql.includes(";")) return { ok: false, error: "Run one statement at a time (remove the extra semicolon)." };
  if (FORBIDDEN_START.test(sql) || !/^(select|with|values|table)\b/i.test(sql)) return { ok: false, error: "This workbench is read-only: only SELECT queries (optionally starting with WITH) can run." };
  const denied = DENY.exec(sql.replace(/'(?:[^']|'')*'/g, "''"));
  if (denied) return { ok: false, error: `“${denied[1]}” is not available in the investigation workbench.` };
  return { ok: true, sql };
}

function cell(v: unknown): string | number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "number") return v;
  if (typeof v === "bigint") return Number(v);
  if (v instanceof Date) return v.toISOString().replace("T", " ").replace(/\.000Z$/, "").replace(/Z$/, "");
  if (typeof v === "boolean") return v ? "true" : "false";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

/** Runs one read-only query against a sandbox schema. */
export async function runSandboxQuery(sandbox: string, raw: string): Promise<SqlResult> {
  if (!SANDBOXES[sandbox]) return { ok: false, error: "Unknown database." };
  const checked = checkQuery(raw);
  if (!checked.ok) return checked;
  const db = await sandboxDb();
  return exclusive(async () => {
    const started = Date.now();
    try {
      await db.exec(`begin read only; set local role bv_sandbox; set local search_path = ${sandbox};`);
      const plan = await db.query<{ "QUERY PLAN": { Plan: { "Total Cost": number } }[] }>(`explain (format json) ${checked.sql}`);
      const cost = plan.rows[0]?.["QUERY PLAN"]?.[0]?.Plan?.["Total Cost"] ?? 0;
      if (cost > MAX_COST) return { ok: false as const, error: "This query would scan far more rows than these tables contain — check for a missing join condition." };
      // rowMode "array" keeps duplicate column names (e.g. two tables' "status") apart.
      const res = await db.query<unknown[]>(checked.sql, [], { rowMode: "array" });
      const columns = res.fields.map((f) => f.name);
      const rows = res.rows.slice(0, MAX_ROWS).map((r) => r.map(cell));
      return { ok: true as const, columns, rows, truncated: res.rows.length > MAX_ROWS, ms: Date.now() - started };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      return { ok: false as const, error: `ERROR: ${msg}` };
    } finally {
      await db.exec("rollback").catch(() => undefined);
    }
  });
}

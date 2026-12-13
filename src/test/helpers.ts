import { createDriver } from "@/lib/db/driver";
import { runMigrations } from "@/lib/db/migrate";
import { profiles, regionalAccessCodes, userRoles } from "@/lib/db/schema";
import { seedBase } from "@/lib/db/seed";
import { codeHint, hashAccessCode } from "@/lib/auth/crypto";

process.env.SESSION_SECRET ??= "test-secret-test-secret-test-secret-0000";

/** A fresh in-memory database with the real migrations (including RLS) and base seed. */
export async function testDb() {
  const driver = await createDriver({ memory: true });
  await runMigrations(driver.migrator);
  await seedBase(driver.db);
  return driver;
}

let n = 0;
export async function participant(db: Awaited<ReturnType<typeof testDb>>["db"], regionId: string, name = `Test Person ${++n}`, track: "swe" | "sa" | null = null) {
  const [p] = await db
    .insert(profiles)
    .values({ email: `${name.toLowerCase().replace(/\W+/g, ".")}.${n}@example.com`, fullName: name, regionId, track, status: "active" })
    .returning();
  return p;
}

export async function gameMaster(db: Awaited<ReturnType<typeof testDb>>["db"]) {
  const [p] = await db.insert(profiles).values({ email: `gm${++n}@example.com`, fullName: "Game Master", status: "active" }).returning();
  await db.insert(userRoles).values({ profileId: p.id, role: "game_master" });
  return p;
}

export async function addCode(db: Awaited<ReturnType<typeof testDb>>["db"], regionId: string, code: string) {
  await db.insert(regionalAccessCodes).values({ regionId, codeHash: hashAccessCode(code), codeHint: codeHint(code) });
}

/** Asserts that a database call fails with a Postgres error matching `pattern` (drizzle wraps it in `cause`). */
export async function rejectsWith(promise: Promise<unknown>, pattern: RegExp) {
  try {
    await promise;
  } catch (e) {
    const text = `${(e as Error).message} ${((e as { cause?: Error }).cause?.message ?? "")}`;
    if (!pattern.test(text)) throw new Error(`Expected ${pattern}, got: ${text}`);
    return;
  }
  throw new Error(`Expected the call to fail with ${pattern}`);
}

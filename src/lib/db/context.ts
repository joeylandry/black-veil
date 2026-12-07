import { sql } from "drizzle-orm";
import type { AppDb, Executor } from "./driver";

/**
 * Runs `fn` in a transaction as the bv_participant database role with app.user_id set to the participant.
 * Row level security in db/migrations/0002_security.sql decides what that transaction can see and change.
 */
export async function withParticipant<T>(db: AppDb, userId: string, fn: (tx: Executor) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.user_id', ${userId}, true)`);
    await tx.execute(sql.raw("set local role bv_participant"));
    return fn(tx);
  });
}

/** Same as withParticipant, as the bv_game_master role. That role has no grant on private workspace tables. */
export async function withGameMaster<T>(db: AppDb, userId: string, fn: (tx: Executor) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.user_id', ${userId}, true)`);
    await tx.execute(sql.raw("set local role bv_game_master"));
    return fn(tx);
  });
}

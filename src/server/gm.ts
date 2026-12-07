import "server-only";
import { requireGameMaster } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db/client";
import { withGameMaster } from "@/lib/db/context";
import type { Executor } from "@/lib/db/driver";
import type { SessionUser } from "./auth";

/** Runs `fn` as the signed-in Game Master, under the bv_game_master database role. */
export async function asGameMaster<T>(fn: (tx: Executor, gm: SessionUser) => Promise<T>): Promise<T> {
  const gm = await requireGameMaster();
  return withGameMaster(await getDb(), gm.id, (tx) => fn(tx, gm));
}

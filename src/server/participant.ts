import type { SessionUser } from "./auth";
import { getDb } from "@/lib/db/client";
import { withParticipant } from "@/lib/db/context";
import type { Executor } from "@/lib/db/driver";

/** Runs a read as the signed-in participant under row level security. */
export async function asParticipant<T>(user: SessionUser, fn: (tx: Executor) => Promise<T>) {
  return withParticipant(await getDb(), user.id, fn);
}

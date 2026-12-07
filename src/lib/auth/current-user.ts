import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db/client";
import { loadSessionUser, type SessionUser } from "@/server/auth";
import { readSession } from "./session";

/** The signed-in, active user for this request, or null. Re-validated against the database every request. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const session = await readSession();
  if (!session) return null;
  return loadSessionUser(await getDb(), session.profileId, session.epoch);
});

export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/access");
  return user;
}

/** Participants with an assigned office. Game Masters without an office are sent to the admin console. */
export async function requireParticipant(): Promise<SessionUser & { regionId: string }> {
  const user = await requireUser();
  if (!user.regionId) redirect("/admin");
  return user as SessionUser & { regionId: string };
}

export async function requireGameMaster(): Promise<SessionUser> {
  const user = await requireUser();
  if (!user.isGameMaster) redirect("/");
  return user;
}

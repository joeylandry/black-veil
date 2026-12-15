import type { ReactNode } from "react";
import { IconLaurel } from "@/components/icons";
import { AppShell, PARTICIPANT_NAV } from "@/components/shell/app-shell";
import { requireUser } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db/client";
import { finaleStatus, isFinaleVisible } from "@/server/finale";
import { evaluateReleasesThrottled } from "@/server/releases";

export default async function ParticipantLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const db = await getDb();
  await evaluateReleasesThrottled(db);
  // The Final Investigation appears in navigation only once the Game Masters open it.
  const nav = isFinaleVisible(await finaleStatus(db)) ? [...PARTICIPANT_NAV, { href: "/final-investigation", label: "Final Investigation", icon: <IconLaurel size={22} /> }] : PARTICIPANT_NAV;
  return <AppShell user={user} nav={nav}>{children}</AppShell>;
}

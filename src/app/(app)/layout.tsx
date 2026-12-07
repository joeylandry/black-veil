import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { requireUser } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db/client";
import { evaluateReleasesThrottled } from "@/server/releases";

export default async function ParticipantLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  await evaluateReleasesThrottled(await getDb());
  return <AppShell user={user}>{children}</AppShell>;
}

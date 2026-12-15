import type { Metadata } from "next";
import type { ReactNode } from "react";
import {
  IconCheckCircle,
  IconDoc,
  IconFlag,
  IconHome,
  IconKey,
  IconLayers,
  IconList,
  IconSettings,
  IconTerminal,
  IconTrophy,
  IconUser,
} from "@/components/icons";
import { AppShell } from "@/components/shell/app-shell";
import type { NavItem } from "@/components/shell/nav-links";
import { requireGameMaster } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db/client";
import { evaluateReleasesThrottled } from "@/server/releases";

export const metadata: Metadata = { title: { default: "Game Master", template: "%s · Game Master · The Black Veil" } };

const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Overview", icon: <IconHome size={22} />, exact: true },
  { href: "/admin/participants", label: "Participants", icon: <IconUser size={22} /> },
  { href: "/admin/codes", label: "Access Codes", icon: <IconKey size={22} /> },
  { href: "/admin/program", label: "Restoration Stages", icon: <IconTerminal size={22} /> },
  { href: "/admin/simulations", label: "Simulations", icon: <IconCheckCircle size={22} /> },
  { href: "/admin/evidence", label: "Evidence", icon: <IconLayers size={22} /> },
  { href: "/admin/releases", label: "Regional Releases", icon: <IconFlag size={22} /> },
  { href: "/admin/scoring", label: "Scoring", icon: <IconTrophy size={22} /> },
  { href: "/admin/settings", label: "Settings", icon: <IconSettings size={22} /> },
  { href: "/admin/audit", label: "Audit Log", icon: <IconList size={22} /> },
  { href: "/admin/finale", label: "Finale", icon: <IconDoc size={22} /> },
];

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireGameMaster();
  await evaluateReleasesThrottled(await getDb());
  return (
    <AppShell user={user} nav={ADMIN_NAV} navLabel="Game Master" inAdmin>
      {children}
    </AppShell>
  );
}

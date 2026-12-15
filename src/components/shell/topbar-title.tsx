"use client";

import { usePathname } from "next/navigation";
import type { NavItem } from "./nav-links";

/** Pages reached from somewhere other than the sidebar, named the same way. */
const EXTRA_TITLES: { href: string; label: string }[] = [
  { href: "/profile", label: "Profile" },
  { href: "/final-investigation", label: "Final Investigation" },
];

/**
 * The top bar's title: the name of the page you are on ("My Timeline", "Evidence Archive", …), taken from the
 * sidebar entry the page belongs to, so a document opened from the archive still reads "Evidence Archive".
 */
export function TopbarTitle({ items, fallback }: { items: Pick<NavItem, "href" | "label" | "exact">[]; fallback: string }) {
  const pathname = usePathname();
  const match = [...items, ...EXTRA_TITLES]
    .filter((i) => pathname === i.href || (!("exact" in i && i.exact) && pathname.startsWith(`${i.href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0];
  return <p className="topbar-title">{match?.label ?? fallback}</p>;
}

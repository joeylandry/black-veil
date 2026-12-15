"use client";

import Link from "next/link";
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
 * With `brandOnHome`, the participant Home page shows "Fidelity LEAP Investigative Initiative" instead.
 */
export function TopbarTitle({ items, fallback, brandOnHome = false }: { items: Pick<NavItem, "href" | "label" | "exact">[]; fallback: string; brandOnHome?: boolean }) {
  const pathname = usePathname();
  // Home keeps the programme's name, as the top bar always read there.
  if (brandOnHome && pathname === "/") {
    return (
      <p className="topbar-title">
        <Link href="/" className="topbar-home">
          <b>Fidelity LEAP</b><span className="topbar-long"> Investigative Initiative</span>
        </Link>
      </p>
    );
  }
  const match = [...items, ...EXTRA_TITLES]
    .filter((i) => pathname === i.href || (!("exact" in i && i.exact) && pathname.startsWith(`${i.href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0];
  return <p className="topbar-title">{match?.label ?? fallback}</p>;
}

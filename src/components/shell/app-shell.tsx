import Link from "next/link";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { IconFlag, IconFolder, IconHome, IconLayers, IconPin, IconTerminal, IconTrophy } from "@/components/icons";
import type { SessionUser } from "@/server/auth";
import { AccountMenu } from "./account-menu";
import { MobileNavToggle } from "./mobile-toggle";
import { NavLinks, type NavItem } from "./nav-links";
import { NAV_COOKIE } from "./nav-cookie";
import { SidebarToggle } from "./sidebar-toggle";

export const PARTICIPANT_NAV: NavItem[] = [
  { href: "/", label: "Home", icon: <IconHome size={22} />, exact: true },
  { href: "/restoration-bench", label: "Restoration Bench", icon: <IconTerminal size={22} /> },
  { href: "/evidence", label: "Evidence Archive", icon: <IconLayers size={22} /> },
  { href: "/investigation", label: "My Investigation", icon: <IconFolder size={22} /> },
  { href: "/timeline", label: "My Timeline", icon: <IconFlag size={22} /> },
  { href: "/leaderboards", label: "Leaderboards", icon: <IconTrophy size={22} /> },
];

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link className="brand" href={href} aria-label="The Black Veil — home">
      <span className="brand-mark" aria-hidden>BV</span>
      <p className="brand-title">
        <small>THE</small>
        <span>BLACK VEIL</span>
      </p>
      <div className="brand-rule" />
      <p className="brand-sub">
        FIDELITY LEAP
        <br />
        INVESTIGATIVE INITIATIVE
      </p>
      <div className="brand-rule" />
    </Link>
  );
}

/**
 * The authenticated frame: left sidebar (collapsible to an icon rail on desktop), and a top header with the initiative name on the left and the
 * participant's assigned office — fixed text, not a control — immediately beside the account avatar.
 */
export async function AppShell({
  user,
  nav = PARTICIPANT_NAV,
  navLabel = "Main",
  inAdmin,
  children,
}: {
  user: SessionUser;
  nav?: NavItem[];
  navLabel?: string;
  inAdmin?: boolean;
  children: ReactNode;
}) {
  const collapsed = (await cookies()).get(NAV_COOKIE)?.value === "collapsed";
  return (
    <div className={`shell ${collapsed ? "nav-collapsed" : ""}`}>
      <aside className="sidebar">
        <Brand href={inAdmin ? "/admin" : "/"} />
        <NavLinks items={nav} label={navLabel} />
        <SidebarToggle initialCollapsed={collapsed} />
      </aside>
      <div className="main">
        <header className="topbar">
          <div style={{ display: "flex", alignItems: "center", gap: ".75rem", minWidth: 0 }}>
            <MobileNavToggle />
            <p className="topbar-title">
              <Link href={inAdmin ? "/admin" : "/"} className="topbar-home">
                <b>Fidelity LEAP</b><span className="topbar-long"> Investigative Initiative{inAdmin ? " · Game Master" : ""}</span>
              </Link>
            </p>
          </div>
          <div className="topbar-right">
            <span className="location" aria-label="Your office">
              <IconPin size={19} />
              <span>{user.regionLabel ?? "Game Master"}</span>
            </span>
            <AccountMenu name={user.fullName} email={user.email} isGameMaster={user.isGameMaster} inAdmin={inAdmin} />
          </div>
        </header>
        <main id="main-content">{children}</main>
      </div>
    </div>
  );
}

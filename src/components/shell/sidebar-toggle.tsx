"use client";

import { useState } from "react";
import { IconChevronLeft, IconChevronRight } from "@/components/icons";
import { NAV_COOKIE } from "./nav-cookie";

/**
 * Desktop only: collapses the sidebar to an icon rail so pages get more room. The choice is kept in a
 * cookie, so the server renders the same width on the next page load (no flash).
 */
export function SidebarToggle({ initialCollapsed }: { initialCollapsed: boolean }) {
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    document.querySelector(".shell")?.classList.toggle("nav-collapsed", next);
    document.cookie = `${NAV_COOKIE}=${next ? "collapsed" : "open"}; path=/; max-age=31536000; samesite=lax`;
  };
  return (
    <button
      type="button"
      className="sidebar-toggle"
      aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      aria-expanded={!collapsed}
      onClick={toggle}
    >
      {collapsed ? <IconChevronRight size={20} /> : <IconChevronLeft size={20} />}
      <span>Collapse</span>
    </button>
  );
}

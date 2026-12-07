"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { IconMenu } from "@/components/icons";

/** Small screens only: toggles the off-canvas sidebar by flipping a class on the shell. */
export function MobileNavToggle() {
  const pathname = usePathname();
  useEffect(() => {
    document.querySelector(".shell")?.classList.remove("nav-open");
  }, [pathname]);
  return (
    <button
      type="button"
      className="icon-btn mobile-nav-toggle"
      aria-label="Open navigation"
      onClick={() => document.querySelector(".shell")?.classList.toggle("nav-open")}
    >
      <IconMenu />
    </button>
  );
}

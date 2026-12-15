"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { IconLogout, IconSettings, IconShield, IconTerminal, IconUser } from "@/components/icons";
import { signOutAction } from "@/app/actions/session";

export function AccountMenu({ name, email, isGameMaster, inAdmin }: { name: string; email: string; isGameMaster: boolean; inAdmin?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button
        type="button"
        className="avatar-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu for ${name}`}
        onClick={() => setOpen((v) => !v)}
      >
        {initials || "?"}
      </button>
      {open && (
        <div className="menu" role="menu">
          <div className="menu-head">
            <strong>{name}</strong>
            <span>{email}</span>
          </div>
          <Link className="menu-item" role="menuitem" href="/profile" onClick={() => setOpen(false)}>
            <IconUser size={18} /> Profile
          </Link>
          {isGameMaster && !inAdmin && (
            <Link className="menu-item" role="menuitem" href="/admin" onClick={() => setOpen(false)}>
              <IconShield size={18} /> Game Master console
            </Link>
          )}
          {inAdmin && (
            <Link className="menu-item" role="menuitem" href="/" onClick={() => setOpen(false)}>
              <IconSettings size={18} /> Participant view
            </Link>
          )}
          <Link className="menu-item" role="menuitem" href="/boot" onClick={() => setOpen(false)}>
            <IconTerminal size={18} /> Replay intro
          </Link>
          <form action={signOutAction}>
            <button className="menu-item is-danger" role="menuitem" type="submit">
              <IconLogout size={18} /> Sign out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

import type { Metadata } from "next";
import localFont from "next/font/local";
import { asc } from "drizzle-orm";
import { requireUser } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db/client";
import { regions } from "@/lib/db/schema";
import { BootSequence } from "./boot-sequence";
import "./boot.css";

/* VT323: a VT320-style terminal face, used only on this screen. */
const terminal = localFont({ src: "../fonts/vt323-latin-400-normal.woff2", variable: "--font-terminal", display: "block" });

export const metadata: Metadata = { title: "Terminal 04" };

/**
 * The terminal intro shown after every sign-in (the sign-in actions redirect here). It ends in the participant
 * app, or in the Game Master console for a Game Master without an office.
 */
export default async function BootPage() {
  const user = await requireUser();
  const offices = (await (await getDb()).select({ label: regions.label }).from(regions).orderBy(asc(regions.sortOrder))).map(
    (r) => r.label,
  );
  const login = user.email.split("@")[0].toUpperCase().slice(0, 24);

  return (
    <main id="main-content" className={terminal.variable}>
      <BootSequence
        next={user.regionId ? "/" : "/admin"}
        context={{
          firstName: user.fullName.trim().split(/\s+/)[0] || "Investigator",
          fullName: user.fullName,
          login,
          office: user.regionLabel,
          offices,
          isGameMaster: user.isGameMaster,
        }}
      />
    </main>
  );
}

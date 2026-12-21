/**
 * The terminal "boot" intro played after every sign-in (src/app/boot). All participant-facing copy for the intro
 * lives here so it can be edited without touching the animation.
 *
 * Story notes: this is framing for the modern-day discovery only. It mentions nothing beyond what Batch 01 already
 * shows participants (the Black Veil, 118 Northern Avenue, the night of October 31, 1926, something happening at
 * midnight). Keep Game-Master-only facts out of it.
 *
 * The real-world address is Fidelity's new Seaport headquarters at Commonwealth Pier, 200 Seaport Boulevard,
 * Boston (opened September 2026).
 */

export type BootTone = "dim" | "bright" | "warn" | "alert" | "ok";

export type BootStep =
  /** A line typed character by character. speed is ms per character; 0 prints the line at once. */
  | { t: "line"; text: string; speed?: number; tone?: BootTone; after?: number }
  /** Appends text to the current line (for "....... OK" results that land after a delay). */
  | { t: "append"; text: string; speed?: number; tone?: BootTone; after?: number }
  | { t: "pause"; ms: number }
  | { t: "clear" }
  /** BIOS memory count-up. */
  | { t: "memory"; kb: number }
  /** A progress bar. failAt (0–100) stops it there and prints failText. */
  | { t: "progress"; label: string; ms: number; failAt?: number; failText?: string }
  /** A burst of screen corruption. */
  | { t: "glitch"; ms: number }
  | { t: "beep"; freq?: number; ms?: number };

export type BootContext = {
  firstName: string;
  fullName: string;
  login: string;
  office: string | null;
  offices: string[];
  isGameMaster: boolean;
  /** Today's date as the terminal prints it, e.g. 15-DEC-2026. */
  today: string;
};

/** Narrative typing speed, in ms per character. */
const TALK = 17;
const SLOW = 40;

export function bootScript(c: BootContext): BootStep[] {
  const name = c.firstName.toUpperCase();
  const offices = c.offices.map((o) => o.split(",")[0].trim().toUpperCase());

  return [
    // ── Power-on self test ───────────────────────────────────────────────
    { t: "pause", ms: 650 },
    { t: "beep", freq: 880, ms: 140 },
    { t: "line", text: "VEILTEK ARCHIVAL SYSTEMS  ·  RECOVERY BIOS v1.31.026", speed: 0, tone: "bright" },
    { t: "line", text: "COPYRIGHT (C) 1926, 1987  ·  ALL RIGHTS FORFEIT", speed: 0, tone: "dim", after: 400 },
    { t: "line", text: "", speed: 0 },
    { t: "line", text: "CPU  80386 @ 16 MHZ ............... ", speed: 0, after: 250 },
    { t: "append", text: "OK", speed: 0, tone: "ok" },
    { t: "memory", kb: 640 },
    { t: "line", text: "EXTENDED MEMORY 3072K ............ ", speed: 0, after: 300 },
    { t: "append", text: "OK", speed: 0, tone: "ok", after: 400 },
    { t: "line", text: "", speed: 0 },
    { t: "line", text: "DETECTING STORAGE", speed: 0 },
    { t: "append", text: " . . . . ", speed: 90, after: 200 },
    { t: "line", text: "  DRIVE A:  NOT PRESENT", speed: 0, tone: "dim", after: 350 },
    { t: "line", text: "  DRIVE B:  MAGNETIC TAPE ........ ", speed: 0, after: 400 },
    { t: "append", text: "WATER DAMAGE", speed: 0, tone: "warn", after: 350 },
    { t: "line", text: "  DRIVE C:  LEDGER ARRAY (1926) .. ", speed: 0, after: 350 },
    { t: "append", text: "RECOVERED", speed: 0, tone: "ok", after: 350 },
    { t: "line", text: "  DRIVE D:  ▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒ .. ", speed: 0, after: 500 },
    { t: "append", text: "DO NOT MOUNT", speed: 0, tone: "alert", after: 350 },
    { t: "line", text: "", speed: 0 },
    { t: "beep", freq: 220, ms: 260 },
    { t: "line", text: "WARNING: CMOS CLOCK INVALID", speed: 0, tone: "warn", after: 300 },
    { t: "line", text: "LAST KNOWN DATE: 31-OCT-1926  23:59", speed: 22, tone: "warn", after: 500 },
    { t: "line", text: `RESETTING CLOCK TO ${c.today} ...`, speed: 0, tone: "dim", after: 350 },
    { t: "line", text: "", speed: 0 },

    // ── Loading the recovery system ──────────────────────────────────────
    { t: "line", text: "LOADING BLACK VEIL RECOVERY SYSTEM", speed: 0 },
    { t: "progress", label: "MOUNTING SALVAGE VOLUME  ", ms: 1100 },
    { t: "progress", label: "DRYING LEDGER SECTORS    ", ms: 1500 },
    { t: "progress", label: "REBUILDING INDEX         ", ms: 1700, failAt: 87, failText: "  SECTOR 1926 UNREADABLE" },
    { t: "pause", ms: 400 },
    { t: "glitch", ms: 420 },
    { t: "clear" },
    { t: "pause", ms: 350 },

    // ── Terminal login ───────────────────────────────────────────────────
    { t: "line", text: "════════════════════════════════════════════════", speed: 0, tone: "dim" },
    { t: "line", text: "  COMMONWEALTH PIER  ·  SUB-LEVEL 3  ·  TERMINAL 04", speed: 0, tone: "bright" },
    { t: "line", text: "  200 SEAPORT BOULEVARD  ·  BOSTON, MASS.", speed: 0 },
    { t: "line", text: "════════════════════════════════════════════════", speed: 0, tone: "dim", after: 350 },
    { t: "line", text: "", speed: 0 },
    { t: "line", text: "LOGIN: ", speed: 0, after: 400 },
    { t: "append", text: c.login, speed: 85, after: 350 },
    { t: "line", text: "PASSWORD: ", speed: 0, after: 300 },
    { t: "append", text: "••••••••••", speed: 75, after: 400 },
    { t: "line", text: "VERIFYING ", speed: 0 },
    { t: "append", text: ". . . . . . ", speed: 110 },
    { t: "append", text: "ACCEPTED", speed: 0, tone: "ok", after: 300 },
    { t: "line", text: "", speed: 0 },
    { t: "line", text: `INVESTIGATOR   ${c.fullName.toUpperCase()}`, speed: 0 },
    ...(c.office ? [{ t: "line", text: `FIELD OFFICE   ${c.office.toUpperCase()}`, speed: 0 } as BootStep] : []),
    {
      t: "line",
      text: c.isGameMaster ? "CLEARANCE      GAME MASTER  ·  UNRESTRICTED" : "CLEARANCE      RESTORATION  ·  LEVEL 1",
      speed: 0,
      tone: c.isGameMaster ? "warn" : undefined,
      after: 850,
    },
    { t: "clear" },
    { t: "pause", ms: 850 },

    // ── The system speaks ────────────────────────────────────────────────
    { t: "line", text: `HELLO, ${name}.`, speed: SLOW, tone: "bright", after: 750 },
    { t: "line", text: "", speed: 0 },
    { t: "line", text: "I HAVE BEEN WAITING A LONG TIME FOR SOMEONE TO READ THIS.", speed: TALK, after: 750 },
    { t: "line", text: "", speed: 0 },
    { t: "line", text: "WHILE BUILDING THE NEW FIDELITY HEADQUARTERS", speed: TALK },
    { t: "line", text: "AT 200 SEAPORT BOULEVARD, WORK CREWS BROKE THROUGH", speed: TALK },
    { t: "line", text: "A SEALED CHAMBER BENEATH COMMONWEALTH PIER.", speed: TALK, after: 500 },
    { t: "line", text: "", speed: 0 },
    { t: "line", text: "INSIDE: LEDGERS. LETTERS. PHOTOGRAPHS.", speed: TALK, after: 400 },
    { t: "line", text: "ALL OF IT FROM ONE NIGHT.  OCTOBER 31, 1926.", speed: TALK, after: 550 },
    { t: "line", text: "", speed: 0 },
    { t: "line", text: "ALL OF IT FROM ONE PLACE.", speed: TALK, after: 400 },
    { t: "line", text: "THE BLACK VEIL.  118 NORTHERN AVENUE.", speed: SLOW, tone: "bright", after: 550 },
    { t: "line", text: "", speed: 0 },
    { t: "line", text: "THE CITY HAS NO RECORD OF IT.", speed: TALK, after: 400 },
    { t: "line", text: "THE MAPS DO NOT SHOW IT.", speed: TALK, after: 400 },
    { t: "line", text: "BUT SOMEONE KEPT ITS BOOKS.  VERY CAREFULLY.", speed: TALK, after: 700 },
    { t: "line", text: "", speed: 0 },
    { t: "line", text: "AT MIDNIGHT, SOMETHING HAPPENED.", speed: SLOW, after: 500 },
    { t: "line", text: "NO ONE WROTE IN THOSE BOOKS AGAIN.", speed: SLOW, after: 750 },
    { t: "glitch", ms: 260 },
    { t: "clear" },
    { t: "pause", ms: 500 },

    // ── The assignment ───────────────────────────────────────────────────
    { t: "line", text: "THE RECORDS ARE DAMAGED.  SEAWATER.  SALT.  TIME.", speed: TALK, after: 350 },
    { t: "line", text: "SOME OF THEM, I THINK, WERE DAMAGED ON PURPOSE.", speed: TALK, after: 700 },
    { t: "line", text: "", speed: 0 },
    { t: "line", text: "YOUR ASSIGNMENT:", speed: TALK, tone: "bright", after: 400 },
    { t: "line", text: "  > COMPLETE EACH RESTORATION ON THE BENCH.", speed: 15, after: 250 },
    { t: "line", text: "  > EVERY RESTORATION YOUR OFFICE FINISHES RECOVERS MORE OF THE ARCHIVE.", speed: 15, after: 250 },
    { t: "line", text: "  > BUILD YOUR CASE.  TRUST NOTHING YOU HAVE NOT READ YOURSELF.", speed: 15, after: 550 },
    { t: "line", text: "", speed: 0 },
    ...(offices.length > 1
      ? ([
          { t: "line", text: `${numberWord(offices.length)} OFFICES HAVE BEEN GIVEN ACCESS.`, speed: TALK, after: 400 },
          { t: "line", text: offices.join(".  ") + ".", speed: TALK, tone: "dim", after: 400 },
          { t: "line", text: "THE FASTEST OF YOU WILL READ THE TRUTH FIRST.", speed: TALK, after: 850 },
          { t: "line", text: "", speed: 0 },
        ] as BootStep[])
      : []),
    { t: "line", text: `ONE MORE THING, ${name}.`, speed: SLOW, after: 750 },
    { t: "line", text: "", speed: 0 },
    { t: "beep", freq: 110, ms: 600 },
    { t: "line", text: "THESE RECORDS WERE NEVER MEANT TO BE SEEN.", speed: 70, tone: "alert", after: 700 },
    { t: "line", text: "BE CAREFUL WHAT YOU FIND.", speed: 70, tone: "alert", after: 950 },
    { t: "glitch", ms: 520 },
    { t: "line", text: "", speed: 0 },
  ];
}

export const PROMPT = "DO YOU ACCEPT THE ASSIGNMENT?  [Y/N]";

/** What the terminal says back to typed input. `accept` ends the intro. */
export function respond(input: string, declines: number): { lines: string[]; tone?: BootTone; accept: boolean } {
  const cmd = input.trim().toUpperCase();
  if (["Y", "YES", "ACCEPT", "OK", "I ACCEPT"].includes(cmd)) return { lines: ["GOOD.", "OPENING THE ARCHIVE."], tone: "bright", accept: true };
  if (["N", "NO", "DECLINE"].includes(cmd)) {
    if (declines === 0) return { lines: ["THAT WAS NOT REALLY A QUESTION.", PROMPT], tone: "warn", accept: false };
    return { lines: ["IT DOES NOT MATTER.", "THE ARCHIVE IS ALREADY OPEN."], tone: "alert", accept: true };
  }
  if (cmd === "") return { lines: [PROMPT], accept: false };
  if (cmd === "HELP" || cmd === "?") return { lines: ["Y  ·  ACCEPT THE ASSIGNMENT", "N  ·  DECLINE THE ASSIGNMENT", PROMPT], tone: "dim", accept: false };
  if (/^WHO\s+ARE\s+YOU\??$/.test(cmd) || cmd === "WHOAMI" || cmd === "WHO") {
    return { lines: ["I AM WHAT IS LEFT OF THE ARCHIVE.", PROMPT], tone: "warn", accept: false };
  }
  if (cmd === "HELLO" || cmd === "HI") return { lines: ["HELLO.", PROMPT], accept: false };
  return { lines: [`UNRECOGNIZED COMMAND: ${cmd.slice(0, 40)}`, "ANSWER Y OR N.", PROMPT], tone: "dim", accept: false };
}

function numberWord(n: number) {
  return ["ZERO", "ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE", "TEN"][n] ?? String(n);
}

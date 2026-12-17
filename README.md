# The Black Veil — Fidelity LEAP Investigative Initiative

An eight-stage investigative program for Fidelity LEAP participants across four offices (Merrimack, NH ·
Westlake, TX · Raleigh, NC · Ireland). Participants complete browser-based technical simulations on the Restoration Bench; as each
office reaches the release threshold, the next batch of 1926 case evidence is restored for everyone in that
office. They organise the evidence in a private case file and compete on regional and individual
leaderboards. Game Masters run the program from a separate console.

Next.js 16 (App Router) · React 19 · TypeScript · Postgres with row-level security · Drizzle ORM.

- Product spec: [`docs/Black_Veil_Full_Claude_Code_Build_Prompt.md`](docs/Black_Veil_Full_Claude_Code_Build_Prompt.md)
  (contains Game-Master-only story facts — never share with participants)
- Visual references: [`docs/ui-reference/`](docs/ui-reference)
- What is built, what is pending, what the owner must set up: [`docs/HANDOFF.md`](docs/HANDOFF.md)
- Content decisions awaiting the owner: [`docs/OWNER-REVIEW.md`](docs/OWNER-REVIEW.md)

## Local preview (no setup)

```bash
npm install
npm run dev          # http://localhost:3000
```

With no `DATABASE_URL`, the app creates an embedded Postgres (PGlite) in `.data/`, applies the migrations
and seeds a **local preview**:

| Office         | Preview access code  |
| -------------- | -------------------- |
| Merrimack, NH  | `MERRIMACK-PREVIEW`  |
| Westlake, TX   | `WESTLAKE-PREVIEW`   |
| Raleigh, NC    | `RALEIGH-PREVIEW`    |
| Ireland        | `IRELAND-PREVIEW`    |

- Register with any name and email and a code above. Without an email provider the sign-in link is shown on
  the "Check your email" page (development only) and printed in the terminal.
- Game Master console: sign in as `gm@blackveil.local` → `/admin`.
- In the preview and demo, the program is at week 3: Restorations I–II are closed (they read Complete and stay
  open for review), Restoration III is the open one, IV–VIII show as coming, and Batches 01–03 are released to
  every office (`PREVIEW_CLOSED_STAGES`, `PREVIEW_OPEN_STAGES` and `DEMO_RELEASED_THROUGH` in `src/lib/db/seed.ts`). An existing demo database picks up new artifacts,
  corrected artifact text, the open stages and these releases on its next start. Batches 04–10 stay withheld
  until released from **Admin → Regional Releases** or by completions.
- Reset everything: `npm run db:reset:local` (or stop the server and delete `.data/`).

The preview codes and the preview Game Master exist only in the local database. `npm run db:seed` (production seeding) never creates them.

## Demo mode (Vercel deployments of this repository)

On Vercel this repository runs in **demo mode** (`src/lib/demo.ts`): it ignores `DATABASE_URL`, uses a temporary
in-memory sample database, sends no email, and lists demo logins on the access page — one investigator per office
plus a Game Master, all with the password `BlackVeil1926`. The Merrimack and Westlake investigators start with a
few sample case folders. Set `DEMO_MODE=0` in Vercel before using a deployment for anything real (the LEAP repository never
enables demo mode in production). The same demo logins also work in local preview.

**Where demo data lives.** By default each server instance gets its own temporary in-memory copy of the sample
database, restored from a snapshot made at build time (`scripts/demo-snapshot.ts`). Vercel runs several
instances, so anything a tester saves (folders, notes, saved documents) can seem to vanish when the next request
reaches another instance. For a demo where saved work sticks, give it a separate Postgres database and set
`DEMO_DATABASE_URL` on the Vercel project (for example: Vercel → Storage → create a Neon database, connect it with
the environment-variable prefix `DEMO`, which sets `DEMO_DATABASE_URL`). Demo mode then migrates and seeds that
database on first use (through `DEMO_DATABASE_URL_UNPOOLED` when it is set, since the one-time set-up lock needs a
direct connection; everyday requests use the pooled address). Never point it at the production database.
The `black-veil-` Vercel project is connected to a free Neon database, `black-veil-demo`, this way; production and
preview deployments share it.

## Scripts

| Command                   | What it does                                                                 |
| ------------------------- | ---------------------------------------------------------------------------- |
| `npm run dev`             | Development server                                                           |
| `npm run build` / `start` | Production build / server                                                    |
| `npm run lint`            | ESLint                                                                       |
| `npm run typecheck`       | Route types + TypeScript                                                     |
| `npm test`                | Database tests on in-memory Postgres: RLS isolation, auth, releases, scoring, simulation grading, finale |
| `npm run evidence:check`  | Batch 01–05 continuity check (names, rooms, times, amounts, exhibits, leaks) |
| `npm run evidence:build:1924` | Render Batch 04, the 1924 collection (BV-010…013), to PDF + JPG in `db/evidence/batch-04/` |
| `npm run evidence:build:05` | Render Batch 05, closing the house (BV-029…033), to PDF + JPG in `db/evidence/batch-05/` (handwriting drawn by `scripts/batch-05/hand.ts`) |
| `npm run db:migrate`      | Apply `db/migrations/*.sql` to `DATABASE_URL`                                |
| `npm run db:seed`         | Regions, stages, batches, Batch 01–05 documents (idempotent)                    |
| `npm run gm:grant -- you@example.com "Full Name"` | Create or promote a Game Master                     |

## Deploying (Supabase + Vercel)

1. **Database** — create a Supabase project. Copy the *Transaction pooler* connection string (port 6543).
2. **Migrate and seed** from your machine:
   ```bash
   export DATABASE_URL="postgres://…:6543/postgres"
   npm run db:migrate
   npm run db:seed
   npm run gm:grant -- you@fidelity.com "Your Name"
   ```
   Migrations create the `bv_participant` / `bv_game_master` roles, enable row-level security on every table
   and revoke Supabase's `anon`/`authenticated` API grants — the app never uses Supabase's REST API.
3. **Email** — create a Resend account, verify a sending domain, create an API key.
4. **Vercel** — import the repository and set `DATABASE_URL`, `SESSION_SECRET`, `ACCESS_CODE_PEPPER`,
   `APP_URL`, `RESEND_API_KEY`, `EMAIL_FROM` (see `.env.example`). Deploy.
5. Sign in at `/access` with the Game Master email, open **Admin → Access Codes** and create one code per
   office. Each code is shown once; distribute them to the offices.

## How it works

**Accounts.** Registration takes a regional access code, full name, personal email and a track — Software
Engineer or Systems Analyst. The code decides the office; a Game Master can correct the office or track later. Sign-in is passwordless: a single-use link (30 minutes) confirmed with a button press, so mail
scanners cannot consume it. Sessions are signed httpOnly cookies re-validated on every request; disabling a
participant or "sign out everywhere" revokes them. Codes are stored as HMAC hashes. Registration and
sign-in are rate-limited per client and per email.

**Tracks.** Registration chooses Software Engineer or Systems Analyst. Restoration I is shared; Restoration II
has a shared core plus a track extension; Restorations III–VIII have a separate simulation per track. Those
stages show a Software Engineer tab and a Systems Analyst tab, own track first. The other track's simulation
opens only after the participant submits their own, never counts toward progression or evidence release, and
earns a configurable bonus (50% of its points by default, Admin → Scoring).

**Simulations.** Each stage's work runs inside the site (`/restoration-bench/[position]/[part]`): a briefing,
tasks (simulated git terminal, SQL console on a read-only sandbox, code editors checked by reference models,
diagram editor with live preview, API workbench, data pipeline builder, review and form tasks) and a single
final submission. Work autosaves to the server. Grading happens on the server only: deterministic checks
automatically, interpretive work by a Game Master against the published rubric (Admin → Simulations). Answer
keys live in `src/simulations/keys` and never reach the browser. No real code is compiled or executed, and
the screens say so.

**Final Investigation.** Week 10 has no technical work. Game Masters write and open it in Admin → Finale;
participants submit once; marks and points stay hidden until the reveal.

**Data isolation.** Every participant request runs inside a transaction as the `bv_participant` database
role with the user id set, so Postgres row-level security — not application code — decides what is visible:
only evidence released to the participant's office, only their own case folders, notes and timeline.
Game-Master-only columns (internal stage labels, batch titles) are not granted to that role at all. Game
Master requests run as `bv_game_master`, which has **no** privileges on private workspace tables.

**Evidence release.** A batch is released to an office when its scheduled time passes, or when the share of
that office's participants who have completed every required activity of the linked stage that applies to
them reaches the threshold (80% by default; per batch override). The denominator is either active registered participants or
a configured expected roster. Releases are evaluated on the server (at most once a minute per instance, and
immediately after relevant admin actions), are sticky, and are audited. Game Masters can release, withhold
or hold any batch for any office with a confirmation and a recorded reason.

**Scoring.** Points = activity points × share of marks earned; there is no speed component. Leaderboards show
"Scoring configuration pending" until a Game Master activates a configuration, choosing explicitly whether
offices are ranked by total or average points. Points come only from graded submissions, recorded
completions, finale marks after the reveal, and recorded adjustments. Equal points share a rank; no
tie-break is applied.

**Release order and the reserve.** Batch 01 is the masquerade murder (BV-001…009), Batch 02 the supplemental
investigation (BV-014…020), Batch 03 the private affairs (BV-021…028), Batch 04 the 1924 collection
(BV-010…013) and Batch 05 the closing of the 1924 house (BV-029…033). Codes keep their original numbers, so they do not run in release order. Any document can be held in
the **evidence reserve** (no batch, so no office can see it) from Admin → Evidence; nothing is held there now.
Migrations `0007_evidence_reserve.sql`, `0008_batch_04_1924.sql` and `0009_batch_05_closing.sql` move an
existing database to this order.

**Story names.** The victim's surname is not approved. Documents store tokens (`{{victim}}`, `{{wife}}`…)
that are filled from **Admin → Settings → Story names** when rendered, so the surname can be changed in one
place.

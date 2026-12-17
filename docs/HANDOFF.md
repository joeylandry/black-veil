# Handoff

Status of the build against `docs/Black_Veil_Full_Claude_Code_Build_Prompt.md`. Not deployed: no hosting,
database or email account has been provisioned from this work.

## Implemented

**Participant app** (`src/app/(app)`), styled after `docs/ui-reference/`:

- **Access** — register with regional code + full name + personal email (office assigned by the code),
  passwordless email link with a confirm step, sign-in for returning participants, rate limits.
- **Shell** — sidebar with exactly Home, Restoration Bench, Evidence Archive, My Investigation, Leaderboards;
  header with the initiative name and the participant's office as plain text beside the avatar.
- **Home** — hero, Archive Restoration progress (batches restored to *your office* ÷ 10), Current
  Restoration card, Restoration Bench pipeline, Latest Released Evidence.
- **Restoration Bench** — eight-stage queue (Restorations I–VIII, program weeks 2–9) with real
  per-participant state; one progress bar and one primary action, which opens the stage's simulation inside
  the site. See *Simulations* below.
- **Evidence Archive** — All Documents + Batch 01–10 tabs (locked / "Uploading…" states), search, type
  filter, sort, grid/list; document viewer with fit/zoom, previous/next, Add to Case File. Unreleased
  evidence is invisible at the database level (also thumbnails, files and search).
- **Batch 01** — the nine artifacts BV-001…BV-009 as real rendered documents (police report, medical report,
  Art Deco programme, 100-entry ledger, architectural floor plan with two floors, employee register,
  engagements register, butler's service orders, photograph print with reverse inscription).
- **Batch 02** — the 1926 supplemental investigation, BV-014…BV-020 (first built as Batch 03): the detective's supplementary report,
  statements of the butler, the footman and a hired server, the jeweler's and mask maker's bills with the
  house cash-book folio, the kitchen book, the Medical Examiner's supplementary report (Vesperine), and the
  police property register. Rendered as HTML like Batch 01. Open questions in `docs/OWNER-REVIEW.md`.
- **Batch 03** — private affairs, BV-021…BV-028: selected entries from the Hotel Vendome's register (the
  Proprietor's evening visits, 1925–1926), The Black Veil's own record of the Whitlock–Ashford meeting in the
  Library on Oct. 24, 1926, Eleanor's letter to her sister, the kitchen maid's statement, Harris's further
  statement, a Black Veil HIGHLY CONFIDENTIAL dossier on the Industrialist, Whitlock's 1925 letter and Ashford's
  letter to Whitlock. Rendered as HTML (four new renderers: `hotel-extract`, `private-rooms`, `letter`,
  `dossier`); each letter has its writer's own hand. See `docs/OWNER-REVIEW.md`.
- **Batch 04** — the 1924 club, BV-010…BV-013 (BV-010 house rules and register of the twenty original members,
  BV-011 the original masquerade invitation, BV-012 and BV-013 Boston front pages of Nov. 1 and 2, 1924). First
  released as Batch 02, then held in the evidence reserve, now Batch 04 (migration 0008), released with
  Restoration IV. Built to PDF + JPG by `npm run evidence:build:1924`; the JPGs are seeded as image assets.
- **Batch 05** — closing the house, BV-029…BV-033 (Oct. 1924): the Bureau of Investigation's memorandum on
  118 Northern Avenue, Cassie's closure memorandum and the Private Agreement of Membership (both owner-approved
  text, word for word; the agreement signed by all twenty), her plan of the final gathering (a drawn period city plan
  of the harbor, with her route and the vault marked), and her master register of new names and destinations. Released with Restoration V.
  Built to PDF + JPG by `npm run evidence:build:05`. **No handwriting is a font**: every signature and note is
  drawn by a pen simulation (`scripts/batch-05/hand.ts`) over single-line letter skeletons, one per writer
  (`writers.ts`, `assets/hands/HANDS.md`). The build also writes a story-team review proof of the register
  to `docs/review/` (never served). See `docs/OWNER-REVIEW.md`.
- **Evidence reserve** — any document can be held back in no batch (invisible to every office, intact with its
  files) from Admin → Evidence → Evidence Reserve. Empty at present.
- **My Investigation** — empty to start; case folders (create, rename, nest, reorder, delete with
  confirmation, search), Evidence and Notes tabs per folder, "+" menu with exactly *Add Evidence…* and
  *Add Note*, drop tile, drag-to-reorder; right tray with All Evidence / My Clones, search, batch and type
  filters, drag-and-drop plus explicit Add buttons; clones stay in My Clones until placed. Private by RLS.
- **Leaderboards** — Current Global Leader derived from data (ties shown as ties), regional standings for
  all four offices, individual leaderboard (My Region default / Global), own row highlighted, "Your
  Position" row and *Jump to me* when off-page, pagination; "Scoring configuration pending" until scoring
  is activated. No sample scores.

**Game Master console** (`/admin`, role-protected, not in participant navigation): overview with
registrations and a release-progress matrix; participants (search/filter, detail, office change with reason,
disable/enable, sign out everywhere, grant/revoke GM, record/remove completions); access codes (create —
shown once — rotate, deactivate/reactivate, revoke); restoration stages & activities (CRUD, bulk completions
by email); evidence (batch release rules, document create/edit, image upload with type sniffing, preview,
ready/draft); regional releases (release / withhold / hold / resume per office, confirmation + reason);
scoring (draft → activate → retire, recalculate, adjustments, secondary-track bonus %); settings (threshold,
denominator, expected rosters, story names); audit log; **Simulations** (completion by activity, primary and
secondary completion by office, submissions queue, attempt inspection, rubric review, reopen with reason);
**Finale** (Final Investigation editor and marking). Game Masters cannot read private workspaces —
enforced by database privileges, not just UI.

**Simulations** (`src/simulations`, `src/components/sim`, `/restoration-bench/[position]/[part]`) — eight
browser-based technical simulations, each 60 minutes or less, nothing to install and no external systems:

| Stage | Simulation | Shape |
| --- | --- | --- |
| I | Archive Access | Shared: simulated git terminal (status, log, diff, add, commit, branch, revert…), PR line review |
| II | Trading Data Discrepancy | Shared SQL core on a sandboxed database, then a track extension (SWE: pipeline/OWASP fix; SA: ER model and lineage) |
| III | Trading Workflow | SWE: Java fix + JUnit/Mockito cases, UML. SA: process flow, user stories, acceptance criteria |
| IV | Architecture & Domain | SWE: Spring Boot/MyBatis fix, OpenAPI, API workbench. SA: UML class and sequence diagrams |
| V | Customer Trade Experience | SWE: Angular validation, guard, JWT interceptor, Playwright cases. SA: UX/WCAG 2.2 review, state diagram, criteria |
| VI | Identity & Integration | SWE: NestJS auth, bcrypt, JWT, Jest. SA: OpenAPI vs SOAP/WSDL, COBOL/CICS, Kafka, sequence diagram, defect report |
| VII | Pattern Behind the Records | SWE: pandas-style pipeline over a 600-row dataset. SA: personas, journey, MoSCoW, RICE |
| VIII | Event Processing & Quality | SWE: Kafka offsets, SonarQube/Jenkins/SAST/dependency/secret findings, characterization tests. SA: UAT cases, JIRA defects, SQL test data, recommendation |

- **Tracks.** Stage II and the track-specific stages show SWE and SA tabs, own track first. The other track
  opens only after the participant submits their own; it is optional, never counts for progression or
  evidence release, and earns a configurable share of its points as a separately recorded bonus
  (default 50%, Admin → Scoring).
- **Honest tooling.** Code is not compiled or executed. Each code task runs a small TypeScript reference model
  of the routine (stated on screen); SQL runs in a read-only sandbox (500-row cap); git, the API workbench,
  Kafka, SonarQube and Jenkins are simulations labelled as such. Answer keys and hidden checks are
  server-only (`src/simulations/keys`); the runners' reference models ship to the browser, which only exposes
  the published spec.
- **Workspace.** Briefing → tasks → review & submit; case materials beside the work; autosave to the server
  (1.5 s debounce, retry offline, local backup and restore, a conflict banner for a second window).
- **Grading.** Server-side only, on one final submission (attempts stored). Deterministic checks are marked
  automatically; interpretive work is marked by a Game Master against the published rubric. Points =
  activity points × share of marks; no speed component. Results show each criterion's status, the office's
  release progress and the evidence archive link, without revealing the key.
- **Catalog sync.** On start-up and seeding, `src/lib/db/simulation-catalog.ts` titles and describes
  Restorations I–VIII from the simulation content, creates their activities (Game Master points and required
  status are kept), links Batches 02–08 to Stages II–VIII, and removes empty Restoration IX/X shells.

**Final Investigation** (`/final-investigation`, Week 10) — no technical work. Hidden from participants until
a Game Master opens it; one submission per participant; accepted answers never leave the server; marks and
points stay hidden until the Game Master reveals. Its title, introduction, questions and reveal text are
written by Game Masters in Admin → Finale — none are pre-written, so no canon is invented.

**Platform** — Postgres schema + RLS migrations (`db/migrations`), embedded Postgres for local preview,
server-authoritative releases (threshold/schedule, sticky, audited), story-name tokens, security headers.

## Verified

- `npm test` — 99 tests: cross-office evidence isolation, the release order, Batches 04 and 05 and the evidence reserve (held
  documents never visible even with every batch released; migrations 0007 and 0008 on an old-order database), column privileges, private workspace
  isolation (read, insert, update), GM denied private workspaces, append-only audit, code hashing,
  registration/activation/single-use tokens, rate limiting, release threshold (below / exactly at 80%,
  sticky, holds, expected roster), leaderboard pending state and derivation, GM exclusion; every simulation
  graded against model answers and blank answers; secondary-track lock and bonus; single submission;
  drafts and revision conflicts; RLS on drafts, submissions and attempts; finale visibility, no leaked
  answers, single submission, marking and reveal.
- Browser walk-throughs (Playwright) of all fifteen simulation workspaces, a full Stage I run (autosave,
  reload, submit, results, Batch 01 released to the office), SQL, API, pipeline and code runners, the Game
  Master review flow and the finale open → submit → mark flow.
- `npm run evidence:check` — 458 continuity checks. Batch 01: inventory, classifications, 100 unique registry
  entries, 7 employees, 9 engagements, 25 temporary staff, rooms vs. floor plan, times, GM-only leaks.
  Batch 04 (1924): exactly 20 members, titles, Boston setting, 1924 dates and weekdays, no later-story reveals,
  built files present and in step with the content. Batch 03 (private affairs): hotel dates, times, one room and
  no overnight stay, statements against Batches 01–02, letters against the commissions and the private meeting,
  tokens, no solution. Batch 02 (supplemental): exhibits against artifacts, amounts, exact and
  ordered kitchen times against the programme, the glass-and-champagne sequence in every document, and nothing
  cleared, accused or connected to the necklace or masks. Batch 05 (closing the house): codes, titles,
  classifications, dates and weekdays, the approved texts word for word, the Bureau (never "FBI"), twenty
  signers in twenty different hands, no handwriting font, new names that clash with no earlier name, no
  later-story reveal, built files in step with the content.
- `npm run lint`, `npm run typecheck`, `npm run build` — clean.
- Browser walk-throughs (Playwright) of every participant page and every admin page, plus an end-to-end run:
  GM creates a Westlake code → two participants register with it → bulk completions → Batch 01
  auto-released to Westlake at threshold → scoring activated → leaderboard shows Westlake leading with the
  exact recorded totals → manual release to Raleigh → withhold from Westlake removes access (404).
- Production client bundles contain no GM-only names, internal titles or unreleased content.

## Pending — waiting on Fidelity/Neueda or the owner

See [`OWNER-REVIEW.md`](OWNER-REVIEW.md). In short: approval of the simulation decisions listed there, the
tie-break rule, Batches 05–10 content, the Industrialist's name (now needed before Batch 02 releases), the approved surname, the real BV-009
photograph, roster sizes if the expected-roster denominator is wanted, and the finale questions and reveal text.

Not built: PDF evidence files (images only); a scheduled job (releases are
evaluated on page loads at most once a minute, and immediately after admin changes — fine at this scale).

## Owner setup

1. Supabase project → transaction-pooler `DATABASE_URL`.
2. `npm run db:migrate && npm run db:seed`, then `npm run gm:grant -- <email> "<name>"`.
3. Resend account, verified sending domain, `RESEND_API_KEY`, `EMAIL_FROM`.
4. Vercel project with `DATABASE_URL`, `SESSION_SECRET`, `ACCESS_CODE_PEPPER`, `APP_URL`, `RESEND_API_KEY`,
   `EMAIL_FROM`.
5. Create one access code per office in Admin → Access Codes and distribute them.
6. Create and activate a scoring configuration (Admin → Scoring) before simulations open.
7. Before Week 10, write the Final Investigation in Admin → Finale and open it.

## Run & deploy

Local: `npm install && npm run dev` — no configuration needed (preview codes and GM in the README).
Deploy: README → "Deploying (Supabase + Vercel)".

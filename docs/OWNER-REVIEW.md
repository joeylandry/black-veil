# Owner review — open content decisions

Everything below is built as configuration or clearly marked pending. Nothing here was invented as final.

## Story canon

| Item | Current state | Where to change it |
| --- | --- | --- |
| Victim / wife surname | `Johnson [A-surname TBD]`, `Eleanor [A-surname TBD]`. "Archer" rejected; "Ainsworth" suggested but **not** approved, so not used. | Admin → Settings → Story names (applies to every document at render time) |
| 1924 Keeper of Records ↔ 1926 victim | Owner decision: Johnson was the 1924 Keeper of Records; BV-010's register lists him under Cassie. Batch 01 still names him only as the 1926 Proprietor. | `MEMBER_ROWS` in `src/content/batch-02/documents.ts` |
| The Industrialist's name | Not in canon. Batch 03 prints `[Industrialist — name TBD]` until set. | Admin → Settings → Story names |
| Reporting officer / medical examiner | "Thomas J. Callahan" and "Dr. Henry W. Alden" — the spec's *working names*. | `src/content/batch-01/documents.ts` (`EVENT`), then `npm run db:seed -- --refresh-content` |

## Terminal intro (after every sign-in)

Every sign-in now plays a recovered-terminal intro at `/boot` before the app (Esc skips it; "Replay intro" in the
account menu replays it). All copy is in `src/content/boot-script.ts`. It is new framing written for this build:

- **The discovery.** Work crews building the new Fidelity headquarters at **200 Seaport Boulevard** (Commonwealth
  Pier, Fidelity's Seaport HQ opened September 2026) broke into a sealed chamber beneath the pier and found the
  Black Veil's records (the Home page no longer has its intro panel, so this is now the only place it is told).
- **Spooky flavor, not canon yet:** "The chamber was sealed from the inside", "some of them were damaged on
  purpose", and the terminal answering "I am what is left of the archive". Cut these if they would conflict with
  later batches.
- It shows nothing beyond Batch 01 (the venue, 118 Northern Avenue, October 31, 1926, something at midnight).
- It plays on **every** sign-in for now. To play it only on first sign-in, change the two `redirect("/boot")` calls
  in `src/app/auth/confirm/actions.ts` and `src/app/access/actions.ts`.

## Batch 01 artifacts

- **BV-004 Registry — Edmund Vale.** Listed under *Register of Invited Guests* as "Attorney-at-Law", *Present*.
  The spec says he attends "under an assumed identity"; please confirm the section, business line and
  attendance state you want shown.
- **BV-004 Registry — other 96 entries.** Plausible fictional Boston names and businesses written for this
  build (members 40, guests 60; Johnson, Eleanor and Charles Whitlock among members). Review for tone and for
  accidental resemblance to real people.
- **BV-005 Floor plan — classification.** The spec does not say whether the plan is a Black Veil document.
  It currently carries **no** classification stamp. Set one in Admin → Evidence → BV-005 if wanted.
- **BV-005 Floor plan — layout.** Drawn from one canonical room list shared with BV-008 (checked by
  `npm run evidence:check`). The Proprietor's Office is beside the Library off the Main Corridor and is not
  marked in any way. Please review room positions and circulation.
- **BV-009 Photograph.** Without an uploaded image the viewer shows an illustrated stand-in print with the
  spec's reverse inscription. Upload the real period photograph in Admin → Evidence → BV-009 → File.
- **BV-002 Medical report** states "poisoning, suspected; agent pending laboratory examination" as the spec
  requires; no mechanism, no mention of the necklace.

## Batch 02 artifacts (1924)

Built from `src/content/batch-02/documents.ts` by `npm run evidence:build:02` (PDF + JPG per artifact in
`db/evidence/batch-02/`). Names the repository could not verify are flagged here rather than treated as canon:

- **The Banker and his brother — names provisional.** Neither is named anywhere in this repository or in the
  original Black Veil project (the 1926 jeweler alias is a later identity and is not used). They appear in
  BV-010 as **Elliot Harrow** (Senior Partner) and **Francis Harrow** (Partner, Bond Department) of
  **Harrow & Co., Bankers, State Street**. Replace them in one place: `BANKER_FIRM` in the content file.
- **Johnson, Keeper of Records (owner decision).** BV-010's register lists **Johnson** at No. 2, directly under
  Cassie, as "Keeper of Records, The Black Veil", admitted with her on Mar. 1. The register gives his first name
  only, because the surname is still pending (see the table above) and BV-010 is a baked image: once the surname
  is approved, add it in `MEMBER_ROWS` in the content file and run `npm run evidence:build:02`. To keep the
  register at exactly twenty (Article I), the last ordinary member, Lucien Ferris, was dropped. The register no
  longer carries the "in the order of their admission" line. Kit Kessler remains an ordinary member.
- **Kit's surname.** The LEAP spec gives only "Kit". BV-010 uses **Kit Kessler** (Kessler & Co., Public
  Accountants), the surname from the original Black Veil bible. Confirm or replace.
- **Edmund Vale.** Listed as an original 1924 member and attorney (Vale & Pryor, 30 Kilby Street). The spec
  says he attends the 1926 event "under an assumed identity"; if *Edmund Vale* is meant to be that assumed
  name, the 1924 register needs his real name instead.
- **Charles Whitlock.** Ordinary member (Whitlock & Co., Wool Merchants); no house title, as briefed.
- **Fourteen new members** were written for this build (Boston shipping, insurance, wharf, leather, trucking
  and similar trades). Review for tone and accidental resemblance to real people.
- **Cassie's formal name.** BV-013 prints "Miss Cassandra Castello" in its lead and photo caption (as on the original portrait plate);
  everything else uses "Cassie Castello".
- **BV-011 invitation** is the original 1924 invitation artwork with its text lifted and re-set for Boston.
  The original read *Thursday*, October 31, 1924; it now reads *Friday* (the correct weekday). Its
  "Private Circular" corner is now an R.S.V.P., and the motto at the foot ("Discretion is a virtue") is
  replaced by the card's classification.
- **Classifications.** Only what the house itself produced is classified, as for Batch 01:
  BV-010 (rules + register of members, like BV-004) **BLACK VEIL CONFIDENTIAL** on every page;
  BV-011 (printed matter sent to members, like the BV-003 programme) **BLACK VEIL INTERNAL**;
  BV-012/013 (newspapers) none. Nothing in Batches 01–02 is HIGHLY CONFIDENTIAL; that level is left for
  later records.
- **Newspapers.** *The Boston Evening Chronicle* (Sat. Nov. 1) and *The Boston Sunday Chronicle* (Sun. Nov. 2)
  are fictional titles modeled on the original game's front-page layout; they give no casualty count and no
  victim names.
- **PDFs** are delivery files only: the app displays the JPGs (admin uploads accept images, not PDFs).

## Batch 03 artifacts (1926 supplemental investigation, BV-014 … BV-020)

Rendered from `src/content/batch-03/documents.ts` as HTML (like Batch 01), so the story names apply at
display time. Seeded into Batch 03 and **withheld until released**. Research and design notes:
[`research/batch-03-research-and-assessment.md`](research/batch-03-research-and-assessment.md).

- **The Industrialist's name — needed before release.** No name exists in the canon. BV-014 and BV-018 print
  **[Industrialist — name TBD]** until you set it in Admin → Settings → Story names ("The Industrialist (full
  name)"). The placeholder includes the word "Industrialist", so do not release Batch 03 with it. Also decide
  whether he is one of the forty members already in BV-004 (then use that name) or a new entry.
- **"Johnson's glass".** Used as the household's name for the glass, as briefed (kitchen book, footman,
  butler). Johnson is the Proprietor's *first* name; servants of 1926 would not normally use it, so the
  butler says "Below stairs it is called Johnson's glass" and formal papers say "the Proprietor's glass".
  Confirm, or give the glass another household name.
- **The Proprietor's device.** Monogram B over V above a fan, inside an oval — taken from the "B V" banner and
  fan in the BV-009 photograph. Drawn as a pen sketch in BV-020; described in words elsewhere.
- **Same bottle for Eleanor.** Pembroke says he filled Johnson's glass and a house glass for Mrs. ___ from
  the same fresh bottle and served them together. Players may reason from this later; nothing says whether
  she drank.
- **The bottle.** Pembroke left it on the bar and does not know who poured from it afterwards; about 6 oz
  remained (BV-020, exhibit 3), so others may have drunk from it. Only that wine was examined (BV-019); the
  glass is held but **not yet examined** — reserved for a later release, with its storage, access and
  cleanliness, the kitchen's handling, and independent support for Pembroke's account (Moore and Young were
  at the bar; Cole saw only the request and the delivery).
- **The glass's recovery.** BV-020 records it taken in the Grand Ballroom by Det. Callahan on the morning of
  November 1, unbroken and empty. Who set it down after the toast is not stated anywhere.
- **The quarrel.** Harris heard raised voices through the shut office door between about 11:15 and 11:30,
  saw the man leave with his mask in his hand, and pointed him out to Callahan that night. No subject is
  given in any document.
- **BV-016 title.** Kept as briefed ("Ashford & Company: Commissions and Event Account"), though it also holds
  Vincent Moreau's bill. "Commission Papers and Event Account" would be more exact if you prefer.
- **The cash-book folio** shows only the six briefed lines (masks $720, necklace $1,850 on the Proprietor's
  private account, Fontaine $125, Whitcomb $110, Foster $65, Carver $35) and ends "Carried forward $2,905.00".
  The other BV-007 fees (violin, clarinet, bass, Ashford's $150 display fee) would fall on the next folio,
  which is not in the packet.
- **Invented particulars.** Ashford & Company, 46 Winter Street (bill No. 2117, commission taken Aug. 23,
  delivered Oct. 29, paid Oct. 30); Vincent Moreau, 9 Boylston Place (bill No. 412, ordered Sept. 20,
  delivered Oct. 27, paid Oct. 28, 100 masks at $7.20); Cole aged 26; Harris aged 31, of South Boston;
  kitchen-book folio 47; cash-book folio 12. Real streets, invented numbers and firms.
- **Amounts.** Necklace $1,850; masks 100 × $7.20 = $720 — one mask for each of the 100 names in BV-004
  (expected attendance; ten are marked Absent there).

## Batch 01 changes made for Batch 03

- **BV-007** Moreau's fee is now **$720** (was $85, as in the original spec).
- **BV-008** adds "The Proprietor's Glass": his own glass, engraved with the Proprietor's device and kept
  apart from the house glass; the Butler obtains it from the Kitchen at a quarter before twelve, fills it at
  the Principal Refreshment Bar from a fresh bottle, and carries it himself to the Proprietor and Mrs. ___
  together. All 25 temporary assignments are unchanged.
- **BV-009** The supplied print is unchanged. At that scale the device on the glass cannot be read, so
  nothing was painted in. The description no longer says the couple are "masked" (the print shows them
  unmasked). The illustrated stand-in, shown only if the print is removed, now has a faint mark on his glass.
- An existing database picks these up with `npm run db:seed -- --refresh-content` (Batch 03's new rows are
  added by plain `npm run db:seed`).

## Program

- **Curriculum.** Restorations I–VIII are the eight built-in simulations (program weeks 2–9). Activity points
  and required status are editable in Admin → Restoration Stages; titles and descriptions come from the
  simulation content and are rewritten by the catalog sync on start-up.
- **Scoring.** Points = activity points × share of marks (automatic + Game Master rubric). No speed component.
  Leaderboards say "Scoring configuration pending" until you activate a configuration (Admin → Scoring) and
  choose whether offices are ranked by total or average points. Equal scores currently share a rank.
- **Release denominator.** Default: *active registered participants* per office at 80%. If you prefer the
  expected roster size, enter it per office in Admin → Settings and switch the denominator.
- **Batches 02 and 03** are built and withheld until released. The catalog sync links them to Restorations II
  and III (unless a Game Master has already linked a stage), so each releases to an office at that stage's
  threshold. **Set the Industrialist's name before any office can finish Restoration III**, or Batch 03 will
  release showing the placeholder (see *Batch 03 artifacts*). To hold it instead, link Batch 03 to no stage or
  hold it per office in Admin → Regional Releases.
- **Demo (black-veil):** the demo is at program week 3, so Batches 01–03 are already released to every office
  Restorations I–II are closed (shown Complete) and III is open. Until the Industrialist's name is set, BV-014 and BV-018 show the placeholder.
- **Batches 04–10.** Shells exist (withheld everywhere). Batches 04–08 are linked to Restorations IV–VIII;
  each needs its documents (Admin → Evidence). Batches 09 and 10 are unlinked.
- **Program start.** Set to 2027-01-11 (the spec's "week of January 11, 2027").

## Decisions flagged for approval (simulations build)

These follow the simulations brief but change earlier behaviour, so they are flagged rather than final.

1. **Eight stages, not ten.** Restorations IX and X are removed when empty; Week 10 is the Final
   Investigation, not a stage. Batches 01–08 release on Stages I–VIII.
2. **Batches 09 and 10** have no linked stage. Release them manually (Admin → Regional Releases) or link them
   to the finale timing you choose. Nothing is released automatically.
3. **Secondary track earns a bonus, not full points.** The other track's simulation (optional, unlocked
   after the own-track submission) earns 50% of its points by default, recorded as a separate bonus and shown
   as "incl. N bonus" on leaderboards. Adjustable per scoring configuration (Admin → Scoring → Secondary
   bonus). Previously it earned the activity's full points.
4. **Stage II extension is required for the participant's own track.** The shared SQL core plus the own-track
   extension both count toward progression; the other extension is bonus only.
5. **No speed points.** The previous speed-related tooltip text was removed; results say quality, not speed.
6. **Batch 01 timing.** Stage I runs in program week 2, so Batch 01 releases then. If you want evidence in
   Week 1 (onboarding), release Batch 01 manually from Admin → Regional Releases.
7. **Final Investigation content.** Not written by this build, to avoid inventing canon or revealing the
   mystery. Game Masters write the introduction, questions, accepted answers and reveal in Admin → Finale.
   Finale points are hidden (and not added to leaderboards) until the Game Master sets the status to Revealed.
8. **Stage titles.** The catalog sync overwrites Restoration I–VIII titles and descriptions from the simulation
   content on every start-up; edits made in the admin to those two fields will not stick.
9. **Simulation fiction.** The modern-day scenarios (a trading platform with release 6.3, desks, services)
   are present-day training material and do not touch 1926 canon: no historical clues, names or relationships
   appear in simulation content, and no simulation implies the historical organisation used software.

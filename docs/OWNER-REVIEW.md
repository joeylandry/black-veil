# Owner review — open content decisions

Everything below is built as configuration or clearly marked pending. Nothing here was invented as final.

## Story canon

| Item | Current state | Where to change it |
| --- | --- | --- |
| Victim / wife surname | `Johnson [A-surname TBD]`, `Eleanor [A-surname TBD]`. "Archer" rejected; "Ainsworth" suggested but **not** approved, so not used. | Admin → Settings → Story names (applies to every document at render time) |
| 1924 Keeper of Records ↔ 1926 victim | Kept separate. Batch 01 refers only to Johnson as the 1926 Proprietor; no 1924 backstory appears in participant content. | Story decision for later batches |
| The Industrialist's name | Provisional; not named in Batch 01. | Later batches |
| Reporting officer / medical examiner | "Thomas J. Callahan" and "Dr. Henry W. Alden" — the spec's *working names*. | `src/content/batch-01/documents.ts` (`EVENT`), then `npm run db:seed -- --refresh-content` |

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

## Program

- **Curriculum (Fidelity/Neueda).** Ten stages exist as "Restoration I … X" with content *pending*. Add each
  stage's description and its activities (title, launch URL, required/optional, points) in
  Admin → Restoration Stages. GitHub/Jenkins/Docker/Kafka were examples only and were not assumed.
- **Scoring.** No formula, weights, bonuses or tie-breaks were assumed. Leaderboards say "Scoring configuration
  pending" until you create and activate a configuration (Admin → Scoring) and choose whether offices are
  ranked by total or average points. Equal scores currently share a rank.
- **Release denominator.** Default: *active registered participants* per office at 80%. If you prefer the
  expected roster size, enter it per office in Admin → Settings and switch the denominator.
- **Batch 02** is built and withheld until released. Link its stage and set its threshold/schedule
  (Admin → Evidence).
- **Batches 03–10.** Shells exist (withheld everywhere). Each needs its documents, its linked stage, and its
  threshold/schedule (Admin → Evidence).
- **Final Investigation / finale.** Not built and not in participant navigation, per the spec. A notes page
  exists at Admin → Finale.
- **Program start.** Set to 2027-01-11 (the spec's "week of January 11, 2027").

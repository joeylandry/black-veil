# Owner review — open content decisions

Everything below is built as configuration or clearly marked pending. Nothing here was invented as final.

## Story canon

| Item | Current state | Where to change it |
| --- | --- | --- |
| Victim / wife surname | `Johnson [A-surname TBD]`, `Eleanor [A-surname TBD]`. "Archer" rejected; "Ainsworth" suggested but **not** approved, so not used. | Admin → Settings → Story names (applies to every document at render time) |
| 1924 Keeper of Records ↔ 1926 victim | Owner decision: Johnson was the 1924 Keeper of Records; BV-010's register lists him under Cassie. Batch 01 still names him only as the 1926 Proprietor. BV-022 (Eleanor) and BV-028 (Ashford) now allude to "1924" without explaining it. | `MEMBER_ROWS` in `src/content/batch-04/documents.ts` |
| The Industrialist's name | Not in canon. Batch 02 (BV-014, BV-018) and Batch 03 (BV-024, BV-025) print `[Industrialist — name TBD]` until set. | Admin → Settings → Story names |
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

## Evidence release order (December 2026 reorganisation)

| Batch | Documents | Linked stage |
| --- | --- | --- |
| Batch 01 | BV-001 … BV-009, the masquerade murder | Restoration I |
| Batch 02 | BV-014 … BV-020, the supplemental investigation (first built as Batch 03) | Restoration II |
| Batch 03 | BV-021 … BV-028, private affairs (new) | Restoration III |
| Batch 04 | BV-010 … BV-013, the 1924 collection (first built as Batch 02, then held in reserve) | Restoration IV |
| Evidence reserve | nothing at present | none — never released while held |

- **No BV code was changed.** So the archive's codes no longer run in release order: Batch 02 starts at BV-014.
  Renumbering would have broken every cross-reference in the documents (the property register, BV-014's
  references to statements, case folders and notes already saved by participants), so it was not done.
- **The reserve** is "no batch" in the database (`evidence_items.batch_id` is null; migration
  `0007_evidence_reserve.sql`). Release is always of a batch, so a held document cannot reach any office, even if
  marked ready, and even if every batch is released. To hold a document, or return one, open it in Admin →
  Evidence and choose its batch ("Reserve — held, not released" holds it).
- **Batch 04** (owner decision, December 2026). The 1924 collection leaves the reserve and becomes Batch 04, after
  private affairs; migration `0008_batch_04_1924.sql` moves it in existing databases (only while it is still in the
  reserve) and names the batch "The 1924 Black Veil". It releases with Restoration IV like any other batch.
- **Existing databases.** Migration 0007 moves BV-010 … 013 to the reserve and BV-014 … 020 to Batch 02, and the
  seed adds BV-021 … 028 to Batch 03. Offices that already had Batch 02 or 03 released (the demo has both) keep
  those releases, so they now see the supplemental investigation as Batch 02 and the new set as Batch 03, and lose
  sight of the 1924 documents, including copies in their case folders (the folder references are kept). Migration
  0008 then puts BV-010 … 013 in Batch 04, so they, and those folder copies, return when Batch 04 is released.
- **Source files** moved with the batches: `src/content/batch-04` (was `batch-02`), `src/content/batch-02`
  (was `batch-03`), new `src/content/batch-03`; the 1924 build is now `npm run evidence:build:1924`
  (`scripts/batch-04`, images in `db/evidence/batch-04`, unchanged).

## Batch 04 — the 1924 collection (BV-010 … BV-013)

Built from `src/content/batch-04/documents.ts` by `npm run evidence:build:1924` (PDF + JPG per artifact in
`db/evidence/batch-04/`). Names the repository could not verify are flagged here rather than treated as canon:

- **The Banker and his brother — names provisional.** Neither is named anywhere in this repository or in the
  original Black Veil project (the 1926 jeweler alias is a later identity and is not used). They appear in
  BV-010 as **Elliot Harrow** (Senior Partner) and **Francis Harrow** (Partner, Bond Department) of
  **Harrow & Co., Bankers, State Street**. Replace them in one place: `BANKER_FIRM` in the content file.
- **Johnson, Keeper of Records (owner decision).** BV-010's register lists **Johnson** at No. 2, directly under
  Cassie, as "Keeper of Records, The Black Veil", admitted with her on Mar. 1. The register gives his first name
  only, because the surname is still pending (see the table above) and BV-010 is a baked image: once the surname
  is approved, add it in `MEMBER_ROWS` in the content file and run `npm run evidence:build:1924`. To keep the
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
  BV-012/013 (newspapers) none. Nothing in Batch 01 or the 1924 collection is HIGHLY CONFIDENTIAL; that level is left for
  later records.
- **Newspapers.** *The Boston Evening Chronicle* (Sat. Nov. 1) and *The Boston Sunday Chronicle* (Sun. Nov. 2)
  are fictional titles modeled on the original game's front-page layout; they give no casualty count and no
  victim names.
- **PDFs** are delivery files only: the app displays the JPGs (admin uploads accept images, not PDFs).

## Batch 05 — closing the house (BV-029 … BV-033)

Built from `src/content/batch-05/documents.ts` by `npm run evidence:build:05` (PDF + JPG per artifact in
`db/evidence/batch-05/`). Released with Restoration V ("Week Five" in the brief). These papers establish that the
plan existed (closure, dispersal, new names, a later payment) and nothing more: no betrayal, no staging, no
survivors, no Jeweler, nothing of Cassie's fate, the maid or the brother, and no new suspect.
`npm run evidence:check` enforces this. Decisions made for this batch, for approval:

- **Codes.** The brief numbered the artifacts BV-014 … BV-018. Those codes are Batch 02's, so Batch 05 continues
  the sequence: BV-029 Bureau memorandum, BV-030 closure memorandum, BV-031 agreement, BV-032 map, BV-033 register.
- **The place and time of payment (owner decision).** A vault beneath the shed of **Commonwealth Pier**, at its
  north end, at **eleven o'clock on Saturday night, November 29, 1924**. It ties to the boot sequence's
  "sealed chamber beneath Commonwealth Pier". Note that the date falls four weeks *after* the masquerade
  (Oct. 31): the documents say nothing of how the two relate.
- **Classifications** use the established form, without the brief's dash: BV-030 **BLACK VEIL CONFIDENTIAL**,
  BV-031 **BLACK VEIL INTERNAL**, BV-032 and BV-033 **BLACK VEIL HIGHLY CONFIDENTIAL** (the first use of that
  level for the 1924 house). The house's classification is typed at the foot of each of its papers in the red of
  a two-colour ribbon, never stamped. BV-029 is a government paper and carries the Bureau's own CONFIDENTIAL stamp, not a
  house classification.
- **BV-029 (Bureau of Investigation).** Never "FBI" (that name dates from 1935). The file number (61-118), the
  Special Agent in Charge (L. D. Haskell), the two agents (R. M. Conant, T. J. Dwyer) and Informant B-7 are
  fictional. The memo knows the house, its proprietress and about twenty members, but no member's name. The
  liquor landings are left unproven against the house, and grand-jury action is expected "within the next
  several weeks".
- **BV-030 and BV-031** keep the approved text word for word (the check freezes it). The house machine types
  the memorandum; Cassie signs it, and her pencilled note at the foot reads "Read to the members, Oct. 20. — C."
  (the day the agreement was signed).
- **Signatures.** All twenty original members sign BV-031, Cassie large at the head, the nineteen below in
  register order. Each has its own hand, drawn stroke by stroke (no fonts): a pen simulation over single-line
  letter skeletons, one skeleton per writer, with that writer's slant, pressure, nib, ink and flourish. Cassie's
  hand is traced from her BV-010 signature; Whitlock's from the hand of his Batch 03 letters; the Banker's is
  deliberately unlike Ashford's. **Johnson signs "Johnson" only**: his surname is still pending. **The Banker and
  his brother sign as Elliot and Francis Harrow**, the provisional names from Batch 04. Both names are baked into
  BV-031 and BV-033: if they change, rebuild.
- **Cassie's running hand.** In her notes (BV-030, BV-032, BV-033) her S, N and b and her figures are the plainer
  copybook forms, because the traced forms misread in running text. Her signature is unchanged.
- **BV-032 is a drawn plan, after the period maps.** The printed sheet is our own city plan of the inner harbor
  and the South Boston waterfront (`scripts/batch-05/map.ts`), done in the manner of the reference maps the owner
  supplied (the Boston Elevated's 1924 map and the older engraved city plans), which are not reproduced. Its
  features are the ones borrowed from those maps:
  - tan paper and a pale green harbor with hatched shores;
  - black streets with drafted capitals, the Atlantic Avenue Elevated in red, and the East Boston tunnel dashed;
  - a graduated border;
  - a title block and legend;
  - an enlarged inset of Commonwealth Pier.
  The lettering is drawn by the pen engine, not set in a font. The publisher, "Dwight & Ober, 30 Cornhill", is
  invented. The geography is approximate, as of 1923–24. In red ink, Cassie marks her route on foot from the
  South Station over the Northern Avenue bridge to the pier. She rings the north end of the shed on the plan and
  on the inset, and writes "V. Commonwealth Pier, below — north end of the shed". She writes the day, hour and
  conditions in the open harbor. The instructions are my wording, in her voice; the notices "by hand when the
  time comes" keep the agreement's promise that the place is disclosed later.
- **BV-033, the register.** Her master copy, one line per member (Nos. 2–20), in her hand. Every new name and
  destination is a **placeholder**, chosen to clash with no name in Batches 01–04. Story status per line is in
  `REGISTER_LINES` and on the review proof `docs/review/bv-033-story-proof.jpg` (tinted rows and notes; never
  served, and no status reaches the archive):
  - *Reserved, for the story team to decide:* No. 2 Johnson (Henry Ladd, Philadelphia); No. 4 Edmund Vale
    (Martin Sewall, New York: is this his 1926 assumed identity?); No. 10 Kit Kessler (Conrad Rossiter, Chicago);
    No. 13 Charles Whitlock (Clement Haines, New Orleans; he appears under his own name in 1926).
  - *Withheld:* Nos. 6–9 (Hollis Ware, the Banker, his brother, Dr. Hoyt) lie under a water stain in the
    new-name and destination columns. **Nothing true is written under it** (illegible letters, blurred), so the
    Banker's new identity cannot be recovered from the image. Their instructions stay legible and are generic.
    Decide what a later batch reveals.
  - *Provisional:* every other line.
  - No line goes to Montreal: it is on the list of survival hints kept out of the 1924 papers.
- **Not changed:** the Batch 04 newspaper account (BV-012/013) stands; nothing here contradicts it.
- **Earlier batches still use script fonts** for handwriting (Cassie's BV-010 signature, the Batch 03 letters).
  They could be redrawn with the Batch 05 pen if wanted.

## Batch 02 artifacts (1926 supplemental investigation, BV-014 … BV-020)

Rendered from `src/content/batch-02/documents.ts` as HTML (like Batch 01), so the story names apply at
display time. First built as Batch 03; now Batch 02, **withheld until released**. Research and design notes
(written when it was Batch 03): [`research/batch-03-research-and-assessment.md`](research/batch-03-research-and-assessment.md).

- **The Industrialist's name — needed before release.** No name exists in the canon. BV-014 and BV-018 print
  **[Industrialist — name TBD]** until you set it in Admin → Settings → Story names ("The Industrialist (full
  name)"). The placeholder includes the word "Industrialist", so do not release Batch 02 (or Batch 03) with it. Also decide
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

## Batch 03 artifacts (private affairs, BV-021 … BV-028)

Built from the approved drafts in `src/content/batch-03/documents.ts`, rendered as HTML like Batches 01–02 so
the story names apply at display time. Seeded into Batch 03 and **withheld until released**.

- **"John H. Johnson" / "Mr. Johnson" in the drafts.** In the canon, Johnson is the Proprietor's *first* name and
  the surname is pending (it must begin with A). The drafts' wording would make Johnson a surname and add a middle
  initial, so it was not used. Instead: the hotel register shows his full name (`{{victim}}`) and the
  abbreviations **"J. A."** and **"Mr. Johnson A."** (true whatever A-surname is approved); servants say "the
  Proprietor" and "Mrs. ___" as in Batch 02; Eleanor, Whitlock and Ashford call him "Johnson". If "John H." is
  meant to be his real given name, tell me and the register, the dossier and the canon can carry it.
- **Titles.** "Private Letter from Eleanor to Her Sister" (not "Eleanor Johnson", for the same reason). Document
  titles are shown without story names filled in, so they carry no surname.
- **The Industrialist** is named by the canon token in BV-024 (the dossier's subject) and BV-025 (as "the
  gentleman I afterward pointed out to Detective Callahan"), never as "the Industrialist".
- **Harris's further statement (BV-025)** was reconciled with his first (BV-018): there he was in the Main
  Corridor going for glasses (not "working in the south portion of the ballroom" at the time), the door was
  shut and he "could not make out what was said", and the man went off toward the Grand Hall. The new statement
  keeps all of that and adds that the words were said *when the door opened*, from the doorway.
- **Alice Turner (BV-023).** The drafts' "service passage outside the dining room" is the **Service Hall**, and
  the "adjoining room" the **Dining Room** (they adjoin on BV-005). At half past ten dinner had been cleared
  (kitchen book, 9:24) and the Evening Reception had not begun (11:30). She knows the couple by their voices;
  she does not see them. Age 22 is new.
- **The same words twice.** Mrs. ___ (BV-023, 10:30, Dining Room) and the gentleman (BV-025, before the toast,
  Proprietor's Office) both say "You are not going to get away with this." — kept exactly, as briefed.
- **Hotel Vendome (BV-021).** A real Boston hotel (Commonwealth Avenue at Dartmouth Street); its clerks' initials
  and Room 316 are invented. Owner revision: the sheet is headed only "Selected Entries, April 1925 to October
  1926". It does not say who copied the entries, for whom or when: there is no police request, no Callahan, no
  certificate and no clerk's note (the brief's note and November 6 certification were removed). The names in it
  (his full name, "J. A.", "Mr. Johnson A.") are the only link to the Proprietor. 39 evenings from Apr. 16,
  1925 to Oct. 21, 1926, mostly Thursdays, all between 7 and midnight, one room, no overnight stay. "Supper for
  two sent up" (four times) and "Flowers sent up" (once) suggest company without naming it. No visit on
  Oct. 24, 1926 (the day of the meeting at The Black Veil) and none after Oct. 21.
- **BV-026 — The Black Veil: Record of a Private Meeting.** Owner revisions: the meeting took place at The
  Black Veil, not at the hotel, and the record is a small worn card. It is a slip from the house's **Private
  Rooms** appointment book for Sunday, October 24, 1926: printed black and gold like the programme (BV-003),
  with the house name, fan and address (118 Northern Avenue), a torn counterfoil edge, the particulars
  handwritten, a red "PAID" stamp, and wear (a fold, rubbed corners, cup rings). Classified **BLACK VEIL
  CONFIDENTIAL** like the house's other registers. The approved particulars are kept ("Approx." for
  "Approximately"), with "Parlour No. 3" replaced by **Room: Library** (a room on the BV-005 plan, next to the
  Proprietor's Office; choose another if you prefer). The clerk's note is the slip's *Remarks*, unsigned, so it
  names no member of staff. The slip number (**No. 417**) is invented. Nothing on it is certified or refers to
  the police.
- **Whitlock's letter (BV-027)** has no addressee (as drafted), so it reads as a letter never sent; it is dated
  **Oct. 27th, 1925** (the brief gave only October 1925) on plain folded paper, with one word struck out
  ("threats", replaced by "insinuations"). It says "the jewels", not "the necklace", which was commissioned
  only in August 1926 (BV-016).
- **Ashford's letter (BV-028)** is on his firm's paper, matching his bill in BV-016 (Ashford & Company, 46 Winter
  Street), dated Oct. 30, 1926 — the day the bill was paid. "Private" at the head and "Charles Whitlock, Esq." at
  the foot are additions; the text is the draft's.
- **Eleanor's letter (BV-022)** — Monday, October 12th, 1925, on her own monogrammed notepaper (initial E).
  "anymore" → "any more" (period spelling). No address or sister's name, so nothing new is introduced.
- **The dossier (BV-024)** is the first **BLACK VEIL HIGHLY CONFIDENTIAL** document. It carries the house name
  and the Proprietor's device (the B V and fan from BV-020); the body is the draft's, typed. Owner revisions:
  the "Highly Confidential" marking under the heading was removed (the classification appears once, at the
  foot), and the draft's closing line "Prepared for the private files of John H. Johnson" was dropped, since he
  would not write that of his own file.
- **Hands.** Three new handwriting fonts, one per writer: La Belle Aurore (Eleanor), Homemade Apple (Whitlock)
  and Mr De Haviland (Ashford; replaced Petit Formal Script at the owner's request). Credits in
  `src/app/fonts/FONTS.md`.

## Batch 01 changes made for Batch 02 (the supplemental investigation)

- **BV-007** Moreau's fee is now **$720** (was $85, as in the original spec).
- **BV-008** adds "The Proprietor's Glass": his own glass, engraved with the Proprietor's device and kept
  apart from the house glass; the Butler obtains it from the Kitchen at a quarter before twelve, fills it at
  the Principal Refreshment Bar from a fresh bottle, and carries it himself to the Proprietor and Mrs. ___
  together. All 25 temporary assignments are unchanged.
- **BV-009** The supplied print is unchanged. At that scale the device on the glass cannot be read, so
  nothing was painted in. The description no longer says the couple are "masked" (the print shows them
  unmasked). The illustrated stand-in, shown only if the print is removed, now has a faint mark on his glass.
- An existing database picks these up with `npm run db:seed -- --refresh-content` (new rows are added by plain
  `npm run db:seed`).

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
  threshold. **Set the Industrialist's name before any office can finish Restoration II** — earlier than before,
  because the supplemental investigation (BV-014, BV-018) is now Batch 02 — or it will release showing the
  placeholder. To hold a batch instead, link it to no stage or hold it per office in Admin → Regional Releases.
- **Batch 04** (the 1924 collection, BV-010 … 013) is linked to Restoration IV and releases to an office at that
  stage's threshold. The Banker and his brother's names in BV-010 are still provisional (see above): settle them
  before any office can finish Restoration IV.
- **Demo (black-veil):** the demo is at program week 3, so Batches 01–03 are already released to every office
  Restorations I–II are closed (shown Complete) and III is open. Until the Industrialist's name is set, BV-014,
  BV-018, BV-024 and BV-025 show the placeholder. The 1924 documents (Batch 04) are not yet released in the demo.
- **Batches 05–10.** Shells exist (withheld everywhere). Batches 05–08 are linked to Restorations V–VIII;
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

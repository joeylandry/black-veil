# Batch 03 — assessment and research notes

> Written when the supplemental investigation (BV-014 … BV-020) was Batch 03. It is now **Batch 02**; the 1924
> collection it refers to as Batch 02 is held in the evidence reserve (see `docs/OWNER-REVIEW.md`).

Internal working notes for the 1926 supplemental investigation (BV-014 … BV-020). Not participant content.

## 1. Assessment of the existing project

- **Repository.** The working repository is `joeylandry/LEAP` (the LEAP build of The Black Veil); the older
  `black-veil` repository was not in scope for this session and was not consulted. The Boston setting
  (118 Northern Avenue) is already established; no Manchester material exists in the 1926 content.
- **Framework.** Next.js 16 (App Router), React 19, TypeScript, Postgres with row-level security, Drizzle.
  Local preview runs on embedded Postgres (PGlite).
- **Evidence model.** `evidence_items` rows (code, title, docType, batch, renderer, JSON content,
  classification, prepared date) seeded from `src/content/batch-0N/documents.ts`. Unreleased evidence is
  invisible at the database level. Ten batch shells exist; Batch 01 = BV-001…009 (1926 murder),
  Batch 02 = BV-010…013 (1924 club). Batch 03 is the next shell, so the supplemental packet goes there.
- **Display.** Two methods are in use. Batch 01 is structured content rendered as HTML by
  `src/components/documents/renderers.tsx` (server components; text selectable; zoom/fit viewer; story-name
  tokens such as `{{victim}}` filled at display time from the canon in Admin → Settings). Batch 02 is
  typeset to PDF + JPG by a Playwright build and shown as images.
- **Choice for Batch 03.** Structured HTML, like Batch 01: the documents name Johnson and Eleanor, whose
  surname is still a placeholder, so they must take the canon at display time (a pre-built image could not);
  text stays selectable and sharp at every zoom; no new build step. Added renderers: `police-letter`,
  `statement`, `papers` (multi-sheet: bills, cash-book folio, kitchen book, statement) and
  `property-register`. BV-019 reuses the existing `medical-report` renderer so it matches BV-002.
- **Existing designs reused.** The police (BV-001) and medical (BV-002) treatments set the official look;
  BV-019 shares BV-002's letterhead exactly. The photograph (BV-009) shows a "B V" banner over a fan;
  the Proprietor's device on Johnson's glass is drawn from that same monogram and fan, inside an oval.
  The 1924 invitation emblem was not used (it belongs to the earlier house).
- **Canon found.** Spec (`docs/Black_Veil_Full_Claude_Code_Build_Prompt.md`): the Industrialist's name is
  "provisional … seaport-themed if later finalized" — not decided. A story-canon field was added for it
  (Admin → Settings → Story names), printing `[Industrialist — name TBD]` until set.

## 2. Research — what was consulted

Direct fetches of the Burns Library finding aids (findingaids.bc.edu), the NIST/NBS *Commercial Standards
Monthly* PDF (nvlpubs.nist.gov) and the Google Books annual report were **blocked by this environment's
network policy**; those pages were not read. What follows comes from web-search result summaries and from
general knowledge, labelled accordingly.

| Topic | Source | What it gave | Status |
| --- | --- | --- | --- |
| Boston police records | Search summary of the BC Burns Library finding aid for the Albert E. Ellis Boston Police Records (1925–1935): logbooks, arrest cards, negatives, **statements**, postcard; Ellis a downtown traffic patrolman | Statements existed as a distinct record type in this period | Verified (summary) |
| Boston police organisation | Search summaries (Boston.gov brief history; whenandwhereinboston.org) | Headquarters moved to Berkeley Street in 1926; a "Homicide Squad" at Headquarters, headed by an *Inspector*; a police stenographer attending murder scenes; "Lieutenant Detective" rank in use | Partly verified (secondary sources); exact HQ move month not established, so documents say only "Police Headquarters" |
| Police reporting style | General knowledge of American municipal police correspondence ("Sir:—", "I respectfully report", "Respectfully submitted") | Letter form of BV-014 | Reconstruction |
| Massachusetts medical examiners | Search summaries (Hektoen International; current G.L. c.38) | Coroners abolished in Massachusetts in 1877 in favour of appointed medical examiners; ME or DA may order an autopsy today | Verified (1877). The 1920s rule that an autopsy needed the District Attorney's written authority is from recollection of the 1921 General Laws c.38 — **not verified this session**; used as a restrained one-line field in BV-019 |
| 1920s toxicology | Search summaries (Harvard Medical School chemists — e.g. Prof. Edward S. Wood — examining organs in earlier Massachusetts cases; Joseph T. Walker founding the state crime laboratory only in 1934) | Analysis was done by a chemist on sealed organ specimens; no state crime lab existed in 1926 | Verified (summary). BV-019 says only "delivered to the chemist" and "found in"; no methods named |
| Commercial forms | Search summaries (Wikipedia "Billhead"; Kaplan Collection; Historic New England billheads of Boston firms, 1920) | Billhead conventions: firm name/address, bill number, "Bought of", printed terms, ruled date/particulars/dollars-cents columns, handwritten entries, receipt | Verified (summary). NIST 1920s forms-standardisation paper not read |
| Household / kitchen books | General knowledge of household day-books and kitchen books | Compact chronological page, times, initials | Reconstruction |

No archival text was copied; nothing in the documents quotes a real record.

## 3. Decisions the research informed

- **BV-014** is a typed letter to the Chief Inspector, not a second "Report of Occurrence" form: a
  supplementary report reads as correspondence. A violet received-stamp and one pencilled filing note.
- **Statements** are typed (a stenographer's transcript), first person, plain words, with a short
  particulars block, an attestation, the witness's signature and the detective as witness.
- **BV-019** limits itself to what a 1926 examiner and chemist could say: gross autopsy findings, sealed
  specimens, "Vesperine was found", "not found in the sample of wine", and that the result says nothing about
  the glass. No quantities, no instruments, no method of administration, no responsibility.
- **BV-016** uses two different tradesmen's billheads (a jeweler's engraved letterhead; a theatrical mask
  maker's) and a folio of the house cash book, with entries in ink. Masks at $7.20 each — dear for 1926 (a
  shop mask cost cents) but plausible for hand-made silk-velvet work.
- **Kitchen book** in ink, exact times, initials of the person making each entry (W.B., A.T.).
- **Property register** is a printed police form filled in by hand, with a pen sketch of the mark on the
  glass — period practice for describing marks, and the place the device is shown legibly.
- The glass is called "Johnson's glass" by the household, as briefed, and "the Proprietor's glass" in
  formal papers.

## 4. Reconstruction, not verified practice

Form titles ("Record of Property Taken"), the "Chief Inspector's Office" stamp, the Homicide Squad
routing, the ME's distribution line, the jeweler's and mask maker's addresses (46 Winter Street; 9 Boylston
Place — real streets, invented numbers and firms), bill and folio numbers, and the ages of Cole (26) and
Harris (31) are period-plausible inventions.

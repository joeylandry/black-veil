# THE BLACK VEIL
## Full Claude Code Build Prompt
### Fidelity LEAP Investigative Initiative · Desktop-first production application

> **Give Claude Code this entire document as the implementation brief. Also provide the six UI reference images in the accompanying `Black_Veil_UI_Mockups` folder.** The latest direct decisions in this brief take precedence over any older prompt, mockup, screenshot, or repository copy that conflicts with them.

---

# 1. Your role and the required outcome

Act as the senior product engineer, full-stack architect, product designer, and implementation lead for **The Black Veil — Fidelity LEAP Investigative Initiative**.

Build the real, working web application in the existing GitHub repository. This is not a request for another concept, static prototype, or collection of disconnected mockups.

The application supports a ten-stage technical learning experience wrapped in a fictional 1926 murder mystery. Fidelity LEAP is the real-world program; The Black Veil is the fictional investigative world used to make the technical experience engaging. Participants are Fidelity LEAP participants, not literal 1920s investigators.

Your first job is to inspect the existing repository and deployment. Reuse and improve what is already there. Do not delete or rebuild working functionality without a clear reason.

## Non-negotiable working approach

1. Inspect the repository, current app, routes, components, styles, assets, database, authentication, environment variables, and deployment configuration before changing anything.
2. Identify what is already implemented and what is missing. Preserve useful work.
3. Build in deliberate phases, but continue beyond planning. Do not stop after writing an architecture proposal.
4. Do not ask the owner to decide routine design or engineering details. Make sensible choices consistent with this brief.
5. Do not invent Fidelity/Neueda technical curriculum, scoring formulas, finale mechanics, story facts, or evidence that have not been approved.
6. Where information is intentionally pending, build a configurable data-driven structure and mark the content as pending in the admin experience. Do not fill gaps with fake content.
7. Keep the participant experience polished, simple, and usable. Avoid a “vibe-coded” interface full of decorative cards, tiny labels, microcopy, badges, and unnecessary widgets.
8. The six reference images are design references, not pixel-perfect instructions. Apply the written corrections in this prompt wherever an image conflicts with the written specification.
9. The location label must be displayed immediately beside the profile/avatar control in the top-right header area on every authenticated screen. It is fixed text, not a dropdown and not an editable selector.
10. Do not include the earlier PDF master prompt as a required input. This document replaces it. Use this prompt and the six final UI reference images.

---

# 2. Program context

The initiative is expected to include approximately 240 Fidelity LEAP participants across four offices, approximately 60 participants per office:

- Merrimack, New Hampshire
- Westlake, Texas
- Raleigh, North Carolina
- Ireland

The program is expected to begin the week of January 11, 2027, and run for ten stages across approximately ten weeks. The first nine stages combine individual technical challenges with serialized mystery evidence. The tenth stage is intended to culminate in an in-person investigation/finale.

The exact technical curriculum is being coordinated with Fidelity/Neueda. GitHub, Jenkins, Docker, and Kafka have been discussed as possible technologies, but the full sequence, challenge descriptions, task content, and scoring have not been finalized. Do not treat every technology shown in a visual mockup as an approved assignment.

## Language and terminology

- The initiative's real-world program name is **Fidelity LEAP Investigative Initiative**.
- The fictional experience is **The Black Veil**.
- The main navigation label is **Restoration Bench**, not “Simulations.”
- The evidence archive is organized by **release batches**, not by weeks.
- Avoid displaying “Week 01,” “Week 02,” etc. anywhere in the participant-facing interface. The program may retain internal schedule/stage metadata for administration, but participant-facing labels should use restoration-stage names and batch names.
- The right-side progress panel on Home is called **Restoration Bench**.
- The official evidence collection is **Evidence Archive**.
- The participant's private workspace is **My Investigation**.
- The competitive view is **Leaderboards**.
- Do not show a separate participant-facing “People Index.”
- Do not create separate top-level navigation pages for Theory or Timeline.
- Do not build the Final Investigation page yet. Leave an intentional placeholder/route only if needed for navigation or future configuration; do not invent the finale experience.

---

# 3. Technical approach and deployment

Inspect the existing repository first. The project has previously used Next.js, TypeScript, Tailwind, and Vercel. Reuse the existing stack if it is sound.

If there is no suitable backend architecture, use:

- Next.js App Router
- TypeScript
- Existing styling system or Tailwind CSS
- Supabase PostgreSQL
- Supabase Auth with passwordless email sign-in
- Supabase Row Level Security (RLS)
- Vercel deployment
- Zod or equivalent server-side validation

Use checked-in SQL migrations. Provide an `.env.example` containing variable names only. Keep service-role credentials server-side. Never expose privileged credentials in browser bundles.

Before completion:
- Ensure the app runs locally.
- Add setup instructions.
- Add database migration and seed instructions.
- Add Vercel deployment instructions.
- Explain any required owner-side setup such as creating a Supabase project, configuring email delivery, and setting environment variables.
- Do not claim deployment is complete unless it has actually been deployed and verified.

---

# 4. Visual system and global application shell

## Design direction

Use the visual identity shown in the provided references:

- Deep navy and charcoal/near-black surfaces.
- Warm muted gold/antique brass for primary highlights and active navigation.
- Warm ivory/cream typography.
- Restrained green for genuine active/in-progress/success states only.
- Fine, subtle borders; limited shadows.
- Strong typographic hierarchy.
- A refined combination of clean application sans-serif typography and restrained editorial/serif display headings.
- Archival imagery and 1920s atmosphere used as context, not as decoration on every component.

This is a professional Fidelity LEAP application with a fictional investigative world. It should feel premium, focused, and coherent—not like a game dashboard overloaded with badges.

Avoid:
- Excessive micro-labels and explanatory captions.
- Repeating the same status or progress in multiple cards.
- Decorative badges on every item.
- Overuse of icons.
- Unnecessary gradients, neon, or animated effects.
- Too many nested panels.
- Tiny text.
- Fake loading animations or invented live activity.
- Dense blocks of marketing copy.
- Unnecessary statistics.

Use real data for every count, score, status, and progress bar. Never hardcode illustrative mockup values into production UI.

## Desktop-first

Desktop/laptop is the primary target because participants will primarily use computers. Build responsive behavior for smaller screens, but optimize the desktop layout first.

## Authenticated shell

Use a persistent left sidebar and a top header.

Left sidebar navigation, in this order:

1. Home
2. Restoration Bench
3. Evidence Archive
4. My Investigation
5. Leaderboards

Do not add “Simulations,” “Case Files,” “People Index,” “Theory,” or “Timeline” as separate main-navigation items.

Brand block in the sidebar:
- THE BLACK VEIL
- FIDELITY LEAP INVESTIGATIVE INITIATIVE

Top header:
- Left: **Fidelity LEAP Investigative Initiative**
- Right: assigned office/location label immediately beside the profile/avatar control.
- The location is static, such as “Merrimack, NH,” and must not have a dropdown, chevron, or interaction to change it.
- Profile/avatar control at the far right with profile/sign-out options as appropriate.

The location is assigned from the regional access code during registration. Participants cannot change their region.

The header location/avatar grouping should be consistent on every authenticated page. The mockup images sometimes place the location too far away from the avatar; the written instruction here overrides those images.

---

# 5. Registration and sign-in

The sign-in and registration screen should retain the Fidelity LEAP Investigative Initiative identity and the dark archival visual language. Keep the form straightforward and professional.

## New participant registration

Fields:
- Regional access code
- Full name
- Personal email address
- Continue button
- “Already registered? Sign in” link

Flow:
1. Participant enters the regional code, name, and personal email.
2. The server validates the code.
3. The code maps to one of the four offices.
4. The application assigns the region automatically.
5. Do not show a region selector or dropdown.
6. Create a pending registration.
7. Send a Supabase passwordless magic link or one-time email verification.
8. After successful verification, activate the profile and assigned region.
9. Redirect to Home.

## Returning participant sign-in

- Email address only.
- Send a secure passwordless sign-in link.
- No regional access code required again.
- No password required unless a technical limitation makes passwordless auth impractical; if so, explain the reason before changing the flow.

## Regional access code administration

- Initially support one configurable code per region, with the ability to support multiple active codes if useful.
- Store only a secure hash of each code, never plaintext.
- Validate server-side.
- Rate-limit attempts.
- Allow Game Masters to create, rotate, deactivate, and revoke codes.
- Show a code only once at creation.
- Region changes require an authorized Game Master action and audit log.
- A participant cannot self-change their region.

Collect only information needed for program operation: name, personal email, assigned region, auth/verification status, and timestamps.

---

# 6. Home page

Use the annotated homepage reference as the starting visual reference, but interpret the red strike-through marks as explicit requests to remove those elements. The red marks themselves must not appear in the application.

## Branding and heading

At the top of the page, use the initiative name **Fidelity LEAP Investigative Initiative** in the global header.

Do not use “Investigation HQ” as the page heading.

Do not use the large slogan “The truth is buried in the records.” Remove the vertical gold line that appeared beside the original hero heading.

The hero should be simple and atmospheric. Suggested copy:

> **The Black Veil**
>
> A classified archive from the 1926 Black Veil has been rediscovered beneath the new Fidelity headquarters. We need your help to restore the archives, recover the missing records, and uncover the truth behind the incident.

Polish the copy if needed, but preserve this meaning. Do not add multiple competing headlines or too much text.

Keep the cinematic waterfront/industrial building imagery and the navy/gold visual language from the reference.

## Current Restoration

Below the hero, show a concise card for the currently active restoration:
- Label: **Current Restoration**
- Restoration title, e.g. “GitHub Restoration” only if approved as the active stage.
- Status such as Not Started, In Progress, or Complete.
- One clear action to open/continue the restoration.
- Do not call it “Current Week.”
- Do not use “Week 01 — GitHub.”

Restoration titles and stages must be data-driven and configurable. Do not hardcode future curriculum.

## Overall Archive Restoration progress

Below the hero, include one full-width progress bar labelled **Archive Restoration**.

- It represents overall restoration progress across the entire program.
- It is calculated from actual game/program data.
- Do not show separate “Evidence Released” and “Week in Progress” bars.
- Do not duplicate progress in multiple locations.
- If the exact scoring/progress model has not been configured, show a truthful pending state rather than a fabricated percentage.

## Restoration Bench sidebar on Home

The right side of Home contains a persistent **Restoration Bench** panel showing the restoration stages and their current loading/restoration state.

- Show the ten stages in a vertical list.
- Do not use “Week” or week numbers.
- Use stage names, which are data-driven.
- Show the active stage clearly.
- Future stages can show restrained states such as “Queued” or “Awaiting restoration.”
- Where appropriate, use a subtle uploading/processing indication to support the fiction of restoring a historical archive.
- Do not show fake progress or animate progress unless backed by real data.
- The sidebar should feel like a restoration pipeline, not a generic list of assignments.
- The Home page’s right-hand Restoration Bench is a summary; the full Restoration Bench page provides more detail.

## Latest Released Evidence

Retain the **Latest Released Evidence** section at the bottom of Home.
- Show the most recently released official evidence items.
- Use real released evidence and thumbnails.
- Each item opens its document viewer.
- Include a link to Evidence Archive.
- Do not show unreleased evidence.

---

# 7. Restoration Bench page

The main navigation label is **Restoration Bench**. This page is the detailed extension of the Restoration Bench sidebar on Home.

## Layout

- Keep the global sidebar and header.
- Use a page title: **Restoration Bench**.
- A restrained description can explain that the digital archive is being restored through technical restoration activities.
- A cinematic waterfront banner may be used, consistent with the reference.
- Main content is a two-column layout:
  - Left: vertical restoration-stage queue/timeline.
  - Right: details for the selected/current restoration.

## Left restoration queue

- Display the ten restoration stages vertically.
- Use concise stage names and status only.
- Do not repeat long descriptions, objectives, deliverables, and progress subtitles beneath each item.
- The active stage can show its progress bar.
- Other stages can show concise states such as Up Next, Queued, or Awaiting Restoration.
- Avoid redundant labels.

## Right detail panel

For the selected restoration, show:
- Current Restoration label.
- Restoration title.
- One concise description.
- One progress bar, driven by real data.
- One primary action such as Continue Restoration / Begin Restoration / Review Results, depending on actual state.

Do not add repetitive Objective, Deliverable, Summary, and Progress cards that say the same thing in different words.

## Curriculum integration

The exact Fidelity/Neueda curriculum is pending. Build the stage list and detail content from database/configuration so authorized admins can populate it later. Do not invent technical challenges. GitHub, Jenkins, Docker, Kafka have been mentioned as possible examples only; do not treat all of them as approved stage assignments unless the owner confirms.

The ten stages may be associated with internal schedule/week metadata for administration, but the participant UI must not display “Week 01,” “Week 02,” etc.

---

# 8. Evidence Archive

This page is the official archive of released evidence. It should feel like browsing a growing document collection.

## Core design

Use the final Evidence Archive reference image with the simplified horizontal batch tabs. The last refinement is important: the batch navigation must look like actual tabs, not a row of individual buttons/cards.

## Default view and batch tabs

- Default to **All Documents**.
- Display **All Documents** followed by **Batch 01** through **Batch 10** in one horizontal row on desktop.
- All ten batch tabs should fit across the available width.
- Use a simple tab treatment: text, restrained separators/spacing, and a gold underline for the selected tab.
- Do not create separate boxed cards or large pills for each batch.
- Do not display “Released” or “In Progress” badges on each batch tab.
- For a batch that is not yet available, show only a subtle “Uploading…” indicator/state where appropriate.
- Do not reveal the number of documents in locked/unreleased batches.
- Do not expose unreleased evidence names, counts, thumbnails, IDs, or metadata.
- If a batch is unreleased, clicking it should either show a restrained locked/uploading state or remain unavailable without leaking content.

## Search, filters, and view mode

Below the tabs:
- Search the archive.
- Filter by document type.
- Sort by date released or title.
- Toggle between Grid and List views.

Grid is the default view. List view must be fully usable and accessible.

## Document results

- Default list is all official restored/released documents accessible to the participant.
- The count is calculated from actual released documents.
- Use document thumbnails that accurately reflect the real artifact.
- Each item displays title, evidence ID, and a concise document-type label.
- Do not invent extra evidence just to fill the grid.
- Clicking opens a dedicated document viewer.
- Provide a clear “Add to Case File” action from the viewer and/or document actions.

## Batch model

Evidence is assigned to release batches, not weeks, in the participant UI.
Each evidence record should have:
- Stable ID
- Title
- Artifact/document type
- Batch assignment
- File or rendered content
- Thumbnail/preview where appropriate
- Created/prepared date if relevant
- Release state
- Region-specific release state
- Classification/provenance metadata where relevant

Release visibility must be enforced server-side. Never send unreleased evidence payloads to the client and merely hide them in the UI.

---

# 9. My Investigation — private participant workspace

This page has been refined through several iterations. Follow the latest layout and behavior below; do not revert to the earlier overloaded mockup.

## Purpose

My Investigation is a private workspace where each participant organizes official evidence and records their own thoughts. It is not a shared regional workspace and it does not tell participants what to think.

The workflow is:

1. Create a folder.
2. Open that folder.
3. Add official evidence from the evidence tray or by searching the archive.
4. Create notes inside that folder.
5. Clone an evidence reference when the same document belongs in more than one folder.
6. Revisit and organize the material as the investigation develops.

## Three-column layout

### Left column — Case Folders

Show:
- Heading: **Case Folders**
- Create-folder (+) button.
- Optional folder search if there are many folders.
- Participant-created folders in a simple list/tree.
- Folder names and optional item counts based on real contents.
- Folder actions: rename, move/reorder, delete (with confirmation), and nesting if supported.

Participants name folders freely. Examples could be:
- The Banker
- The Maid
- The Masquerade
- Events & Timeline
- My Theory

These are examples only. Do not prepopulate suspect folders or imply that those are the correct investigative categories. Start with an empty state and let the participant create folders.

### Center column — Selected folder

The center column shows the selected folder.

At the top:
- Folder icon and folder name.
- Optional concise item count.
- Folder actions: rename, delete, and a simple overflow menu.
- Two tabs only: **Evidence** and **Notes**.
- Evidence tab selected by default.

Evidence tab:
- Shows only evidence saved in this folder.
- Grid/list toggle.
- Each evidence card uses its real document thumbnail, title, and evidence ID.
- Participant can open the saved document.
- Participant can remove the evidence reference from this folder without deleting the original archive item.
- Participant can drag items to reorder if useful, but do not make freeform canvas positioning the core interaction.

The folder's evidence area includes a clear drop target / empty-space tile for adding material. Near that drop target, provide a **+** button.

When the participant clicks the + button, show a small, focused menu with exactly these actions:
1. **Add Evidence…** — opens a searchable picker over official released archive evidence.
2. **Add Note** — creates a note directly inside the currently selected folder and switches to or reveals the Notes tab.

Do not create a separate Folder Notes panel at the bottom of the page. That was explicitly removed as redundant.

Notes tab:
- Notes belong to the currently selected folder.
- Notes are not global across the entire workspace.
- Show the notes list for that folder.
- Provide a New Note action.
- New notes can be titled and edited.
- A note may optionally be linked to one or more evidence references in that folder.
- Participants can edit, rename, delete, and search notes.
- Notes must persist and be private to the participant.

There are no separate global Theory and Timeline tabs. A participant can create folders called “My Theory” or “Timeline” and write notes in them. Do not build a separate theory graph or timeline engine at this stage.

### Right column — Add Evidence / Evidence Tray

The right column is a persistent searchable evidence tray, available while working in My Investigation.

At the top:
- Heading: **Add Evidence**
- Two simple tabs:
  - **All Evidence**
  - **My Clones**

All Evidence:
- Search released evidence.
- Filter by batch.
- Filter by document type.
- Show a compact list of evidence items with thumbnail, title, and ID.
- Only evidence released to the participant's region appears.
- Dragging an item from this list into the selected folder saves a reference in that folder.
- Each item should also have an explicit Add action for accessibility and users who do not want to drag and drop.

My Clones:
- Show the participant's cloned evidence references that are available to be placed into another folder.
- A clone is a participant-owned reference/copy in their workspace, not a duplicated official archive record.
- Cloning does not automatically add the item to a folder.
- The cloned reference remains in My Clones until the participant drags it into a folder or chooses Add to Folder.
- After it has been placed, it should no longer appear as an unplaced clone, unless the participant intentionally creates another clone.
- Keep the underlying official evidence item immutable.

## Drag and drop and cloning semantics

Support drag-and-drop from the right-hand tray into the currently selected folder's evidence area. Also support explicit Add actions, so the feature does not depend on drag-and-drop alone.

A participant may save the same official evidence into multiple folders:
- This is implemented as separate folder-to-evidence references, not duplicated file blobs.
- “Clone” means creating another reusable participant-owned reference to the same source evidence.
- Cloning must never duplicate or alter the canonical archive artifact.
- The UI should make it clear which folder the item will be added to.
- Prevent accidental duplicate references in the same folder unless duplicate placement is explicitly supported and explained.

## Privacy

All folders, notes, clone references, and folder-item relationships are private to the participant.
- Other participants cannot view them.
- Game Masters cannot routinely browse them.
- Admin access to private investigation content is not part of the normal admin console.
- RLS and server-side authorization must enforce this.

---

# 10. Leaderboards

The Leaderboards page has two major sections.

## A. Regional standings — office competition

At the top, show a clear **Current Global Leader** / leading office panel:
- Name of the office currently leading overall.
- Its current score/points or configured progress metric.
- Its lead over second place if calculable.
- The current leader must be derived from actual data, not manually selected.

Below or beside it, show the regional standings for all four offices:
- Merrimack, NH
- Westlake, TX
- Raleigh, NC
- Ireland

Show their current standing and the configured points/progress metric. Use simple, readable comparison bars only if the underlying metric supports them.

Do not fabricate scores, rankings, or point values. Until the scoring configuration is finalized, show a clear “Scoring configuration pending” state or use only a verified progress measure.

## B. Individual leaderboard

Show an individual ranking table with a toggle:
- **My Region** (default)
- **Global**

My Region shows participants in the signed-in user's assigned office.
Global shows all participants across the four offices.

The signed-in participant's own row should be highlighted so they can find their position. If they are outside the first ten rows, preserve a clear “Your Position” treatment or jump-to-me control. Do not silently omit them.

Use pagination or sensible virtualization if the list is long. Keep the table readable.

## Scoring and integrity

The final scoring formula is not yet approved. Build a configurable scoring system that can support:
- Technical challenge completion
- Challenge score/points
- Regional totals
- Individual totals
- Future finale results

But do not invent weights, points, bonuses, penalties, tie-breaks, or ranking logic. Do not populate the UI with sample scores as though real. Mockup scores and names are illustrative only.

---

# 11. Final Investigation — intentionally deferred

Do not build the Final Investigation participant experience yet. The owner explicitly wants to complete the main pages first and defer this page.

You may create a disabled navigation destination or a minimal “Coming later” placeholder only if the application shell requires it. Do not invent:
- Team formation
- Finale submissions
- Scoring or judging
- Team collaboration tools
- Finale narrative
- A final solution reveal

Keep the data model extensible for later.

---

# 12. Week 1 / Batch 01 story and evidence

The first evidence release is the **Masquerade Murder** collection. In the participant-facing interface, it should be presented as **Batch 01**, not “Week 01.”

The fictional setting is The Black Veil, a private waterfront establishment in Boston's Seaport district, on the evening of October 31, 1926, continuing past midnight into November 1, 1926.

Working venue address: **118 Northern Avenue, Boston, Massachusetts**. The street is real; the specific number/building is fictional for the story. Do not claim the venue historically existed.

## Story canon and continuity

The established backstory:
- The original Black Veil existed in 1924 under Cassie, its Proprietress.
- Kit was Keeper of Records and had access to the organization's finances, correspondence, membership records, and private dealings.
- Federal scrutiny led the original organization to plan a staged closure/disappearance using false identities and destinations.
- Cassie helped arrange those identities and destinations.
- Kit betrayed the organization, shot and ousted Cassie (who survived), and arranged assassinations that turned the staged disappearance into a real massacre.
- The original Black Veil closed in 1924.
- Kit later rebuilt/reopened a new Black Veil under his own control in 1925–26. The exclusive Inner Circle belongs to this new organization, not Cassie's original 1924 organization.
- Kit compiled compromising dossiers on Inner Circle members to control them.
- The 1926 masquerade is the setting for the murder.

**Important current character naming update:** In the later planning discussion, the 1926 victim/proprietor character was changed from Kit to **Johnson [surname TBD]**. Johnson is the 1926 Proprietor/victim in the current Batch 01 artifact specifications. Do not silently revert the 1926 victim to Kit. The 1924 Keeper of Records and betrayal backstory remains part of the historical mystery, but keep the distinction between the 1924 historical figure and the 1926 victim clear. If the exact relationship/name continuity is not fully encoded in the existing story data, isolate it in a single canonical story configuration and flag it for owner review rather than inventing a new explanation.

The owner requested Johnson's surname begin with A to reverse the initials of Abby Johnson (A.J. → J.A.). “Archer” was explicitly rejected. “Ainsworth” was suggested by the assistant but has not been explicitly approved. Therefore:
- Use **Johnson [A-surname TBD]** in the source-of-truth story configuration until confirmed.
- Use the same placeholder consistently in all draft artifacts and the UI.
- Eleanor uses the same surname.
- Do not treat Ainsworth as finalized canon without approval.

## Known 1926 roles and characters

Current names/roles from planning:
- Johnson [A-surname TBD] — Proprietor and victim.
- Eleanor [same surname TBD] — Johnson's wife.
- Cassie Castello — former Proprietress of the original 1924 Black Veil.
- Arthur Pembroke — Butler.
- Margaret Bell — Maid and housekeeper.
- Walter Briggs — Head Cook.
- Frederick Cole — Footman.
- George Mercer — Chauffeur.
- Samuel Price — Groundskeeper.
- Alice Turner — Kitchen Maid.
- Charles Whitlock — Right-Hand Man.
- Edmund Vale — Attorney attending under an assumed identity.
- Richard Ashford — Jeweler identity used by the Banker; he is an outside vendor/contractor, not a member or guest.
- Vincent Moreau — Mask Maker.
- The Industrialist — newer Inner Circle member; name remains provisional and should be seaport-themed if later finalized.
- The Banker — true identity; masquerade disguise is Richard Ashford, the Jeweler.
- The Maid and the Banker share a hidden connection through the Banker's deceased brother, who was the Maid's lover.
- The Wife is a credible red herring but is not part of the murder conspiracy.
- The Butler is a credible red herring but is not the killer.
- The Right-Hand Man is involved in a separate theft plan with the Banker, not the murder.
- The Industrialist privately confronts Johnson in Johnson's office; he is a credible red herring, not the killer.

## Underlying murder solution — GM-only, never reveal in participant-facing Batch 01 content

The established story direction:
- The Banker survived the 1924 betrayal.
- The Right-Hand Man secretly spared the Banker when ordered to kill him and falsified the report; Kit believed the Banker was dead.
- The Banker and Right-Hand Man later collaborated on a theft plan involving the necklace, intending to recover some wealth stolen by Kit.
- The Right-Hand Man believed the plan was theft only. He did not know the Banker intended murder.
- The Banker separately planned to kill the 1926 Proprietor/victim.
- The Maid knowingly participated in the murder plan. She had been secretly involved with the Banker's brother, who died as a consequence of the 1924 betrayal.
- The Maid had legitimate access to Eleanor's dressing preparations and jewelry and adjusted the necklace shortly before the toast.
- The necklace is connected to the fictional poisoning, but the precise mechanics remain intentionally unresolved and must not be invented in player-facing content.
- The Banker is the murder mastermind; the Maid is a knowing accomplice.
- The Butler routinely served the victim champagne and is not the killer.
- The Wife wore the necklace but did not know of the murder plan.
- The Industrialist confronted the victim in the private office but did not kill him.
- Cassie's attendance/assumed identity and exact involvement should not be revealed in Batch 01.
- The full 1924 betrayal, the Maid's lover relationship, the Banker's survival/identity, the Right-Hand Man's separate theft plan, and the murder solution must be withheld from the initial evidence release.

These are GM-only facts. Never put the solution in client bundles, player-facing descriptions, public metadata, evidence labels, search indexes, or participant APIs.

## Event timing

- Event date: October 31, 1926.
- Guests arrive for the masquerade in the evening.
- The toast occurs at 12:00 midnight as the evening crosses into November 1, 1926.
- Johnson collapses immediately after the midnight toast.
- Police/medical documentation is dated November 1, 1926.
- The exact time in the incident report can be approximately 12:18 AM as a working detail, but maintain consistency across all documents.
- Do not imply that champagne itself was confirmed poisoned. The Butler's champagne service is a red herring; early champagne examination is intended to be inconclusive.

## Batch 01 artifact inventory — nine artifacts

Create the following nine player-facing artifacts. The exact IDs, names, dates, names of officers/medical personnel, and document content should be maintained consistently. Do not add new artifacts to Batch 01 without approval.

1. **BV-001 — Police Incident Report**
2. **BV-002 — Preliminary Medical Examiner's Report**
3. **BV-003 — Masquerade Programme**
4. **BV-004 — Guest and Membership Registry**
5. **BV-005 — Black Veil Floor Plan**
6. **BV-006 — Register of Employees**
7. **BV-007 — Register of Special Engagements**
8. **BV-008 — Butler's Office: Masquerade Staff and Service Orders**
9. **BV-009 — Masquerade Photograph**

### BV-001 — Police Incident Report

- Period-appropriate Boston Police Department document.
- Heading: **Report of Occurrence**.
- Working report number: `1926-1101-041`.
- Date: November 1, 1926.
- Approximate time: 12:18 AM (working detail).
- Place: The Black Veil, 118 Northern Avenue, Boston, Massachusetts.
- Nature: Sudden Death.
- Deceased: Johnson [A-surname TBD].
- Reporting officer: Thomas J. Callahan (working name).
- Narrative: Event began the previous evening. Johnson collapsed immediately after the midnight toast, showed sudden distress and grasped his throat; assistance was rendered but he could not be revived.
- Police action: Secure premises; request names/statements from household staff, temporary service personnel, guests, and tradesmen; note champagne/refreshment arrangements for later examination; transfer the body to the Medical Examiner.
- Use period-appropriate headings such as “Particulars of Occurrence,” “Police Action,” and “Disposition.”
- Do not use modern report labels such as “Initial Observations.”
- Do not identify a culprit or classify anyone as a suspect.

### BV-002 — Preliminary Medical Examiner's Report

- Period-appropriate medical examiner letterhead.
- No Black Veil classification footer.
- Suffolk County, case `ME-1926-1101`.
- Decedent: Johnson [A-surname TBD].
- Received/examined November 1, 1926.
- Examiner: Dr. Henry W. Alden (working name).
- Findings consistent with exposure to a toxic substance and acute poisoning.
- Preliminary suspected cause: poisoning; specific agent pending laboratory examination.
- No suspect analysis or responsibility discussion.
- Do not include operational poison details.

### BV-003 — Masquerade Programme

- Elegant Art Deco printed programme.
- Classification: **BLACK VEIL INTERNAL**.
- Date: October 31, 1926.
- Working schedule:
  - 7:30 PM — Reception of Guests
  - 8:00 PM — Dinner
  - 9:00 PM — Music and Entertainment
  - 11:30 PM — Evening Reception
  - 12:00 Midnight — The Proprietor's Toast
  - Thereafter — Dancing and Reception
- Midnight toast time is fixed. Earlier times may be adjusted if necessary for continuity.
- Include a discreet period-appropriate confidentiality note. Suggested wording: “The company is reminded that the pleasures of the evening are best preserved in confidence. We trust our guests will honor the discretion of the house.” It may be polished while preserving the intent.

### BV-004 — Guest and Membership Registry

- Bound multi-page handwritten ledger.
- Classification **BLACK VEIL CONFIDENTIAL** on each page.
- Exactly 100 fictional entries divided into:
  - Register of Members
  - Register of Invited Guests
- Columns: Name, Business Association, Attendance.
- Include Johnson [A-surname TBD], Eleanor [same surname], Charles Whitlock, and Edmund Vale in their correct sections/attendance states.
- Use plausible fictional Boston elite names and businesses from sectors such as shipping, maritime trade, shipbuilding, banking, finance, marine insurance, railroads, manufacturing, import/export, newspapers, hotels, and property.
- No duplicate people.
- Exclude Richard Ashford/the Jeweler, permanent household staff, temporary service workers, and outside contractors.
- No suspect labels or plot explanations.
- The registry must not expose Cassie's assumed identity or the Banker's true identity.

### BV-005 — Black Veil Floor Plan

Create an actual period-appropriate architectural floor plan, not a box diagram. Show walls, doors, corridors, windows, stairs, entrances, and readable room labels.

Principal floor must include:
- Grand Hall/main entrance and reception
- Grand Ballroom/masquerade, toast, and collapse
- Dining Room
- Drawing Room
- Conservatory
- Principal refreshment bar
- Secondary refreshment station
- Butler's Pantry
- Kitchen
- Service Hall
- Library
- Proprietor's Office
- Main guest staircase
- Separate service staircase
- Front entrance
- Rear service entrance

Upper floor must include:
- Johnson and Eleanor's private suite
- Eleanor's dressing room
- Guest bedrooms
- Linen/storage room
- Staff corridor
- Staircase connections

Johnson's office is on the principal floor near the Library and main corridor. The Industrialist's confrontation with Johnson occurs there. Do not mark the office as suspicious.

Guest and staff circulation should be distinct. The rear service entrance, kitchen, pantry, bars, and ballroom must have a coherent staff route. The Maid must have plausible access to Eleanor's dressing room and suite.

Design the floor plan and staffing assignments together from one canonical room list. Keep room names consistent across every artifact.

### BV-006 — Register of Employees

- Formal Black Veil organizational record.
- Classification **BLACK VEIL CONFIDENTIAL**.
- Four columns: Name, Appointment, Annual Salary, Duties.
- Use period-appropriate duty language, not modern HR language.
- Employees and working annual salaries:
  - Arthur Pembroke — Butler — $1,800.
  - Margaret Bell — Maid — $900.
  - Walter Briggs — Head Cook — $1,200.
  - Frederick Cole — Footman — $720.
  - George Mercer — Chauffeur — $1,000.
  - Samuel Price — Groundskeeper — $600.
  - Alice Turner — Kitchen Maid — $480.
- Margaret Bell is also the housekeeper. Do not create a separate Housekeeper role.
- Her duties include chambers, domestic arrangements, the Mistress's toilette and wardrobe, linen, laundry, and general order of household rooms.
- The Butler directs household servants, oversees table and refreshment service, attends personally to the Proprietor, and oversees entertainments.

### BV-007 — Register of Special Engagements

- Black Veil organizational record.
- Classification **BLACK VEIL CONFIDENTIAL**.
- Columns: Contractor, Final Engagement, Occupation, Agreed Fee.
- Order the entries naturally by prominence to the masquerade; do not place the Jeweler first:
  1. Vincent Moreau — Design and supply of masquerade masks — Mask Maker — $85.
  2. Albert Fontaine — Musical direction and engagement of musicians — Bandleader — $125.
  3. Joseph Carver — Piano performance — Musician — $35.
  4. Thomas Bellamy — Violin performance — Musician — $30.
  5. Edward Shaw — Clarinet performance — Musician — $30.
  6. William Doyle — Double bass performance — Musician — $30.
  7. Charles Whitcomb — Floral arrangements and decorations — Florist — $110.
  8. Henry Foster — Official event photography — Photographer — $65.
  9. Richard Ashford — Exhibition and display of fine jewelry — Jeweler — $150.
- Richard Ashford is the Banker's assumed identity. Do not reveal this on the artifact.
- The Right-Hand Man maintains this register, but do not reveal that on the player-facing artifact.

### BV-008 — Butler's Office: Masquerade Staff and Service Orders

- Concise practical working sheet from the Butler's Office.
- Prepared before the event; not a retrospective report.
- No long introduction or conclusion.
- Ordinary household operational paperwork; no Black Veil classification footer.
- Exactly 25 temporary service personnel, all under the Butler's direction and not independent contractors:
  1. Robert Hayes — Head Server — General direction of serving staff.
  2. James Porter — Server — Grand Ballroom, North.
  3. William Harris — Server — Grand Ballroom, South.
  4. Daniel Brooks — Server — Grand Ballroom, East.
  5. Frank Miller — Server — Grand Ballroom, West.
  6. Albert Reed — Server — Grand Hall.
  7. Charles Evans — Server — Drawing Room.
  8. Henry Collins — Server — Dining Room.
  9. George Bennett — Server — Conservatory.
  10. Samuel Ward — Server — Reception and entrance.
  11. Thomas Perry — Server — General tray service.
  12. Edward Russell — Server — General tray service.
  13. Walter James — Server — General tray service.
  14. Joseph Clark — Server — Glassware and replenishment.
  15. Arthur Lewis — Server — Glassware and replenishment.
  16. Richard Moore — Bartender — Principal refreshment bar.
  17. Peter Walsh — Bartender — Secondary refreshment station.
  18. David Young — Bar Assistant — Principal bar.
  19. Charles Hill — Bar Assistant — Secondary bar.
  20. Frederick King — Server — Midnight toast service.
  21. Benjamin Scott — Server — Midnight toast service.
  22. John Adams — Server — Dining Room.
  23. William Grant — Server — Dining Room.
  24. Albert Turner — Server — Guest refreshments.
  25. Edward Morris — Server — Guest refreshments.
- Include compact service responsibilities:
  - Arthur Pembroke — Proprietor's personal champagne service and overall supervision.
  - Frederick Cole — general champagne service.
  - Richard Moore — principal bar.
  - Peter Walsh — secondary bar.
  - David Young — principal bar supplies/preparation.
  - Charles Hill — secondary bar glassware/replenishment.
  - Frederick King and Benjamin Scott — midnight toast service.
- Butler's personal champagne service is normal. Do not imply that champagne was poisoned or that the Butler is guilty.

### BV-009 — Masquerade Photograph

- Ordinary black-and-white event photograph.
- No Black Veil classification footer.
- Show only Johnson [A-surname TBD] and Eleanor [same surname].
- Johnson is holding a champagne glass.
- Eleanor's necklace is visible.
- Taken shortly before the midnight toast.
- Do not show the Maid, the necklace adjustment, or any other people.
- Reverse inscription: “The Black Veil Masquerade — October 31, 1926.”

## Classification rules

Classification is printed inside the fictional original document, not as a modern website badge.

Use only:
- BLACK VEIL INTERNAL
- BLACK VEIL CONFIDENTIAL
- BLACK VEIL HIGHLY CONFIDENTIAL

Apply classification only to documents produced by or belonging to the Black Veil organization. The police report, medical examiner report, ordinary photograph, and Butler's Office operational sheet do not receive a Black Veil classification footer. Do not classify every document merely because it mentions the organization.

## Batch 01 release

- The nine artifacts above are the initial player-facing evidence set.
- Release them together as **Batch 01** when the regional release rule is met or an authorized Game Master manually releases the batch.
- Do not show the full set to participants before release.
- Keep the underlying GM solution and later evidence out of Batch 01.

---

# 13. Evidence document design and viewer

The documents are central to the experience. They must look like credible 1920s records, not modern UI mockups pretending to be documents.

Requirements:
- Each artifact has its own visual treatment appropriate to its document type.
- Use period typography and layouts inside the document only.
- Application chrome remains modern and consistent.
- Use readable, legible text. Do not create fake handwriting that is impossible to read.
- Use restrained paper aging. Avoid excessive stains, tears, burns, or decorative clutter.
- Tables and ledgers should be legible and consistent.
- Architectural plans should be clear and spatially coherent.
- The viewer should support fit-to-screen and zoom.
- Provide next/previous document navigation where useful.
- Provide Add to Case File from the viewer.
- Display the evidence ID and title in the application chrome, not as an intrusive modern overlay on the document itself.
- Preserve document provenance and classification.
- Ensure all names, dates, addresses, room names, fees, staff assignments, and event times agree across artifacts.

Before finalizing Batch 01, run a continuity check across all nine artifacts. Do not allow contradictory names, room labels, event times, job roles, or service assignments.

---

# 14. Regional release mechanics

Each office progresses independently.

Working threshold:
- 80% of eligible/registered participants in that region complete the relevant technical restoration.
- The threshold is configurable by Game Master.
- When the threshold is met, the associated evidence batch is released to everyone in that region, including participants who did not personally complete the technical activity.
- A Game Master may manually release or withhold a batch with explicit confirmation and an audit log.
- Do not expose unreleased evidence through APIs, search, thumbnails, page source, or client state.
- Release calculations must be server-authoritative.
- The release state is regional; Merrimack may have Batch 02 while another region is still on Batch 01.

Use actual completion/eligibility records. Define denominator behavior clearly in code and admin documentation, and make it configurable rather than silently assuming a changing denominator.

---

# 15. Game Master / Admin Console

Build a separate, role-protected administrative area. It should not appear in ordinary participant navigation.

Game Masters need to:
- Search and filter participants.
- View participant profile, office, registration status, and technical restoration history.
- Generate, rotate, revoke, and deactivate regional access codes.
- Create/edit/schedule restoration stages and technical challenge shells.
- Upload, organize, preview, and edit evidence records.
- Assign evidence to release batches.
- Configure release dates, thresholds, and regional release states.
- Monitor regional completion and release progress.
- Review leaderboard data and scoring configuration.
- Manage basic program settings.
- View a clear audit log of privileged actions.
- Configure future finale data without inventing the finale.

Important privacy boundary:
- Admins must not routinely browse participant My Investigation folders, notes, or private cloned references.
- The admin console may show that a participant has created a private workspace only if operationally necessary, but not its content.
- Do not add a hidden admin “view as participant” feature that exposes private notes.

Use read-only views by default where practical. Require explicit edit actions and confirmation for consequential changes.

---

# 16. Data model

Design a relational schema with migrations, constraints, indexes, and RLS. Adjust naming to fit the existing codebase, but support at least these concepts:

## Identity and program
- `profiles`
- `regions`
- `regional_access_codes`
- `user_roles`
- `program_stages` (internal stage schedule; not displayed as weeks)
- `restoration_activities`
- `restoration_attempts`
- `restoration_completions`

## Evidence
- `evidence_batches`
- `evidence_items`
- `evidence_assets` or storage references
- `regional_evidence_releases`

## Private investigation
- `case_folders`
- `case_folder_items`
- `case_notes`
- `participant_evidence_clones` or equivalent reference model

## Competition
- `score_events`
- `score_configurations`
- `regional_score_summaries`
- `individual_score_summaries`
- `finale_configuration` placeholders only

## Administration
- `admin_audit_log`

Key relationships:
- Each participant belongs to one region.
- Each access code maps to one region.
- Restoration activities belong to an internal program stage.
- Attempts and completions belong to a participant and activity.
- Evidence belongs to a batch.
- Releases are region-specific.
- Case folders and notes belong to one participant.
- Folder items reference evidence without duplicating the underlying artifact.
- Clones are references to original evidence and belong to one participant.
- Score summaries are derived from authoritative score events/configuration.

Use database constraints and unique indexes to prevent accidental duplicate evidence references in the same folder unless explicitly supported.

---

# 17. Security, privacy, and access control

Implement real authorization, not just hidden UI.

Participant:
- Can read own profile.
- Can read released evidence for their assigned region only.
- Can read their own restoration activity and attempts.
- Can read leaderboards as permitted.
- Can create/update/delete only their own folders, folder items, notes, and clone references.
- Cannot change region, role, score, completion, or release state.
- Cannot read another participant's private workspace.
- Cannot read unreleased evidence.

Game Master:
- Can manage program data and evidence through authorized server-side operations.
- Can manage regional codes and releases.
- Can view participant progress and attempts.
- Cannot routinely read private case folders, notes, or clones.

Security requirements:
- Supabase RLS policies for all participant-owned data.
- Server-side role checks for admin routes/actions.
- Never trust client-supplied region, role, score, or release status.
- Never expose Supabase service-role key to client.
- Validate all user inputs server-side.
- Rate-limit access-code and sign-in endpoints.
- Audit consequential admin changes.
- Keep GM-only story solution separate from participant-facing evidence content.
- Do not put secret answer keys or future evidence into static client bundles.

---

# 18. Progress and scoring

Progress and score displays must be data-driven.

Until Fidelity/Neueda supplies the final scoring rules:
- Build configurable score events and aggregation.
- Do not invent points or weights.
- Do not hardcode example scores from mockups.
- Do not display fake rankings.
- If no scoring configuration exists, show “Scoring configuration pending.”
- A completion/progress metric may be displayed only if its calculation is defined and backed by data.
- Distinguish technical restoration completion from evidence release status.

The overall Archive Restoration bar on Home should have one clear definition and must not duplicate multiple smaller bars that measure the same thing.

---

# 19. Content management and extensibility

The app must be data-driven so future restoration stages and evidence batches can be added without rewriting the application.

Game Masters should be able to:
- Add a new restoration stage.
- Add a technical activity to a stage.
- Upload a new evidence artifact.
- Assign it to a release batch.
- Preview the artifact.
- Configure release conditions and office-specific release state.
- Schedule release or manually release with confirmation.

Do not assume every batch corresponds one-to-one with a stage. The evidence release system should support a batch being associated with a restoration activity while remaining independently configurable.

Keep player-facing batch labels simple: Batch 01, Batch 02, etc. Batch tabs should remain a fixed horizontal tab row on desktop, with responsive overflow/scroll behavior only on smaller screens.

---

# 20. Accessibility, quality, and performance

- Keyboard accessible navigation, tabs, menus, dialogs, drag/drop alternatives, and document viewer controls.
- Drag-and-drop must have a non-drag alternative (Add to Folder).
- Proper focus states and contrast.
- Semantic headings and form labels.
- Loading, empty, error, and success states that are truthful and restrained.
- Responsive layouts.
- Optimize large archival image/document assets.
- Avoid layout shifts.
- Paginate or virtualize long lists.
- Use stable IDs and correct database indexes.
- Do not make every panel independently scroll unless needed; maintain a coherent page scroll.

---

# 21. Build plan

Implement in this order. Continue through each phase unless blocked by a genuine external dependency.

## Phase 1 — Repository inspection and foundation
- Inspect existing project.
- Identify current stack and useful components.
- Set up/verify database and auth architecture.
- Create global app shell, sidebar, top header, typography, colors, and responsive layout.
- Ensure location is beside profile/avatar and not a dropdown.

## Phase 2 — Authentication
- Registration form.
- Regional code validation and assignment.
- Passwordless sign-in.
- Profile creation and session handling.
- RLS foundation.

## Phase 3 — Home and Restoration Bench
- Home hero and latest evidence.
- Overall Archive Restoration progress.
- Home right-hand Restoration Bench summary.
- Full Restoration Bench page with queue and details.
- Data-driven stages.

## Phase 4 — Evidence Archive and viewer
- Batch 01–10 horizontal tabs.
- All Documents default view.
- Search, type filter, sorting, grid/list.
- Released-only evidence query.
- Document viewer and Add to Case File action.
- Batch 01 artifacts.

## Phase 5 — My Investigation
- Private folders.
- Folder Evidence/Notes tabs.
- Right-side evidence tray with All Evidence/My Clones.
- Add Evidence search picker.
- Add Note action from + menu.
- Drag-and-drop and explicit add actions.
- Clone-reference semantics.
- RLS/privacy tests.

## Phase 6 — Leaderboards
- Regional standings.
- Current global leader calculation when scoring exists.
- Individual My Region/Global toggle.
- Highlight current participant.
- Pending scoring state until configured.

## Phase 7 — Admin
- Admin access control.
- Participants and regional codes.
- Restoration stages.
- Evidence/batches and regional releases.
- Progress monitoring and audit log.
- Scoring configuration shell.

## Phase 8 — Verification and handoff
- Run migrations and seed scripts.
- Run lint, typecheck, tests, and production build.
- Verify participant and admin permissions.
- Verify unreleased evidence is inaccessible at API level.
- Verify private folders/notes cannot be read by other participants or routine admin views.
- Verify batch tabs and restoration stages use live data.
- Verify no invented score values.
- Document local setup, Supabase setup, environment variables, and Vercel deployment.

---

# 22. Acceptance criteria

The application is not complete until all of the following are true:

## General
- Existing repository work has been inspected and preserved where appropriate.
- The app runs locally and builds successfully.
- The desktop UI follows the supplied references and written corrections.
- The header location is directly beside the profile/avatar control, static, and non-editable.
- No participant-facing “Week 01” etc. labels remain.
- Main navigation uses Restoration Bench, not Simulations.

## Authentication
- New participant can register with regional code, name, and personal email.
- Region is assigned automatically from code.
- No region selector exists.
- Returning user can sign in by email.
- Codes are securely hashed and rate-limited.

## Home / Restoration Bench
- Home hero uses simplified rediscovered-archive copy.
- No “Investigation HQ” heading.
- No “The truth is buried in the records” hero slogan.
- No vertical gold line beside the hero heading.
- One full-width Archive Restoration progress bar.
- Current Restoration is not called Current Week.
- Right-side Restoration Bench lists stages without week numbers.
- Latest Released Evidence remains visible.
- Full Restoration Bench has a concise queue and detail panel without duplicated descriptions/progress blocks.

## Evidence Archive
- Default is All Documents.
- Batch 01–10 fit in a single horizontal tab row on desktop.
- Tabs look like tabs, not boxed buttons/cards.
- No Released/In Progress badges on tabs.
- Unavailable future batches may show a subtle Uploading state.
- No unreleased document counts or metadata are exposed.
- Search, type filter, sorting, grid/list work.
- Only regionally released artifacts can be opened.

## My Investigation
- Three columns: Case Folders, selected folder, Add Evidence tray.
- No redundant Folder Notes section at the bottom.
- Selected folder has Evidence and Notes tabs.
- Notes belong to a specific folder.
- + next to the drop area opens Add Evidence and Add Note.
- Add Note creates a note in the selected folder and makes it visible in Notes tab.
- Right tray has All Evidence and My Clones.
- Drag-and-drop and explicit Add action both work.
- Cloning references original evidence and does not duplicate/alter archive source.
- Private workspace is inaccessible to other participants and routine admin views.

## Leaderboards
- Regional standings show all four offices.
- Current leader is calculated from real data.
- Individual leaderboard defaults to My Region.
- Toggle to Global works.
- Current user's own row/position remains findable.
- No fabricated scores or rankings.

## Batch 01 content
- Exactly the nine specified artifacts are present.
- Names, times, room names, staff assignments, classifications, and IDs are consistent.
- GM-only solution details are not exposed in participant-facing content or client bundles.

## Security
- RLS and server-side authorization are active.
- No privileged keys in client.
- No cross-user access to private workspace.
- No access to unreleased evidence.
- Admin actions are audited.

---

# 23. Final instructions

Begin by inspecting the existing repository. Report the existing architecture briefly, then implement the application in the phases above.

Do not respond with only a plan. Do not create a static mockup and call it finished. Build the working application, test it, and provide a concise handoff listing:
- What was implemented.
- What remains pending because Fidelity/Neueda has not supplied content or scoring.
- Any required owner setup.
- How to run and deploy the app.

When a detail is genuinely undecided, preserve it as configuration or mark it pending. Do not silently invent it.

import type { RepoCommit, RepoDef } from "../engine/git";
import type { ActivityContent, StageContent } from "../types";

/*
 * Restoration I — Archive Access. Shared by both tracks. Tests the Week 1 curriculum (Git/GitHub, Copilot,
 * Agile and SRE ways of working, analysis essentials, responsible AI). The repository is the Restoration Desk's
 * modern chain-of-custody record for scanned boxes; it contains no historical content.
 */

const README = `# archive-intake

Chain-of-custody records for material recovered from the sub-basement vaults during the headquarters survey.
Maintained by the Restoration Desk.

## What lives here

- \`custody/\` — one manifest per recovered box: where it was found, who received it, the custody seal, and for
  every scanned item its scan file, SHA-256 checksum, page count and imaging operator.
- \`.ci/verify-checksums.yml\` — the nightly job that recomputes every scan's checksum and compares it with the
  manifest and with the sealed intake ledger.

## Rules for \`custody/\`

1. **Originals are immutable.** A manifest records the *original* scan of each item (the \`_r0\` file). A re-scan
   or an enhanced copy is a new derivative; it is added alongside the original, never substituted for it.
2. **Every change has provenance.** A commit that touches \`custody/\` must reference a Restoration Desk ticket
   (\`Refs: RD-###\`) and carry a \`Reviewed-by:\` trailer naming a second person.
3. **Checksums come from the imaging station, not from people.** Never type or paste a new checksum by hand.
4. **Fix mistakes forward.** History on \`main\` is never rewritten. To undo a change, revert it on a branch and
   open a pull request.
`;

const CONTRIBUTING_V1 = `# Contributing

- Branch from \`main\` using \`intake/<short-description>\` (for example \`intake/box-08-manifest\`).
- Open a pull request. \`main\` is protected: changes arrive only through reviewed pull requests.
- A pull request touching \`custody/\` needs one approving review from someone other than the author and a passing
  \`verify-checksums\` check.
- Link the Restoration Desk ticket in the pull request description.
`;

const CONTRIBUTING_V2 = `${CONTRIBUTING_V1}
## AI assistance

Copilot and other assistants are welcome for formatting, summaries and boilerplate. They are **not** a source of
record: an assistant's suggestion is never provenance for a change to a manifest. Commits that used an assistant
carry an \`Assisted-by:\` trailer and still need a human reviewer who has checked every changed line.
`;

const WORKFLOW = `name: verify-checksums
on:
  schedule:
    - cron: "0 2 * * *"      # nightly, 02:00
  pull_request:
    paths: ["custody/**"]

jobs:
  verify:
    runs-on: imaging-station
    steps:
      - uses: actions/checkout@v4
      - name: Recompute scan checksums
        run: desk-tools sha256 scans/ > computed.txt
      - name: Compare with manifests and the sealed intake ledger
        run: desk-tools verify --manifests custody/ --computed computed.txt --ledger sealed-ledger
`;

const ITEM = (acc: string, scan: string, sha: string, pages: number, op: string) =>
  `  - accession: ${acc}\n    scan: ${scan}\n    sha256: ${sha}\n    pages: ${pages}\n    operator: ${op}\n`;

const SHA = {
  i1: "4c1d9e07a2b5f3c86e19d0a7b4f2c5e8913d6a0b7c2e4f81a9d3b6c0e5f7a218",
  i2: "b07e3a91c4d2f6e8a1b3c5d7e9f02468ace13579bdf02468ace13579bdf0246a",
  i3: "d93f1a7c2e5b8d0f4a6c8e1b3d5f7a9c0e2b4d6f8a1c3e5b7d9f0a2c4e6b8d1f",
  i4: "7e2a9c41d0b8f6e3a5c1d7b9e2f40c68a3d5b1e7f9c2a4d6b8e0f1a3c5d7e9b2",
  i4x: "1f0c8e2d4b6a9c3e5f7a1b3d5c7e9f0a2b4c6d8e0f1a3b5c7d9e2f4a6b8c0d1e",
  i5: "a5c7e9f1b3d5a7c9e1f3b5d7a9c1e3f5b7d9a1c3e5f7b9d1a3c5e7f9b1d3a5c7",
  i6: "3b5d7f9a1c3e5b7d9f1a3c5e7b9d1f3a5c7e9b1d3f5a7c9e1b3d5f7a9c1e3b5d",
  i7: "e8f0a2c4b6d8e0f2a4c6b8d0e2f4a6c8b0d2e4f6a8c0b2d4e6f8a0c2b4d6e8f0",
};

function manifest(o: { nort?: boolean; scanner?: boolean; quoted?: boolean; enhanced?: boolean; item7?: boolean }) {
  return [
    "# Chain-of-custody manifest — Box 07",
    "# Restoration Desk · Archive Intake",
    'box: "07"',
    `recovered: ${o.quoted ? '"2026-10-28"' : "2026-10-28"}`,
    `location: Sub-basement level B2, ${o.nort ? "Nort" : "North"} vault, shelf 3`,
    "recovered_by: Facilities survey team (work order FM-55120)",
    "received_by: Priya Natarajan (Intake Archivist)",
    "custody_seal: CS-2026-0711",
    ...(o.scanner ? ["scanner: Phase One iXH 150MP, calibrated 2026-10-30 (target CAL-1030)"] : []),
    "items:",
  ].join("\n") +
    "\n" +
    ITEM("07-001", "scans/07-001_r0.tif", SHA.i1, 2, "dwhitfield") +
    ITEM("07-002", "scans/07-002_r0.tif", SHA.i2, 1, "dwhitfield") +
    ITEM("07-003", "scans/07-003_r0.tif", SHA.i3, 6, "dwhitfield") +
    ITEM("07-004", o.enhanced ? "scans/07-004_r1_enhanced.tif" : "scans/07-004_r0.tif", o.enhanced ? SHA.i4x : SHA.i4, o.enhanced ? 2 : 3, "dwhitfield") +
    ITEM("07-005", "scans/07-005_r0.tif", SHA.i5, 1, "jokafor") +
    ITEM("07-006", "scans/07-006_r0.tif", SHA.i6, 4, "jokafor") +
    (o.item7 ? ITEM("07-007", "scans/07-007_r0.tif", SHA.i7, 2, "dwhitfield") : "");
}

const M = "custody/box-07.yml";
const PRIYA = "Priya Natarajan <pnatarajan@restoration-desk.example>";
const TOMAS = "Tomás Ferreira <tferreira@restoration-desk.example>";
const DANA = "Dana Whitfield <dwhitfield@restoration-desk.example>";
const LEE = "Lee Marchetti <lmarchetti@restoration-desk.example>";

const commits: RepoCommit[] = [
  {
    sha: "a1f3c90d2b7e4f8a9c1d3e5f7a9b0c2d4e6f8a10",
    parents: [],
    author: PRIYA,
    date: "Mon Nov 2 09:14 2026",
    message: "Intake box 07: chain-of-custody manifest\n\nRefs: RD-101\nReviewed-by: Tomás Ferreira",
    changes: { "README.md": README, "CONTRIBUTING.md": CONTRIBUTING_V1, [M]: manifest({ nort: true }) },
  },
  {
    sha: "4be2d17c9a0f3e5d7b1c3a5e7f9d0b2c4a6e8f20",
    parents: ["a1f3c90d2b7e4f8a9c1d3e5f7a9b0c2d4e6f8a10"],
    author: TOMAS,
    date: "Mon Nov 2 15:40 2026",
    message: "Add nightly checksum verification workflow\n\nRefs: RD-104",
    changes: { ".ci/verify-checksums.yml": WORKFLOW },
  },
  {
    sha: "7c9e0a1b3d5f7e9a1c3b5d7f9e0a2c4b6d8f0a30",
    parents: ["4be2d17c9a0f3e5d7b1c3a5e7f9d0b2c4a6e8f20"],
    author: PRIYA,
    date: "Tue Nov 3 10:02 2026",
    message: "Fix vault name in box 07 location\n\nThe intake form says North vault; the manifest was transcribed as \"Nort\".\n\nRefs: RD-109\nReviewed-by: Tomás Ferreira",
    changes: { [M]: manifest({}) },
  },
  {
    sha: "9d2b6f4e1a3c5e7b9d0f2a4c6e8b0d1f3a5c7e40",
    parents: ["7c9e0a1b3d5f7e9a1c3b5d7f9e0a2c4b6d8f0a30"],
    author: DANA,
    date: "Wed Nov 4 11:26 2026",
    message: "Record scanner calibration for box 07 scans\n\nRefs: RD-112\nReviewed-by: Priya Natarajan",
    changes: { [M]: manifest({ scanner: true }) },
  },
  {
    sha: "c03e5b8a7f1d9c2e4b6a8f0d2c4e6a8b0f1d3e50",
    parents: ["9d2b6f4e1a3c5e7b9d0f2a4c6e8b0d1f3a5c7e40"],
    author: LEE,
    date: "Fri Nov 6 18:51 2026",
    message: "Normalize manifest formatting\n\nAssisted-by: GitHub Copilot",
    changes: { [M]: manifest({ scanner: true, quoted: true, enhanced: true }) },
  },
  {
    sha: "e81f4a2c6b8d0f2e4a6c8b0d2f4e6a8c0b2d4f60",
    parents: ["c03e5b8a7f1d9c2e4b6a8f0d2c4e6a8b0f1d3e50"],
    author: TOMAS,
    date: "Mon Nov 9 14:05 2026",
    message: "Document the AI-assistance rule in the contributing guide\n\nRefs: RD-115\nReviewed-by: Priya Natarajan",
    changes: { "CONTRIBUTING.md": CONTRIBUTING_V2 },
  },
  {
    sha: "f5aa019b3d7e1c5a9f3b7d1e5c9a3f7b1d5e9c70",
    parents: ["e81f4a2c6b8d0f2e4a6c8b0d2f4e6a8c0b2d4f60"],
    author: DANA,
    date: "Tue Nov 10 09:48 2026",
    message: "Add item 07-007 (scanned after conservation)\n\nRefs: RD-118\nReviewed-by: Priya Natarajan",
    changes: { [M]: manifest({ scanner: true, quoted: true, enhanced: true, item7: true }) },
  },
];

const PR_MANIFEST = manifest({ scanner: true, quoted: true, enhanced: true, item7: true })
  .replace("custody_seal: CS-2026-0711\n", "")
  .replace('box: "07"', "box: '07'")
  .replace(`    sha256: ${SHA.i4x}\n    pages: 2\n    operator: dwhitfield\n`, `    sha256: ${SHA.i4x}\n    pages: 2\n    operator: dwhitfield\n    verified: true\n    note: Enhanced re-scan supersedes the original (suggested by Copilot)\n`);

export const ARCHIVE_REPO: RepoDef = {
  name: "archive-intake",
  defaultBranch: "main",
  protectedBranches: ["main"],
  commits,
  pullRequests: [
    {
      number: 14,
      title: "Reconcile box 07 manifest with re-scans",
      author: LEE,
      branch: "intake/box-07-reconcile",
      base: "main",
      opened: "Wed Nov 11 2026",
      body: "Last night's verify-checksums run flagged 07-004 again. Copilot pointed out that the enhanced re-scan is much cleaner than the original, so this makes the enhanced file the master copy and marks it verified so the nightly job stops failing. I also removed the custody seal line since nothing in the repo reads it, and tidied the quoting.\n\nNo ticket — this is housekeeping.",
      commits: [
        {
          sha: "1a7d3e29c5b1f7d3a9e5c1b7f3d9a5e1c7b3f980",
          parents: ["f5aa019b3d7e1c5a9f3b7d1e5c9a3f7b1d5e9c70"],
          author: LEE,
          date: "Wed Nov 11 08:32 2026",
          message: "Reconcile manifest with re-scans\n\nAssisted-by: GitHub Copilot",
          changes: { [M]: PR_MANIFEST },
        },
      ],
      checks: [
        { name: "verify-checksums", status: "failed", detail: "07-004: manifest checksum 1f0c8e2d… does not match the sealed intake ledger entry 7e2a9c41… (seal CS-2026-0711). 07-004: manifest page count 2 does not match ledger page count 3." },
        { name: "yaml-lint", status: "passed", detail: "1 file checked." },
      ],
    },
  ],
};

/** The pull request diff as reviewers see it. Line numbers here are what reviewers flag. */
export const PR14_DIFF = `diff --git a/custody/box-07.yml b/custody/box-07.yml
--- a/custody/box-07.yml
+++ b/custody/box-07.yml
@@ -1,10 +1,9 @@
 # Chain-of-custody manifest — Box 07
 # Restoration Desk · Archive Intake
-box: "07"
+box: '07'
 recovered: "2026-10-28"
 location: Sub-basement level B2, North vault, shelf 3
 recovered_by: Facilities survey team (work order FM-55120)
 received_by: Priya Natarajan (Intake Archivist)
-custody_seal: CS-2026-0711
 scanner: Phase One iXH 150MP, calibrated 2026-10-30 (target CAL-1030)
 items:
@@ -26,7 +25,9 @@
   - accession: 07-004
     scan: scans/07-004_r1_enhanced.tif
     sha256: ${SHA.i4x}
     pages: 2
     operator: dwhitfield
+    verified: true
+    note: Enhanced re-scan supersedes the original (suggested by Copilot)
   - accession: 07-005
     scan: scans/07-005_r0.tif
`;

const INCIDENT = `# Incident RD-INC-031 — Nightly checksum verification failing

**Opened:** Sat Nov 7 2026, 02:14 (automated page from \`verify-checksums\`)
**Service:** Archive intake verification · **SLO:** 99.9% of nightly runs pass
**Status:** Open — assigned to the investigator on rotation (you)

## Timeline

| Time | Event |
| --- | --- |
| Nov 6, 02:00 | Nightly run passes for all box 07 items. |
| Nov 6, 18:51 | Commit c03e5b8 pushed to \`main\` (formatting clean-up). |
| Nov 7, 02:00 | Nightly run **fails**: \`07-004\` checksum and page count disagree with the sealed intake ledger. |
| Nov 8–10 | Run fails every night. Error budget for November is now exhausted. |
| Nov 11, 08:32 | Pull request #14 opened to make the failure go away. |

## What we need from you

1. Establish which version of the box 07 manifest can be trusted.
2. Identify exactly what changed, and which change has no valid explanation.
3. Restore the trustworthy record using the desk's workflow — without rewriting history or losing later valid work.
4. Review pull request #14.
5. Decide whether the box 07 manifest can be admitted to the investigation archive, and write it up blamelessly.

The Restoration Desk does not restore any further evidence until the archive's chain of custody is sound.
`;

const BOARD = `# Restoration Desk board — Sprint 11

| Ticket | Title | Status | Owner |
| --- | --- | --- | --- |
| RD-101 | Intake box 07 | Done | P. Natarajan |
| RD-104 | Nightly checksum verification | Done | T. Ferreira |
| RD-109 | Correct box 07 location transcription | Done | P. Natarajan |
| RD-112 | Record scanner calibration | Done | D. Whitfield |
| RD-115 | AI-assistance rule for contributors | Done | T. Ferreira |
| RD-118 | Scan 07-007 after conservation | Done | D. Whitfield |
| RD-121 | Investigate nightly verification failures (RD-INC-031) | **In progress** | You |

There is no ticket for “formatting” or “reconcile re-scans” work in this sprint.

**Definition of done (custody work):** ticket linked · second-person review · verify-checksums green · no change to an original scan record without a documented, reviewed reason.
`;

const activity: ActivityContent = {
  key: "s1-investigation",
  stage: 1,
  part: "investigation",
  track: null,
  title: "Archive Access",
  role: "Investigator, Restoration Desk",
  minutes: 20,
  contentVersion: 1,
  intro: {
    epigraph: { text: "A record is only as trustworthy as every hand it has passed through.", source: "Restoration Desk intake handbook" },
    narrative: `The boxes recovered from the sealed vault beneath the new headquarters are being digitised one item at a time. Before a single page can be restored to the investigation archive, the Restoration Desk must be able to prove that each digital copy is faithful to the original it came from.

That proof lives in a version-controlled chain of custody. Last week, it broke. Every night since Saturday the verification job has reported that one item in **Box 07** no longer matches the sealed intake ledger — and this morning someone opened a pull request to make the alarm go quiet.

Records cannot be trusted simply because they exist. Find out what happened to this one.`,
    briefing: `You are on rotation for the Restoration Desk's open incident, **RD-INC-031**. The repository \`archive-intake\` holds the custody manifests. You have read access to its full history, a simulated terminal with Git, and the open pull request.

Work through the tasks in order. Nothing you do here can damage the real archive: the repository, the terminal and the pull request are simulations that run entirely inside the Restoration Bench.`,
    objective: "Establish which version of the Box 07 custody record is authoritative, restore it through the proper workflow, review the open pull request, and decide whether the record can be admitted to the archive.",
    deliverables: ["The authoritative version of the manifest", "The changes that lack provenance", "A restored record on a reviewable branch", "A completed review of pull request #14", "Your admission decision and incident write-up"],
  },
  tools: [
    "The repository browser and the terminal run a simulated Git over an in-memory copy of archive-intake. Only the commands listed by `help` exist; nothing is sent to a real Git server.",
    "Your terminal commands are saved with your work. When you submit, the server replays them on a fresh copy of the repository to check the result.",
  ],
  resources: [
    { id: "incident", title: "Incident RD-INC-031", kind: "doc", body: INCIDENT },
    { id: "repo", title: "archive-intake repository", kind: "repo", repo: ARCHIVE_REPO },
    { id: "board", title: "Sprint board", kind: "doc", body: BOARD },
  ],
  tasks: [
    {
      id: "provenance",
      kind: "multi",
      title: "Check provenance",
      points: 12,
      prompt: "Read the rules in `README.md` and `CONTRIBUTING.md`, then inspect each commit on `main` (`git log`, `git show <sha>`). **Select every commit that does not meet the desk's provenance rules.** Select only commits that break a rule — a commit outside `custody/` is not bound by the custody rules.",
      options: commits.map((c) => ({ id: c.sha.slice(0, 7), label: `${c.sha.slice(0, 7)} — ${c.message.split("\n")[0]}`, detail: `${c.author.split(" <")[0]} · ${c.date}` })),
      why: "Provenance — who changed a record, why, and who checked it — is what makes a record admissible. Version control only helps when the history carries that context.",
    },
    {
      id: "authoritative",
      kind: "single",
      title: "Select the authoritative version",
      points: 12,
      prompt: "Compare versions of `custody/box-07.yml` (`git diff <a> <b> -- custody/box-07.yml`, or the repository browser's compare view). **Which is the most recent version of the manifest in which every change has valid provenance?**",
      options: [
        { id: "a1f3c90", label: "a1f3c90 — the original intake version" },
        { id: "7c9e0a1", label: "7c9e0a1 — after the vault-name correction" },
        { id: "9d2b6f4", label: "9d2b6f4 — after the scanner calibration was recorded" },
        { id: "c03e5b8", label: "c03e5b8 — after the formatting normalisation" },
        { id: "f5aa019", label: "f5aa019 — the current head of main" },
        { id: "pr14", label: "Pull request #14 — the proposed reconciliation" },
      ],
      why: "The authoritative record is not the oldest or the newest copy: it is the latest state you can fully account for. Valid later corrections are part of the record; unexplained ones are not.",
    },
    {
      id: "changes",
      kind: "grid",
      title: "Characterise each change",
      points: 12,
      prompt: "Each row is one change made to `custody/box-07.yml` after intake. **Classify it.** A *documented correction* is backed by a ticket and a review; *formatting only* changes how a value is written without changing what it means.",
      rows: [
        { id: "vault", label: "7c9e0a1 · location “Nort vault” → “North vault”" },
        { id: "scanner", label: "9d2b6f4 · adds the scanner calibration line" },
        { id: "quote", label: "c03e5b8 · recovered date written with quotation marks" },
        { id: "scan", label: "c03e5b8 · 07-004 scan file → 07-004_r1_enhanced.tif" },
        { id: "sha", label: "c03e5b8 · 07-004 sha256 replaced" },
        { id: "pages", label: "c03e5b8 · 07-004 pages 3 → 2" },
      ],
      columns: [{ id: "kind", label: "Classification", type: "select", options: ["Documented correction", "Formatting only", "Undocumented change to the record"] }],
      why: "Telling cosmetic edits from substantive ones is how reviewers find the one line that matters in a large diff — especially in commits generated with an assistant.",
    },
    {
      id: "remediate",
      kind: "terminal",
      title: "Restore the record",
      points: 24,
      repoResource: "repo",
      prompt: "Use the terminal to restore the trustworthy 07-004 record **the way the desk's rules require**. When you are finished, the restored manifest should be on a branch that reviewers can open a pull request from.",
      goal: "- Work on a new branch named `intake/…`\n- Undo only the unexplained change, keeping every valid later change (including item 07-007)\n- Do not rewrite or force-push history\n- Push your branch to `origin`",
      why: "Reverting on a branch preserves history and makes the fix reviewable; resetting or force-pushing a shared branch destroys the very evidence an investigation depends on.",
    },
    {
      id: "pr-flags",
      kind: "linereview",
      title: "Review pull request #14 — comments",
      points: 12,
      maxFlags: 8,
      prompt: "Read pull request #14 in the repository browser (description, checks and diff). Then **flag each line of its diff that you would not accept**, and leave a short review comment on each. Do not flag harmless lines.",
      files: [{ path: "pull/14.diff", language: "diff", content: PR14_DIFF }],
      why: "Line-level review turns a vague unease into specific, actionable feedback — and it is where unsafe changes are stopped before they reach a protected branch.",
    },
    {
      id: "pr-decision",
      kind: "single",
      title: "Review pull request #14 — decision",
      points: 6,
      prompt: "**Submit your review of pull request #14.**",
      options: [
        { id: "approve", label: "Approve", detail: "The change can be merged." },
        { id: "comment", label: "Comment", detail: "Feedback without approving or blocking." },
        { id: "request_changes", label: "Request changes", detail: "The change must not be merged as it stands." },
      ],
      why: "A review decision is a professional commitment. Approving to silence a failing check trades a visible alarm for an invisible integrity problem.",
    },
    {
      id: "decision",
      kind: "form",
      title: "Admission decision and incident note",
      points: 4,
      prompt: "Record your decision on the Box 07 manifest and write the incident note for RD-INC-031. Keep it **blameless**: describe what happened and how the process allowed it, not who is at fault.",
      fields: [
        { id: "decision", label: "Admission decision", type: "select", options: ["Admit the manifest exactly as it is on main", "Admit once the 07-004 record is restored and reviewed", "Reject Box 07 from the archive entirely"] },
        { id: "what", label: "What happened (cite commits, fields and checks)", type: "textarea" },
        { id: "why", label: "Why the record could not be trusted as it stood", type: "textarea" },
        { id: "prevent", label: "Prevention — what process or automation change stops this recurring", type: "textarea" },
      ],
      review: {
        max: 18,
        criteria: [
          { id: "evidence", label: "Evidence", description: "Cites the specific commit(s), fields and the failing check; distinguishes facts observed from inferences.", max: 6 },
          { id: "reasoning", label: "Reasoning", description: "Explains why an undocumented change to an original record disqualifies it, why an assistant's suggestion is not provenance, and why later valid changes are kept.", max: 6 },
          { id: "practice", label: "Professional practice", description: "Blameless tone; remediation through revert, branch and review; a concrete prevention (e.g. required reviewers on custody/, blocking check, assistant policy).", max: 6 },
        ],
      },
      why: "Blameless incident notes improve systems instead of punishing people — and a clear admission decision is what lets the archive move forward.",
    },
  ],
  outcome: `**The chain of custody holds.** With the original 07-004 record restored through a reviewed branch and the unsafe pull request stopped, the Restoration Desk can certify that the digital archive is faithful to what was recovered from the vault.

The Desk's restoration queue is open. When enough investigators in your office have completed this restoration, the first batch of case evidence is restored to the Evidence Archive for everyone in your office.`,
};

export const STAGE_1: StageContent = {
  position: 1,
  numeral: "I",
  title: "Archive Access",
  description: "Prove that the digital archive can be trusted. Trace a custody record through its version history, find the change nobody can account for, and restore the authoritative record without destroying the evidence of what happened.",
  config: "shared",
  internalLabel: "Program week 2 · tests Week 1 (SWE & SA): Git/GitHub, Copilot, Agile/SRE ways of working, responsible AI",
  activities: [activity],
};

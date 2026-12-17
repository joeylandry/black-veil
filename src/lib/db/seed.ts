import { readFileSync } from "node:fs";
import path from "node:path";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import type { AppDb } from "./driver";
import {
  caseFolderItems,
  caseFolders,
  caseNoteEvidence,
  caseNotes,
  adminAuditLog,
  evidenceAssets,
  evidenceBatches,
  evidenceItems,
  finaleConfiguration,
  profiles,
  programSettings,
  programStages,
  regionalAccessCodes,
  regionalEvidenceReleases,
  regions,
  scoreConfigurations,
  userRoles,
} from "./schema";
import { DEFAULT_CANON } from "@/content/canon";
import { BATCH_01, type SeedEvidence } from "@/content/batch-01/documents";
import { BATCH_02 } from "@/content/batch-02/documents";
import { BATCH_03 } from "@/content/batch-03/documents";
import { BATCH_04 } from "@/content/batch-04/documents";
import { BATCH_05 } from "@/content/batch-05/documents";
import { codeHint, hashAccessCode } from "@/lib/auth/crypto";
import { DEMO_ACCOUNTS, demoMode } from "@/lib/demo";
import { syncSimulationCatalog } from "./simulation-catalog";

export const REGIONS = [
  { id: "merrimack", name: "Merrimack", label: "Merrimack, NH", sortOrder: 1 },
  { id: "westlake", name: "Westlake", label: "Westlake, TX", sortOrder: 2 },
  { id: "raleigh", name: "Raleigh", label: "Raleigh, NC", sortOrder: 3 },
  { id: "ireland", name: "Ireland", label: "Ireland", sortOrder: 4 },
] as const;

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

/** Game-Master-only collection names of the seeded batches (participants only ever see "Batch 01" …). */
const BATCH_TITLES: Record<number, string> = {
  1: "Masquerade Murder",
  2: "Supplemental Investigation",
  3: "Private Affairs",
  4: "The 1924 Black Veil",
  5: "Closing the House",
};

/**
 * The release order of the built-in artifacts: batch number → documents (null would hold them in the evidence
 * reserve, in no batch; see db/migrations/0007_evidence_reserve.sql — nothing built-in is held there now). Only
 * used when a document is first inserted: a document a Game Master has since moved stays where it was put.
 * BV codes are not in release order: the 1924 collection keeps BV-010 … BV-013 as Batch 04 (migration 0008).
 */
export const SEEDED_EVIDENCE: [number | null, SeedEvidence[]][] = [
  [1, BATCH_01],
  [2, BATCH_02],
  [3, BATCH_03],
  [4, BATCH_04],
  [5, BATCH_05],
];

export async function isSeeded(db: AppDb) {
  const [row] = await db.select({ n: sql<number>`count(*)::int` }).from(regions);
  return (row?.n ?? 0) > 0;
}

/**
 * Production-safe base data. Idempotent. Creates the four offices, the eight Restoration stages, ten release
 * batches, withheld regional release rows, the nine Batch 01 artifacts, the seven Batch 02 artifacts (the
 * supplemental investigation), the eight Batch 03 artifacts (private affairs) and the four Batch 04 artifacts
 * (the 1924 collection), each withheld until released, then syncs the eight built-in simulations into the catalog (stage titles, activities, batch links). No
 * participants, codes or scores.
 */
export async function seedBase(db: AppDb) {
  await db.insert(regions).values([...REGIONS]).onConflictDoNothing();
  await db
    .insert(programSettings)
    .values({
      id: true,
      programName: "Fidelity LEAP Investigative Initiative",
      programStartDate: "2027-01-11",
      defaultReleaseThresholdPct: 80,
      releaseDenominator: "active_registered",
      storyCanon: DEFAULT_CANON,
    })
    .onConflictDoNothing();
  await db.insert(finaleConfiguration).values({ id: true }).onConflictDoNothing();

  await db
    .insert(programStages)
    .values(
      ROMAN.slice(0, 8).map((numeral, i) => ({
        position: i + 1,
        title: `Restoration ${numeral}`,
        internalLabel: `Stage ${i + 1} — curriculum pending from Fidelity/Neueda`,
        // Updated from the simulation content by syncSimulationCatalog below.
        trackSplit: i + 1 >= 2,
      })),
    )
    .onConflictDoNothing();

  const [stageOne] = await db.select().from(programStages).where(eq(programStages.position, 1));
  await db
    .insert(evidenceBatches)
    .values(
      Array.from({ length: 10 }, (_, i) => ({
        number: i + 1,
        internalTitle: BATCH_TITLES[i + 1] ?? null,
        releaseStageId: i === 0 ? stageOne?.id : null,
      })),
    )
    .onConflictDoNothing();

  const batches = await db.select().from(evidenceBatches);
  await db
    .insert(regionalEvidenceReleases)
    .values(batches.flatMap((b) => REGIONS.map((r) => ({ batchId: b.id, regionId: r.id }))))
    .onConflictDoNothing();

  for (const [number, items] of SEEDED_EVIDENCE) {
    const batch = number === null ? null : batches.find((b) => b.number === number)!;
    await db
      .insert(evidenceItems)
      .values(
        (items as SeedEvidence[]).map((item, i) => ({
          code: item.code,
          title: item.title,
          docType: item.docType,
          batchId: batch?.id ?? null,
          renderer: item.renderer,
          content: item.content,
          preparedDate: item.preparedDate,
          classification: item.classification,
          sortOrder: i + 1,
          isReady: true,
        })),
      )
      .onConflictDoNothing();
  }

  await seedEvidenceFiles(db);
  await syncSimulationCatalog(db);
}

/**
 * Image files supplied for artifacts (kept in db/evidence, outside public/, so they are only ever served
 * through the release-checked /api/evidence/[code]/asset route). The Batch 04 (1924) images and their PDFs are
 * built from src/content/batch-04 by `npm run evidence:build:1924`; the Batch 05 images from src/content/batch-05
 * by `npm run evidence:build:05`.
 */
const EVIDENCE_FILES: Record<string, { file: string; mimeType: string }> = {
  "BV-009": { file: "db/evidence/batch-01/bv-009.jpg", mimeType: "image/jpeg" },
  ...Object.fromEntries(
    BATCH_04.map((d) => [d.code, { file: `db/evidence/batch-04/${String(d.content.file)}`, mimeType: "image/jpeg" }]),
  ),
  ...Object.fromEntries(
    BATCH_05.map((d) => [d.code, { file: `db/evidence/batch-05/${String(d.content.file)}`, mimeType: "image/jpeg" }]),
  ),
};

/** Adds each supplied file as its artifact's original if it has none yet; never replaces a Game Master upload. */
async function seedEvidenceFiles(db: AppDb) {
  for (const [code, { file, mimeType }] of Object.entries(EVIDENCE_FILES)) {
    const [item] = await db.select({ id: evidenceItems.id }).from(evidenceItems).where(eq(evidenceItems.code, code));
    if (!item) continue;
    const existing = await db
      .select({ id: evidenceAssets.id })
      .from(evidenceAssets)
      .where(and(eq(evidenceAssets.evidenceId, item.id), eq(evidenceAssets.kind, "original")));
    if (existing.length) continue;
    const data = readFileSync(path.join(process.cwd(), file));
    await db.insert(evidenceAssets).values({ evidenceId: item.id, kind: "original", mimeType, byteSize: data.byteLength, data });
  }
}

/**
 * LOCAL PREVIEW / DEMO ONLY. Replaces each supplied file's stored original when the file in the repository has
 * changed (for example a rebuilt Batch 04 page), so an existing demo database shows the current version.
 */
async function refreshPreviewEvidenceFiles(db: AppDb) {
  for (const [code, { file, mimeType }] of Object.entries(EVIDENCE_FILES)) {
    const [item] = await db.select({ id: evidenceItems.id }).from(evidenceItems).where(eq(evidenceItems.code, code));
    if (!item) continue;
    const data = readFileSync(path.join(process.cwd(), file));
    const stored = await db
      .select({ id: evidenceAssets.id, data: evidenceAssets.data })
      .from(evidenceAssets)
      .where(and(eq(evidenceAssets.evidenceId, item.id), eq(evidenceAssets.kind, "original")));
    if (stored.length === 1 && Buffer.from(stored[0].data).equals(data)) continue;
    await db.delete(evidenceAssets).where(eq(evidenceAssets.evidenceId, item.id));
    await db.insert(evidenceAssets).values({ evidenceId: item.id, kind: "original", mimeType, byteSize: data.byteLength, data });
  }
}

/**
 * Re-writes the built-in artifacts' content from src/content (after an approved content edit): Batches 01 … 05.
 * Never changes which batch a document is in.
 */
export async function refreshEvidenceContent(db: AppDb) {
  for (const item of SEEDED_EVIDENCE.flatMap(([, items]) => items)) {
    await db
      .update(evidenceItems)
      .set({ title: item.title, docType: item.docType, renderer: item.renderer, content: item.content, classification: item.classification, preparedDate: item.preparedDate, updatedAt: new Date() })
      .where(eq(evidenceItems.code, item.code));
  }
}

export const PREVIEW_CODES: Record<string, string> = {
  merrimack: "MERRIMACK-PREVIEW",
  westlake: "WESTLAKE-PREVIEW",
  raleigh: "RALEIGH-PREVIEW",
  ireland: "IRELAND-PREVIEW",
};
/** The preview and demo are at program week 3: Restorations I–II are finished (closed) and III is the open one. */
export const PREVIEW_CLOSED_STAGES = [1, 2] as const;
export const PREVIEW_OPEN_STAGES = [3] as const;
export const PREVIEW_GM_EMAIL = DEMO_ACCOUNTS.find((a) => a.gameMaster)!.email;

/**
 * LOCAL PREVIEW ONLY. Gives a fresh local database enough state to click through: one access code per office
 * (fixed, documented strings), a Game Master account, Restorations I–II closed and III open, and Batches 01 …
 * DEMO_RELEASED_THROUGH released to every office. Refuses to run against a configured DATABASE_URL.
 */
export async function seedLocalPreview(db: AppDb, opts: { log?: boolean } = {}) {
  if (process.env.DATABASE_URL && !demoMode() && process.env.ALLOW_PREVIEW_SEED !== "1") {
    throw new Error("Refusing to load local preview data into DATABASE_URL. It is for the embedded local database only.");
  }

  for (const region of REGIONS) {
    const code = PREVIEW_CODES[region.id];
    await db
      .insert(regionalAccessCodes)
      .values({ regionId: region.id, codeHash: hashAccessCode(code), codeHint: codeHint(code), label: "Local preview code" })
      .onConflictDoNothing();
  }

  await ensureDemoAccounts(db);
  // Preview only: an active scoring configuration so the leaderboards can show points earned in the preview.
  const [anyConfig] = await db.select({ id: scoreConfigurations.id }).from(scoreConfigurations).limit(1);
  if (!anyConfig) {
    await db.insert(scoreConfigurations).values({ name: "Local preview scoring", regionalMetric: "average_points", status: "active", activatedAt: new Date(), notes: "Created by the local preview seed. Production scoring is configured and activated by a Game Master." });
  }

  await openPreviewStages(db);

  await releaseDemoBatches(db);

  await seedDemoCaseFiles(db);

  if (opts.log) {
    console.log(
      [
        "",
        "  The Black Veil — local preview database created (.data/pglite)",
        "  Regional access codes:",
        ...Object.entries(PREVIEW_CODES).map(([r, c]) => `    ${r.padEnd(10)} ${c}`),
        `  Game Master sign-in email: ${PREVIEW_GM_EMAIL}`,
        "  Demo logins (email + password) are listed on the access page.",
        "  Sign-in links are shown on screen in local development (no email provider configured).",
        "",
      ].join("\n"),
    );
  }
}

/**
 * LOCAL PREVIEW / DEMO ONLY. Puts the program at week 3: Restorations I–II closed (they read Complete, and their
 * simulations stay open for review) and Restoration III open. Only stages still queued are opened, so a stage a
 * Game Master has since closed stays closed.
 */
export async function openPreviewStages(db: AppDb) {
  await db
    .update(programStages)
    .set({ status: "closed", updatedAt: new Date() })
    .where(and(inArray(programStages.position, [...PREVIEW_CLOSED_STAGES]), sql`${programStages.status} <> 'closed'`));
  await db
    .update(programStages)
    .set({ status: "active", updatedAt: new Date() })
    .where(and(inArray(programStages.position, [...PREVIEW_OPEN_STAGES]), eq(programStages.status, "queued")));
}

/** The demo is at program week 3: Batches 01–03 are released to every office. */
export const DEMO_RELEASED_THROUGH = 3;

/**
 * LOCAL PREVIEW / DEMO ONLY. Releases Batches 01 … DEMO_RELEASED_THROUGH to every office (a manual release by the
 * demo Game Master, audited). Idempotent: rows already released, or held by a Game Master, are left alone, so it
 * is safe to run on every start of an existing demo database.
 */
export async function releaseDemoBatches(db: AppDb) {
  const [gm] = await db.select({ id: profiles.id }).from(profiles).where(eq(profiles.email, PREVIEW_GM_EMAIL));
  const batches = await db.select({ id: evidenceBatches.id, number: evidenceBatches.number }).from(evidenceBatches);
  for (const batch of batches.filter((b) => b.number <= DEMO_RELEASED_THROUGH).sort((a, b) => a.number - b.number)) {
    const now = new Date();
    const released = await db
      .update(regionalEvidenceReleases)
      .set({ status: "released", source: "manual", releasedAt: now, updatedBy: gm?.id ?? null, updatedAt: now })
      .where(and(eq(regionalEvidenceReleases.batchId, batch.id), eq(regionalEvidenceReleases.status, "withheld"), eq(regionalEvidenceReleases.held, false)))
      .returning({ regionId: regionalEvidenceReleases.regionId });
    if (!released.length || !gm) continue;
    await db.insert(adminAuditLog).values({
      actorId: gm.id,
      action: "release.manual_release",
      targetType: "evidence_batch",
      targetId: batch.id,
      details: { regions: released.map((r) => r.regionId), note: `Demo seed: released through Batch ${String(DEMO_RELEASED_THROUGH).padStart(2, "0")}` },
    });
  }
}

/**
 * LOCAL PREVIEW / DEMO ONLY. Brings an existing preview or demo database up to date on start-up: new artifacts
 * and simulation catalog (seedBase is idempotent), artifact text from src/content (so corrections such as the
 * Batch 02 changes to BV-007…009 reach it), then the demo releases. The reordering of Batches 02 and 03 and the
 * moves of the 1924 collection (to the reserve, then to Batch 04) reach it through db/migrations/0007 and 0008. Never used against DATABASE_URL.
 */
export async function upgradePreviewData(db: AppDb) {
  await seedBase(db);
  await refreshEvidenceContent(db);
  await refreshPreviewEvidenceFiles(db);
  await openPreviewStages(db);
  await releaseDemoBatches(db);
}

/**
 * LOCAL PREVIEW / DEMO ONLY. Creates the fixed demo accounts (see src/lib/demo.ts) if they are missing:
 * an investigator per office, each with a track (Merrimack has one of each), and a Game Master. Fixed ids
 * keep demo sessions valid on every server instance. Idempotent.
 */
export async function ensureDemoAccounts(db: AppDb) {
  for (const account of DEMO_ACCOUNTS) {
    await db
      .insert(profiles)
      .values({
        id: account.id,
        email: account.email,
        fullName: account.fullName,
        regionId: account.regionId,
        track: account.track,
        status: "active",
        verifiedAt: new Date(),
      })
      .onConflictDoNothing();
    // Demo accounts created before tracks existed get theirs; a track changed in the admin console is kept.
    if (account.track) {
      await db.update(profiles).set({ track: account.track }).where(and(eq(profiles.id, account.id), isNull(profiles.track)));
    }
    if (account.gameMaster) {
      const [row] = await db.select({ id: profiles.id }).from(profiles).where(sql`lower(${profiles.email}) = ${account.email}`);
      if (row) await db.insert(userRoles).values({ profileId: row.id, role: "game_master" }).onConflictDoNothing();
    }
  }
}

/**
 * Sample case folders for some demo investigators, so the workspace and the Add to Case File browser have
 * something in them. Folder names are generic organising labels; the items are released Batch 01 documents.
 * Skips any account that already has folders. Idempotent.
 */
type DemoFolder = { name: string; codes: string[]; note?: { title: string; body: string; links: string[] }; children?: DemoFolder[] };
const DEMO_CASE_FILES: Record<string, DemoFolder[]> = {
  // Merrimack's demo investigator.
  merrimack: [
    {
      name: "Timeline",
      codes: ["BV-001", "BV-002"],
      note: {
        title: "Sample note",
        body: "A sample note linked to the first document in this folder. Notes are private; write your own observations here.",
        links: ["BV-001"],
      },
    },
    { name: "People", codes: ["BV-004"], children: [{ name: "Staff", codes: ["BV-006"] }, { name: "Guests", codes: ["BV-004"] }] },
    { name: "The Venue", codes: ["BV-005", "BV-003"] },
    { name: "Open Questions", codes: [] },
  ],
  // Westlake's demo investigator (folders start empty).
  westlake: [
    { name: "Timeline", codes: [] },
    { name: "People", codes: [] },
  ],
};

export async function seedDemoCaseFiles(db: AppDb) {
  const evidence = new Map((await db.select({ id: evidenceItems.id, code: evidenceItems.code }).from(evidenceItems)).map((e) => [e.code, e.id]));
  for (const [regionId, folders] of Object.entries(DEMO_CASE_FILES)) {
    const ownerId = DEMO_ACCOUNTS.find((a) => a.regionId === regionId && !a.gameMaster)?.id;
    if (!ownerId) continue;
    const existing = await db.select({ id: caseFolders.id }).from(caseFolders).where(eq(caseFolders.ownerId, ownerId));
    if (existing.length) continue;
    let order = 0;
    const make = async (f: DemoFolder, parentId: string | null) => {
      const [folder] = await db.insert(caseFolders).values({ ownerId, name: f.name, parentId, sortOrder: ++order }).returning({ id: caseFolders.id });
      const itemIds = new Map<string, string>();
      let i = 0;
      for (const code of f.codes) {
        const evidenceId = evidence.get(code);
        if (!evidenceId) continue;
        const [item] = await db.insert(caseFolderItems).values({ ownerId, folderId: folder.id, evidenceId, sortOrder: ++i }).onConflictDoNothing().returning({ id: caseFolderItems.id });
        if (item) itemIds.set(code, item.id);
      }
      if (f.note) {
        const [note] = await db.insert(caseNotes).values({ ownerId, folderId: folder.id, title: f.note.title, body: f.note.body }).returning({ id: caseNotes.id });
        const links = f.note.links.map((c) => itemIds.get(c)).filter((x): x is string => Boolean(x));
        if (links.length) await db.insert(caseNoteEvidence).values(links.map((folderItemId) => ({ noteId: note.id, folderItemId, ownerId })));
      }
      for (const child of f.children ?? []) await make(child, folder.id);
    };
    for (const f of folders) await make(f, null);
  }
}

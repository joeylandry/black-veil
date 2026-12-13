import { and, eq, sql } from "drizzle-orm";
import type { AppDb } from "@/lib/db/driver";
import { rowsOf } from "@/lib/db/driver";
import { evidenceBatches, programSettings, regionalEvidenceReleases, regions } from "@/lib/db/schema";
import { audit } from "./audit";

/**
 * Regional evidence release rules. Server-authoritative; participants never influence this except by
 * completing restoration activities.
 *
 * A batch is released to an office when, and only when, one of these holds and a Game Master has not put
 * that office's release on hold:
 *   1. Schedule — the batch has scheduled_release_at and that time has passed.
 *   2. Threshold — the batch is linked to a restoration stage, auto_release is on, and
 *        completers / denominator × 100 ≥ threshold
 *      where
 *        completers   = active, non-Game-Master participants in the office who have completed every
 *                       required activity of the linked stage;
 *        denominator  = program_settings.release_denominator:
 *                         'active_registered' → active, non-GM participants in the office right now;
 *                         'expected_roster'   → regions.expected_participants (no release if unset);
 *        threshold    = evidence_batches.release_threshold_pct, else program_settings.default (80%).
 *      A stage with no required activities cannot satisfy the rule.
 * Releases are sticky: once released, a batch stays released unless a Game Master withholds it.
 */
export type RegionProgress = {
  batchId: string;
  batchNumber: number;
  regionId: string;
  status: "withheld" | "released";
  held: boolean;
  source: string | null;
  releasedAt: Date | null;
  completers: number | null;
  denominator: number | null;
  pct: number | null;
  threshold: number;
  linkedStageId: string | null;
  readyItems: number;
};

async function loadSettings(db: AppDb) {
  const [s] = await db.select().from(programSettings).limit(1);
  return {
    threshold: Number(s?.defaultReleaseThresholdPct ?? 80),
    denominator: (s?.releaseDenominator ?? "active_registered") as "active_registered" | "expected_roster",
  };
}

/**
 * Participants per office who have completed every required activity of the stage that applies to them: the
 * shared ones plus their own track's. Someone with no applicable required activity yet is not counted.
 */
async function completersByRegion(db: AppDb, stageId: string) {
  const rows = rowsOf<{ region_id: string; completers: number }>(
    await db.execute(sql`
      with req as (
        select id, track from restoration_activities where stage_id = ${stageId} and is_required
      )
      select p.region_id,
             count(*) filter (
               where exists (select 1 from req where req.track is null or req.track = p.track)
                 and not exists (
                   select 1 from req where (req.track is null or req.track = p.track) and not exists (
                     select 1 from restoration_completions c where c.activity_id = req.id and c.profile_id = p.id))
             )::int as completers
      from profiles p
      where p.status = 'active' and p.region_id is not null
        and not exists (select 1 from user_roles r where r.profile_id = p.id)
      group by p.region_id`),
  );
  const required = Number(rowsOf<{ n: number }>(await db.execute(sql`select count(*)::int as n from restoration_activities where stage_id = ${stageId} and is_required`))[0]?.n ?? 0);
  return { required, byRegion: new Map(rows.map((r) => [r.region_id, Number(r.completers)])) };
}

async function activeByRegion(db: AppDb) {
  const rows = rowsOf<{ region_id: string; n: number }>(
    await db.execute(sql`
      select region_id, count(*)::int as n from profiles p
      where status = 'active' and region_id is not null
        and not exists (select 1 from user_roles r where r.profile_id = p.id)
      group by region_id`),
  );
  return new Map(rows.map((r) => [r.region_id, Number(r.n)]));
}

/** Current standing of every batch in every office against its release rule. */
export async function getReleaseProgress(db: AppDb): Promise<RegionProgress[]> {
  const settings = await loadSettings(db);
  const allRegions = await db.select().from(regions);
  const batches = await db.select().from(evidenceBatches);
  const releases = await db.select().from(regionalEvidenceReleases);
  const ready = new Map(
    rowsOf<{ batch_id: string; n: number }>(
      await db.execute(sql`select batch_id, count(*)::int as n from evidence_items where is_ready group by batch_id`),
    ).map((r) => [r.batch_id, Number(r.n)]),
  );
  const active = await activeByRegion(db);
  const stageCache = new Map<string, Awaited<ReturnType<typeof completersByRegion>>>();

  const out: RegionProgress[] = [];
  for (const batch of batches.sort((a, b) => a.number - b.number)) {
    const threshold = Number(batch.releaseThresholdPct ?? settings.threshold);
    let stage: Awaited<ReturnType<typeof completersByRegion>> | null = null;
    if (batch.releaseStageId) {
      if (!stageCache.has(batch.releaseStageId)) stageCache.set(batch.releaseStageId, await completersByRegion(db, batch.releaseStageId));
      stage = stageCache.get(batch.releaseStageId)!;
    }
    for (const region of allRegions.sort((a, b) => a.sortOrder - b.sortOrder)) {
      const release = releases.find((r) => r.batchId === batch.id && r.regionId === region.id);
      const denominator =
        settings.denominator === "expected_roster" ? (region.expectedParticipants ?? null) : (active.get(region.id) ?? 0);
      const completers = stage && stage.required > 0 ? (stage.byRegion.get(region.id) ?? 0) : null;
      const pct = completers !== null && denominator ? Math.round((completers / denominator) * 1000) / 10 : null;
      out.push({
        batchId: batch.id,
        batchNumber: batch.number,
        regionId: region.id,
        status: release?.status ?? "withheld",
        held: release?.held ?? false,
        source: release?.source ?? null,
        releasedAt: release?.releasedAt ?? null,
        completers,
        denominator,
        pct,
        threshold,
        linkedStageId: batch.releaseStageId,
        readyItems: ready.get(batch.id) ?? 0,
      });
    }
  }
  return out;
}

/** Applies the release rules. Returns the releases it made. Safe to call often and concurrently. */
export async function evaluateReleases(db: AppDb) {
  const progress = await getReleaseProgress(db);
  const batches = await db.select().from(evidenceBatches);
  const now = new Date();
  const made: { batchNumber: number; regionId: string; source: "threshold" | "schedule" }[] = [];
  for (const p of progress) {
    if (p.status === "released" || p.held || p.readyItems === 0) continue;
    const batch = batches.find((b) => b.id === p.batchId)!;
    let source: "threshold" | "schedule" | null = null;
    if (batch.scheduledReleaseAt && batch.scheduledReleaseAt <= now) source = "schedule";
    else if (batch.autoRelease && p.pct !== null && p.pct >= p.threshold) source = "threshold";
    if (!source) continue;
    const updated = await db
      .update(regionalEvidenceReleases)
      .set({ status: "released", source, releasedAt: now, updatedAt: now, updatedBy: null })
      .where(
        and(
          eq(regionalEvidenceReleases.batchId, p.batchId),
          eq(regionalEvidenceReleases.regionId, p.regionId),
          eq(regionalEvidenceReleases.status, "withheld"),
          eq(regionalEvidenceReleases.held, false),
        ),
      )
      .returning();
    if (updated.length) {
      made.push({ batchNumber: p.batchNumber, regionId: p.regionId, source });
      await audit(db, {
        actorId: null,
        action: `release.auto_${source}`,
        targetType: "evidence_batch",
        targetId: p.batchId,
        details: { batch: p.batchNumber, region: p.regionId, completers: p.completers, denominator: p.denominator, pct: p.pct, threshold: p.threshold },
      });
    }
  }
  return made;
}

let lastRun = 0;
/** Called from authenticated layouts so scheduled releases land without a cron job. At most once a minute per instance. */
export async function evaluateReleasesThrottled(db: AppDb) {
  if (Date.now() - lastRun < 60_000) return;
  lastRun = Date.now();
  try {
    await evaluateReleases(db);
  } catch (error) {
    console.error("[releases] evaluation failed", error);
  }
}

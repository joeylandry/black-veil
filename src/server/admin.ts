import { and, asc, desc, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import type { Executor } from "@/lib/db/driver";
import { rowsOf } from "@/lib/db/driver";
import {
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
  restorationActivities,
  restorationCompletions,
  scoreConfigurations,
  scoreEvents,
  userRoles,
  type Classification,
  type StoryCanon,
  type Track,
} from "@/lib/db/schema";
import { codeHint, generateAccessCode, hashAccessCode } from "@/lib/auth/crypto";
import { audit } from "./audit";
import { syncScoreEvents } from "./scores";

/**
 * Game Master operations. Every function runs inside withGameMaster (the bv_game_master database role,
 * which has no access to participants' private workspaces) and audits each consequential change.
 */

export class AdminError extends Error {}

/* ─────────────────────────────── Participants ─────────────────────────────── */

export const PARTICIPANT_PAGE = 30;

export async function listParticipants(tx: Executor, opts: { q?: string; region?: string; status?: string; page: number }) {
  const conds = [];
  if (opts.q) conds.push(or(ilike(profiles.fullName, `%${opts.q}%`), ilike(profiles.email, `%${opts.q}%`)));
  if (opts.region === "none") conds.push(isNull(profiles.regionId));
  else if (opts.region) conds.push(eq(profiles.regionId, opts.region));
  if (opts.status) conds.push(eq(profiles.status, opts.status as "active"));
  const where = conds.length ? and(...conds) : undefined;
  const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(profiles).where(where);
  const rows = await tx
    .select({
      id: profiles.id,
      fullName: profiles.fullName,
      email: profiles.email,
      regionId: profiles.regionId,
      track: profiles.track,
      status: profiles.status,
      createdAt: profiles.createdAt,
      lastSignInAt: profiles.lastSignInAt,
      isGameMaster: sql<boolean>`exists (select 1 from user_roles r where r.profile_id = "profiles"."id")`,
      completions: sql<number>`(select count(*)::int from restoration_completions c where c.profile_id = "profiles"."id")`,
    })
    .from(profiles)
    .where(where)
    .orderBy(asc(profiles.fullName))
    .limit(PARTICIPANT_PAGE)
    .offset((opts.page - 1) * PARTICIPANT_PAGE);
  return { total: Number(n), rows };
}

export async function getParticipant(tx: Executor, id: string) {
  const [p] = await tx.select().from(profiles).where(eq(profiles.id, id)).limit(1);
  if (!p) return null;
  const roles = await tx.select().from(userRoles).where(eq(userRoles.profileId, id));
  const completions = await tx
    .select({ activityId: restorationCompletions.activityId, completedAt: restorationCompletions.completedAt, source: restorationCompletions.source })
    .from(restorationCompletions)
    .where(eq(restorationCompletions.profileId, id));
  const [code] = p.accessCodeId
    ? await tx.select({ hint: regionalAccessCodes.codeHint, label: regionalAccessCodes.label }).from(regionalAccessCodes).where(eq(regionalAccessCodes.id, p.accessCodeId))
    : [];
  return { profile: p, isGameMaster: roles.length > 0, completions, code: code ?? null };
}

export async function changeParticipantRegion(tx: Executor, actorId: string, id: string, regionId: string, reason: string) {
  const [region] = await tx.select().from(regions).where(eq(regions.id, regionId));
  if (!region) throw new AdminError("Unknown office.");
  const [before] = await tx.select({ regionId: profiles.regionId }).from(profiles).where(eq(profiles.id, id));
  if (!before) throw new AdminError("Participant not found.");
  if (before.regionId === regionId) return;
  await tx.update(profiles).set({ regionId, updatedAt: new Date() }).where(eq(profiles.id, id));
  await audit(tx, { actorId, action: "participant.region_change", targetType: "profile", targetId: id, details: { from: before.regionId, to: regionId, reason } });
}

export async function changeParticipantTrack(tx: Executor, actorId: string, id: string, track: Track, reason: string) {
  const [before] = await tx.select({ track: profiles.track }).from(profiles).where(eq(profiles.id, id));
  if (!before) throw new AdminError("Participant not found.");
  if (before.track === track) return;
  await tx.update(profiles).set({ track, updatedAt: new Date() }).where(eq(profiles.id, id));
  await audit(tx, { actorId, action: "participant.track_change", targetType: "profile", targetId: id, details: { from: before.track, to: track, reason } });
}

export async function setParticipantStatus(tx: Executor, actorId: string, id: string, status: "active" | "disabled") {
  if (id === actorId && status === "disabled") throw new AdminError("You cannot disable your own account.");
  const [p] = await tx.select({ status: profiles.status }).from(profiles).where(eq(profiles.id, id));
  if (!p) throw new AdminError("Participant not found.");
  if (status === "active" && p.status === "pending") throw new AdminError("Pending registrations become active when the participant confirms their email.");
  await tx
    .update(profiles)
    .set({ status, updatedAt: new Date(), sessionEpoch: sql`${profiles.sessionEpoch} + 1` })
    .where(eq(profiles.id, id));
  await audit(tx, { actorId, action: status === "disabled" ? "participant.disable" : "participant.enable", targetType: "profile", targetId: id, details: { from: p.status } });
}

export async function signOutEverywhere(tx: Executor, actorId: string, id: string) {
  await tx.update(profiles).set({ sessionEpoch: sql`${profiles.sessionEpoch} + 1` }).where(eq(profiles.id, id));
  await audit(tx, { actorId, action: "participant.sign_out_all", targetType: "profile", targetId: id });
}

/* ─────────────────────────────── Completions & scoring events ─────────────────────────────── */

async function activeConfigId(tx: Executor) {
  const [c] = await tx.select({ id: scoreConfigurations.id }).from(scoreConfigurations).where(eq(scoreConfigurations.status, "active"));
  return c?.id ?? null;
}

/** Records a completion. If an active scoring configuration exists and the activity has a point value, its score event is recorded too. */
export async function recordCompletion(tx: Executor, actorId: string, activityId: string, profileId: string, source: "game_master" | "import" = "game_master") {
  const inserted = await tx
    .insert(restorationCompletions)
    .values({ activityId, profileId, source, recordedBy: actorId })
    .onConflictDoNothing()
    .returning();
  if (!inserted.length) return false;
  const configId = await activeConfigId(tx);
  const [activity] = await tx.select({ points: restorationActivities.points }).from(restorationActivities).where(eq(restorationActivities.id, activityId));
  if (configId && activity?.points != null) {
    await tx
      .insert(scoreEvents)
      .values({ configurationId: configId, profileId, source: "activity", activityId, points: activity.points, createdBy: actorId })
      .onConflictDoNothing();
  }
  return true;
}

export async function removeCompletion(tx: Executor, actorId: string, activityId: string, profileId: string) {
  await tx.delete(restorationCompletions).where(and(eq(restorationCompletions.activityId, activityId), eq(restorationCompletions.profileId, profileId)));
  const configId = await activeConfigId(tx);
  if (configId) {
    await tx
      .delete(scoreEvents)
      .where(and(eq(scoreEvents.configurationId, configId), eq(scoreEvents.profileId, profileId), eq(scoreEvents.activityId, activityId), eq(scoreEvents.source, "activity")));
  }
  await audit(tx, { actorId, action: "completion.remove", targetType: "profile", targetId: profileId, details: { activityId } });
}

export async function bulkRecordCompletions(tx: Executor, actorId: string, activityId: string, emails: string[]) {
  const wanted = [...new Set(emails.map((e) => e.trim().toLowerCase()).filter(Boolean))];
  if (!wanted.length) throw new AdminError("Enter at least one email address.");
  const found = await tx
    .select({ id: profiles.id, email: profiles.email })
    .from(profiles)
    .where(and(inArray(sql`lower(${profiles.email})`, wanted), eq(profiles.status, "active")));
  let recorded = 0;
  for (const p of found) if (await recordCompletion(tx, actorId, activityId, p.id, "import")) recorded++;
  const foundSet = new Set(found.map((f) => f.email.toLowerCase()));
  const missing = wanted.filter((e) => !foundSet.has(e));
  await audit(tx, { actorId, action: "completion.bulk_record", targetType: "restoration_activity", targetId: activityId, details: { requested: wanted.length, recorded, missing: missing.length } });
  return { recorded, already: found.length - recorded, missing };
}

/* ─────────────────────────────── Access codes ─────────────────────────────── */

export async function listCodes(tx: Executor) {
  return tx
    .select({
      id: regionalAccessCodes.id,
      regionId: regionalAccessCodes.regionId,
      hint: regionalAccessCodes.codeHint,
      label: regionalAccessCodes.label,
      status: regionalAccessCodes.status,
      createdAt: regionalAccessCodes.createdAt,
      statusChangedAt: regionalAccessCodes.statusChangedAt,
      registrations: sql<number>`(select count(*)::int from profiles p where p.access_code_id = "regional_access_codes"."id")`,
    })
    .from(regionalAccessCodes)
    .orderBy(asc(regionalAccessCodes.regionId), desc(regionalAccessCodes.createdAt));
}

/** Creates a code and returns the plaintext once. Only its keyed hash and a short hint are stored. */
export async function createCode(tx: Executor, actorId: string, regionId: string, label: string | null) {
  const [region] = await tx.select().from(regions).where(eq(regions.id, regionId));
  if (!region) throw new AdminError("Unknown office.");
  const code = generateAccessCode();
  const [row] = await tx
    .insert(regionalAccessCodes)
    .values({ regionId, codeHash: hashAccessCode(code), codeHint: codeHint(code), label, createdBy: actorId })
    .returning({ id: regionalAccessCodes.id });
  await audit(tx, { actorId, action: "access_code.create", targetType: "access_code", targetId: row.id, details: { region: regionId, label } });
  return { id: row.id, code, regionLabel: region.label };
}

export async function rotateCode(tx: Executor, actorId: string, id: string) {
  const [old] = await tx.select().from(regionalAccessCodes).where(eq(regionalAccessCodes.id, id));
  if (!old) throw new AdminError("Code not found.");
  const created = await createCode(tx, actorId, old.regionId, old.label);
  await tx
    .update(regionalAccessCodes)
    .set({ status: "inactive", replacedBy: created.id, statusChangedAt: new Date() })
    .where(eq(regionalAccessCodes.id, id));
  await audit(tx, { actorId, action: "access_code.rotate", targetType: "access_code", targetId: id, details: { replacedBy: created.id } });
  return created;
}

export async function setCodeStatus(tx: Executor, actorId: string, id: string, status: "active" | "inactive" | "revoked") {
  const [old] = await tx.select().from(regionalAccessCodes).where(eq(regionalAccessCodes.id, id));
  if (!old) throw new AdminError("Code not found.");
  if (old.status === "revoked") throw new AdminError("A revoked code cannot be changed. Create a new code instead.");
  await tx.update(regionalAccessCodes).set({ status, statusChangedAt: new Date() }).where(eq(regionalAccessCodes.id, id));
  await audit(tx, { actorId, action: `access_code.${status === "active" ? "activate" : status === "inactive" ? "deactivate" : "revoke"}`, targetType: "access_code", targetId: id });
}

/* ─────────────────────────────── Stages & activities ─────────────────────────────── */

export async function listStagesWithActivities(tx: Executor) {
  const stages = await tx.select().from(programStages).orderBy(asc(programStages.position));
  const activities = await tx
    .select({
      a: restorationActivities,
      completions: sql<number>`(select count(*)::int from restoration_completions c where c.activity_id = "restoration_activities"."id")`,
    })
    .from(restorationActivities)
    .orderBy(asc(restorationActivities.sortOrder), asc(restorationActivities.createdAt));
  return stages.map((s) => ({ ...s, activities: activities.filter((x) => x.a.stageId === s.id).map((x) => ({ ...x.a, completions: Number(x.completions) })) }));
}

export type StageInput = {
  title: string;
  description: string | null;
  internalLabel: string | null;
  scheduledStart: string | null;
  scheduledEnd: string | null;
  status: "queued" | "active" | "closed";
  contentStatus: "pending" | "ready";
  trackSplit: boolean;
};

export async function updateStage(tx: Executor, actorId: string, id: string, input: StageInput) {
  await tx.update(programStages).set({ ...input, updatedAt: new Date() }).where(eq(programStages.id, id));
  await audit(tx, { actorId, action: "stage.update", targetType: "program_stage", targetId: id, details: input });
}

export type ActivityInput = {
  title: string;
  description: string | null;
  launchUrl: string | null;
  isRequired: boolean;
  points: number | null;
  sortOrder: number;
  contentStatus: "pending" | "ready";
  track: Track | null;
};

export async function createActivity(tx: Executor, actorId: string, stageId: string, input: ActivityInput) {
  const [row] = await tx.insert(restorationActivities).values({ stageId, ...input }).returning({ id: restorationActivities.id });
  await audit(tx, { actorId, action: "activity.create", targetType: "restoration_activity", targetId: row.id, details: { stageId, ...input } });
}

export async function updateActivity(tx: Executor, actorId: string, id: string, input: ActivityInput) {
  await tx.update(restorationActivities).set({ ...input, updatedAt: new Date() }).where(eq(restorationActivities.id, id));
  await audit(tx, { actorId, action: "activity.update", targetType: "restoration_activity", targetId: id, details: input });
}

export async function deleteActivity(tx: Executor, actorId: string, id: string) {
  const [a] = await tx.select().from(restorationActivities).where(eq(restorationActivities.id, id));
  if (!a) return;
  await tx.delete(restorationActivities).where(eq(restorationActivities.id, id));
  await audit(tx, { actorId, action: "activity.delete", targetType: "restoration_activity", targetId: id, details: { title: a.title, stageId: a.stageId } });
}

/* ─────────────────────────────── Evidence ─────────────────────────────── */

/**
 * Every batch with its documents, and the evidence reserve: documents held back in no batch (batch_id null),
 * which no office can see until a Game Master assigns them a batch.
 */
export async function listBatchesAdmin(tx: Executor) {
  const batches = await tx.select().from(evidenceBatches).orderBy(asc(evidenceBatches.number));
  const items = await tx
    .select({
      id: evidenceItems.id,
      code: evidenceItems.code,
      title: evidenceItems.title,
      docType: evidenceItems.docType,
      batchId: evidenceItems.batchId,
      renderer: evidenceItems.renderer,
      classification: evidenceItems.classification,
      isReady: evidenceItems.isReady,
      sortOrder: evidenceItems.sortOrder,
      hasAsset: sql<boolean>`exists (select 1 from evidence_assets a where a.evidence_id = "evidence_items"."id" and a.kind = 'original')`,
    })
    .from(evidenceItems)
    .orderBy(asc(evidenceItems.sortOrder), asc(evidenceItems.code));
  return {
    batches: batches.map((b) => ({ ...b, items: items.filter((i) => i.batchId === b.id) })),
    reserve: items.filter((i) => i.batchId === null),
  };
}

export type BatchInput = { internalTitle: string | null; releaseStageId: string | null; releaseThresholdPct: number | null; autoRelease: boolean; scheduledReleaseAt: Date | null };

export async function updateBatch(tx: Executor, actorId: string, id: string, input: BatchInput) {
  await tx.update(evidenceBatches).set({ ...input, updatedAt: new Date() }).where(eq(evidenceBatches.id, id));
  await audit(tx, { actorId, action: "batch.update", targetType: "evidence_batch", targetId: id, details: { ...input, scheduledReleaseAt: input.scheduledReleaseAt?.toISOString() ?? null } });
}

export async function getEvidenceAdmin(tx: Executor, id: string) {
  const [item] = await tx.select().from(evidenceItems).where(eq(evidenceItems.id, id));
  if (!item) return null;
  const assets = await tx
    .select({ id: evidenceAssets.id, kind: evidenceAssets.kind, mimeType: evidenceAssets.mimeType, byteSize: evidenceAssets.byteSize, createdAt: evidenceAssets.createdAt })
    .from(evidenceAssets)
    .where(eq(evidenceAssets.evidenceId, id));
  const [batch] = item.batchId ? await tx.select({ number: evidenceBatches.number }).from(evidenceBatches).where(eq(evidenceBatches.id, item.batchId)) : [];
  /** null: the document is held in the evidence reserve. */
  return { item, assets, batchNumber: batch?.number ?? null };
}

export type EvidenceInput = {
  code: string;
  title: string;
  docType: string;
  /** null holds the document in the evidence reserve (no batch; never released). */
  batchId: string | null;
  renderer: string;
  classification: Classification | null;
  preparedDate: string | null;
  sortOrder: number;
  isReady: boolean;
  content?: Record<string, unknown>;
};

export async function saveEvidence(tx: Executor, actorId: string, id: string | null, input: EvidenceInput) {
  const [clash] = await tx.select({ id: evidenceItems.id }).from(evidenceItems).where(eq(evidenceItems.code, input.code));
  if (clash && clash.id !== id) throw new AdminError(`Code ${input.code} is already in use.`);
  if (id) {
    await tx.update(evidenceItems).set({ ...input, updatedAt: new Date() }).where(eq(evidenceItems.id, id));
    await audit(tx, { actorId, action: "evidence.update", targetType: "evidence_item", targetId: id, details: { code: input.code, title: input.title, isReady: input.isReady, batchId: input.batchId } });
    return id;
  }
  const [row] = await tx.insert(evidenceItems).values({ ...input, content: input.content ?? {} }).returning({ id: evidenceItems.id });
  await audit(tx, { actorId, action: "evidence.create", targetType: "evidence_item", targetId: row.id, details: { code: input.code, title: input.title } });
  return row.id;
}

export async function deleteEvidence(tx: Executor, actorId: string, id: string) {
  const [item] = await tx.select({ code: evidenceItems.code, title: evidenceItems.title }).from(evidenceItems).where(eq(evidenceItems.id, id));
  if (!item) return;
  await tx.delete(evidenceItems).where(eq(evidenceItems.id, id));
  await audit(tx, { actorId, action: "evidence.delete", targetType: "evidence_item", targetId: id, details: item });
}

export const ASSET_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export const ASSET_MAX_BYTES = 8 * 1024 * 1024;

/** Replaces the evidence item's original file. Images only: they are what the viewer can display. */
export async function uploadEvidenceAsset(tx: Executor, actorId: string, evidenceId: string, file: { type: string; bytes: Uint8Array }) {
  if (!ASSET_TYPES.includes(file.type as (typeof ASSET_TYPES)[number])) throw new AdminError("Upload a PNG, JPEG or WebP image.");
  if (file.bytes.byteLength === 0) throw new AdminError("The file is empty.");
  if (file.bytes.byteLength > ASSET_MAX_BYTES) throw new AdminError("Files must be 8 MB or smaller.");
  if (!looksLike(file.type, file.bytes)) throw new AdminError("The file's contents do not match its type.");
  await tx.delete(evidenceAssets).where(and(eq(evidenceAssets.evidenceId, evidenceId), eq(evidenceAssets.kind, "original")));
  await tx.insert(evidenceAssets).values({ evidenceId, kind: "original", mimeType: file.type, byteSize: file.bytes.byteLength, data: Buffer.from(file.bytes) });
  await audit(tx, { actorId, action: "evidence.asset_upload", targetType: "evidence_item", targetId: evidenceId, details: { mimeType: file.type, bytes: file.bytes.byteLength } });
}

export async function removeEvidenceAsset(tx: Executor, actorId: string, evidenceId: string) {
  await tx.delete(evidenceAssets).where(eq(evidenceAssets.evidenceId, evidenceId));
  await audit(tx, { actorId, action: "evidence.asset_remove", targetType: "evidence_item", targetId: evidenceId });
}

function looksLike(type: string, b: Uint8Array) {
  if (type === "image/png") return b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  if (type === "image/jpeg") return b[0] === 0xff && b[1] === 0xd8;
  if (type === "image/webp") return String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP";
  return false;
}

export async function getAssetAdmin(tx: Executor, evidenceId: string) {
  const [a] = await tx
    .select({ data: evidenceAssets.data, mimeType: evidenceAssets.mimeType })
    .from(evidenceAssets)
    .where(and(eq(evidenceAssets.evidenceId, evidenceId), eq(evidenceAssets.kind, "original")));
  return a ?? null;
}

/* ─────────────────────────────── Regional releases ─────────────────────────────── */

export async function setRelease(tx: Executor, actorId: string, batchId: string, regionId: string, op: "release" | "withhold" | "hold" | "unhold", reason: string) {
  const [row] = await tx
    .select()
    .from(regionalEvidenceReleases)
    .where(and(eq(regionalEvidenceReleases.batchId, batchId), eq(regionalEvidenceReleases.regionId, regionId)));
  if (!row) throw new AdminError("Release record not found.");
  const now = new Date();
  if (op === "release") {
    const [ready] = await tx.select({ n: sql<number>`count(*)::int` }).from(evidenceItems).where(and(eq(evidenceItems.batchId, batchId), eq(evidenceItems.isReady, true)));
    if (!Number(ready?.n)) throw new AdminError("This batch has no documents marked ready. Mark at least one document ready before releasing.");
  }
  const patch =
    op === "release"
      ? { status: "released" as const, source: "manual" as const, releasedAt: now, held: false }
      : op === "withhold"
        ? { status: "withheld" as const, source: null, releasedAt: null, held: true }
        : { held: op === "hold" };
  await tx
    .update(regionalEvidenceReleases)
    .set({ ...patch, updatedAt: now, updatedBy: actorId })
    .where(and(eq(regionalEvidenceReleases.batchId, batchId), eq(regionalEvidenceReleases.regionId, regionId)));
  await audit(tx, { actorId, action: `release.${op}`, targetType: "evidence_batch", targetId: batchId, details: { region: regionId, reason, previous: { status: row.status, held: row.held } } });
}

/* ─────────────────────────────── Scoring ─────────────────────────────── */

export async function listScoreConfigs(tx: Executor) {
  return tx
    .select({
      c: scoreConfigurations,
      events: sql<number>`(select count(*)::int from score_events e where e.configuration_id = "score_configurations"."id")`,
    })
    .from(scoreConfigurations)
    .orderBy(desc(scoreConfigurations.createdAt));
}

export async function createScoreConfig(tx: Executor, actorId: string, input: { name: string; regionalMetric: "total_points" | "average_points"; notes: string | null; secondaryBonusPct: number }) {
  const [row] = await tx.insert(scoreConfigurations).values({ ...input, createdBy: actorId }).returning({ id: scoreConfigurations.id });
  await audit(tx, { actorId, action: "scoring.create", targetType: "score_configuration", targetId: row.id, details: input });
}

/**
 * Rebuilds a configuration's activity and bonus events from recorded completions, simulation submissions and
 * current activity point values, and finale events from marked finale answers (see syncScoreEvents). Adjustments
 * are untouched.
 */
export async function recalculateActivityEvents(tx: Executor, actorId: string, configId: string) {
  await syncScoreEvents(tx, { configId, actorId });
  const [row] = rowsOf<{ n: number }>(await tx.execute(sql`select count(*)::int as n from score_events where configuration_id = ${configId} and source in ('activity', 'bonus', 'finale')`));
  await audit(tx, { actorId, action: "scoring.recalculate", targetType: "score_configuration", targetId: configId, details: { events: Number(row?.n ?? 0) } });
}

/** Sets the bonus percentage for optional secondary-track simulations; an active configuration is recalculated. */
export async function setSecondaryBonusPct(tx: Executor, actorId: string, id: string, pct: number) {
  if (!Number.isFinite(pct) || pct < 0 || pct > 100) throw new AdminError("The bonus percentage must be between 0 and 100.");
  const [c] = await tx.select().from(scoreConfigurations).where(eq(scoreConfigurations.id, id));
  if (!c) throw new AdminError("Configuration not found.");
  if (c.status === "retired") throw new AdminError("A retired configuration cannot be changed.");
  await tx.update(scoreConfigurations).set({ secondaryBonusPct: pct }).where(eq(scoreConfigurations.id, id));
  await audit(tx, { actorId, action: "scoring.secondary_bonus", targetType: "score_configuration", targetId: id, details: { from: Number(c.secondaryBonusPct), to: pct } });
  if (c.status === "active") await recalculateActivityEvents(tx, actorId, id);
}

export async function activateScoreConfig(tx: Executor, actorId: string, id: string) {
  const [c] = await tx.select().from(scoreConfigurations).where(eq(scoreConfigurations.id, id));
  if (!c) throw new AdminError("Configuration not found.");
  if (c.status === "retired") throw new AdminError("A retired configuration cannot be reactivated. Create a new one.");
  await tx.update(scoreConfigurations).set({ status: "retired" }).where(eq(scoreConfigurations.status, "active"));
  await tx.update(scoreConfigurations).set({ status: "active", activatedAt: new Date() }).where(eq(scoreConfigurations.id, id));
  await audit(tx, { actorId, action: "scoring.activate", targetType: "score_configuration", targetId: id, details: { name: c.name } });
  await recalculateActivityEvents(tx, actorId, id);
}

export async function retireScoreConfig(tx: Executor, actorId: string, id: string) {
  await tx.update(scoreConfigurations).set({ status: "retired" }).where(eq(scoreConfigurations.id, id));
  await audit(tx, { actorId, action: "scoring.retire", targetType: "score_configuration", targetId: id });
}

export async function addAdjustment(tx: Executor, actorId: string, configId: string, email: string, points: number, reason: string) {
  const [p] = await tx.select({ id: profiles.id }).from(profiles).where(sql`lower(${profiles.email}) = ${email.trim().toLowerCase()}`);
  if (!p) throw new AdminError("No participant has that email address.");
  const [c] = await tx.select({ status: scoreConfigurations.status }).from(scoreConfigurations).where(eq(scoreConfigurations.id, configId));
  if (!c || c.status === "retired") throw new AdminError("Adjustments can only be added to a draft or active configuration.");
  await tx.insert(scoreEvents).values({ configurationId: configId, profileId: p.id, source: "adjustment", points, reason, createdBy: actorId });
  await audit(tx, { actorId, action: "scoring.adjustment", targetType: "profile", targetId: p.id, details: { configId, points, reason } });
}

export async function listAdjustments(tx: Executor, configId: string) {
  return tx
    .select({ id: scoreEvents.id, points: scoreEvents.points, reason: scoreEvents.reason, createdAt: scoreEvents.createdAt, name: profiles.fullName, email: profiles.email })
    .from(scoreEvents)
    .innerJoin(profiles, eq(profiles.id, scoreEvents.profileId))
    .where(and(eq(scoreEvents.configurationId, configId), eq(scoreEvents.source, "adjustment")))
    .orderBy(desc(scoreEvents.createdAt))
    .limit(50);
}

/* ─────────────────────────────── Settings ─────────────────────────────── */

export async function getSettings(tx: Executor) {
  const [settings] = await tx.select().from(programSettings).limit(1);
  const regionRows = await tx.select().from(regions).orderBy(asc(regions.sortOrder));
  const [finale] = await tx.select().from(finaleConfiguration).limit(1);
  return { settings, regions: regionRows, finale };
}

export async function updateSettings(
  tx: Executor,
  actorId: string,
  input: { programName: string; programStartDate: string | null; defaultReleaseThresholdPct: number; releaseDenominator: "active_registered" | "expected_roster"; expected: Record<string, number | null> },
) {
  const { expected, ...settings } = input;
  await tx.update(programSettings).set({ ...settings, updatedAt: new Date(), updatedBy: actorId });
  for (const [regionId, n] of Object.entries(expected)) await tx.update(regions).set({ expectedParticipants: n }).where(eq(regions.id, regionId));
  await audit(tx, { actorId, action: "settings.update", targetType: "program_settings", details: input });
}

export async function updateCanon(tx: Executor, actorId: string, canon: StoryCanon) {
  await tx.update(programSettings).set({ storyCanon: canon, updatedAt: new Date(), updatedBy: actorId });
  await audit(tx, { actorId, action: "settings.story_canon", targetType: "program_settings", details: canon });
}


/* ─────────────────────────────── Game Masters & audit ─────────────────────────────── */

export async function setGameMaster(tx: Executor, actorId: string, profileId: string, grant: boolean) {
  if (!grant && profileId === actorId) throw new AdminError("You cannot remove your own Game Master role.");
  if (grant) await tx.insert(userRoles).values({ profileId, role: "game_master", grantedBy: actorId }).onConflictDoNothing();
  else await tx.delete(userRoles).where(eq(userRoles.profileId, profileId));
  await audit(tx, { actorId, action: grant ? "role.grant_game_master" : "role.revoke_game_master", targetType: "profile", targetId: profileId });
}

export const AUDIT_PAGE = 50;

export async function listAudit(tx: Executor, page: number, action?: string) {
  const where = action ? ilike(adminAuditLog.action, `${action}%`) : undefined;
  const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(adminAuditLog).where(where);
  const rows = await tx
    .select({ log: adminAuditLog, actorName: profiles.fullName })
    .from(adminAuditLog)
    .leftJoin(profiles, eq(profiles.id, adminAuditLog.actorId))
    .where(where)
    .orderBy(desc(adminAuditLog.createdAt))
    .limit(AUDIT_PAGE)
    .offset((page - 1) * AUDIT_PAGE);
  return { total: Number(n), rows };
}

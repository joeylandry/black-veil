import "server-only";
import { and, eq, sql } from "drizzle-orm";
import type { AppDb, Executor } from "@/lib/db/driver";
import { rowsOf } from "@/lib/db/driver";
import { withParticipant } from "@/lib/db/context";
import {
  evidenceBatches,
  programStages,
  restorationActivities,
  restorationAttempts,
  restorationCompletions,
  scoreConfigurations,
  simulationSubmissions,
  simulationWorkspaces,
  type CriterionResult,
  type Track,
} from "@/lib/db/schema";
import { activityContent } from "@/simulations/registry";
import type { ActivityContent, Answers, TaskAnswer } from "@/simulations/types";
import { audit } from "./audit";
import { syncScoreEvents } from "./scores";
import { gradeActivity } from "./grading";
import { consumeRateLimit } from "./rate-limit";
import { evaluateReleases, getReleaseProgress } from "./releases";
import { runSandboxQuery, type SqlResult } from "./sql-sandbox";

/**
 * Restoration Bench simulations: access rules, autosaved workspaces, the single scored submission, and score
 * synchronisation. All decisions are made here, on the server, from the database and the code-defined content.
 *
 * Access
 *   - Primary activity: shared (track null) or the participant's own track. Open while its stage is active.
 *   - Secondary activity: the other track. Optional, bonus only, and locked until the participant has completed
 *     every required primary activity of the stage. Never counts towards progress or releases.
 *   - Closed stages are read-only (participants can review what they submitted); queued stages are locked.
 * Submission
 *   - One per participant per activity (primary key). It is graded on the server, records the completion that
 *     drives the existing regional release rules, logs an attempt and synchronises score events.
 */

export class SimError extends Error {
  constructor(
    message: string,
    public status = 400,
    /** Extra JSON fields for the response (never secrets). */
    public data?: Record<string, unknown>,
  ) {
    super(message);
  }
}

export type Participant = { id: string; track: Track | null; regionId: string | null };
export type Role = "primary" | "secondary";
export type AccessState = "open" | "readonly" | "locked";

export type SimAccess = {
  activityId: string;
  stageId: string;
  stagePosition: number;
  stageStatus: "queued" | "active" | "closed";
  content: ActivityContent;
  role: Role;
  state: AccessState;
  /** Participant-facing reason when locked or read-only. */
  reason: string | null;
  points: number | null;
};

/** Loads an activity with its stage and decides what this participant may do with it. */
export async function getAccess(db: Executor, user: Participant, activityId: string): Promise<SimAccess> {
  if (!/^[0-9a-f-]{36}$/i.test(activityId)) throw new SimError("Not found", 404);
  const [row] = await db
    .select({
      id: restorationActivities.id,
      key: restorationActivities.simulationKey,
      track: restorationActivities.track,
      points: restorationActivities.points,
      stageId: programStages.id,
      position: programStages.position,
      status: programStages.status,
    })
    .from(restorationActivities)
    .innerJoin(programStages, eq(programStages.id, restorationActivities.stageId))
    .where(eq(restorationActivities.id, activityId));
  const content = activityContent(row?.key);
  if (!row || !content) throw new SimError("Not found", 404);

  const role: Role = row.track && row.track !== user.track ? "secondary" : "primary";
  let state: AccessState = row.status === "active" ? "open" : row.status === "closed" ? "readonly" : "locked";
  let reason: string | null = state === "locked" ? "This restoration has not opened yet." : state === "readonly" ? "This restoration is closed. You can review your work, but not change it." : null;

  if (row.track && !user.track) {
    state = "locked";
    reason = "Your track has not been assigned yet. Ask your Game Master.";
  } else if (role === "secondary" && state === "open") {
    const outstanding = rowsOf<{ n: number }>(
      await db.execute(sql`
        select count(*)::int as n from restoration_activities a
        where a.stage_id = ${row.stageId} and a.is_required and (a.track is null or a.track = ${user.track})
          and not exists (select 1 from restoration_completions c where c.activity_id = a.id and c.profile_id = ${user.id})`),
    )[0]?.n;
    if (Number(outstanding ?? 0) > 0) {
      state = "locked";
      reason = "Bonus activity. It opens once you have completed your own track's restoration in this stage.";
    }
  }
  return { activityId: row.id, stageId: row.stageId, stagePosition: row.position, stageStatus: row.status, content, role, state, reason, points: row.points === null ? null : Number(row.points) };
}

/* ─────────────────────────────── Workspace (autosave) ─────────────────────────────── */

export type Workspace = { status: "in_progress" | "submitted"; state: WorkspaceState; revision: number; startedAt: Date; updatedAt: Date } | null;
export type WorkspaceState = { answers: Answers; ui?: Record<string, unknown> };

/** The participant's own workspace, read under row level security. */
export async function getWorkspace(db: AppDb, userId: string, activityId: string): Promise<Workspace> {
  return withParticipant(db, userId, async (tx) => {
    const [w] = await tx
      .select({ status: simulationWorkspaces.status, state: simulationWorkspaces.state, revision: simulationWorkspaces.revision, startedAt: simulationWorkspaces.startedAt, updatedAt: simulationWorkspaces.updatedAt })
      .from(simulationWorkspaces)
      .where(and(eq(simulationWorkspaces.activityId, activityId), eq(simulationWorkspaces.profileId, userId)));
    return w ? { ...w, state: (w.state ?? { answers: {} }) as WorkspaceState } : null;
  });
}

const MAX_STATE = 380_000;

/**
 * Saves a draft as the participant (RLS allows writing only their own in-progress workspace). Optimistic
 * concurrency: the write succeeds only if `baseRevision` is the stored revision, so two open tabs cannot
 * silently overwrite each other.
 */
export async function saveDraft(db: AppDb, user: Participant, activityId: string, state: WorkspaceState, baseRevision: number) {
  const access = await getAccess(db, user, activityId);
  if (access.state !== "open") throw new SimError(access.reason ?? "This activity is not open.", 403);
  const json = JSON.stringify(state);
  if (json.length > MAX_STATE) throw new SimError("Your workspace is too large to save. Remove some content and try again.", 413);
  return withParticipant(db, user.id, async (tx) => {
    const [existing] = await tx
      .select({ status: simulationWorkspaces.status, revision: simulationWorkspaces.revision })
      .from(simulationWorkspaces)
      .where(and(eq(simulationWorkspaces.activityId, activityId), eq(simulationWorkspaces.profileId, user.id)));
    if (!existing) {
      await tx.insert(simulationWorkspaces).values({ activityId, profileId: user.id, state, revision: 1, contentVersion: access.content.contentVersion });
      return { revision: 1, savedAt: new Date() };
    }
    if (existing.status !== "in_progress") throw new SimError("This activity has already been submitted.", 409);
    if (existing.revision !== baseRevision) throw new SimError("Your work was saved from another window or an earlier visit to this page.", 409, { revision: existing.revision });
    const now = new Date();
    await tx
      .update(simulationWorkspaces)
      .set({ state, revision: existing.revision + 1, updatedAt: now })
      .where(and(eq(simulationWorkspaces.activityId, activityId), eq(simulationWorkspaces.profileId, user.id), eq(simulationWorkspaces.revision, existing.revision)));
    return { revision: existing.revision + 1, savedAt: now };
  });
}

/* ─────────────────────────────── SQL workbench ─────────────────────────────── */

export async function runSql(db: AppDb, user: Participant, activityId: string, taskOrResource: string, query: string): Promise<SqlResult> {
  const access = await getAccess(db, user, activityId);
  if (access.state === "locked") throw new SimError(access.reason ?? "Locked", 403);
  const task = access.content.tasks.find((t) => t.id === taskOrResource);
  const resource = access.content.resources.find((r) => r.id === taskOrResource);
  const sandbox = task?.kind === "sql" ? task.sandbox : resource?.kind === "schema" ? resource.sandbox : null;
  if (!sandbox) throw new SimError("There is no database for this task.", 404);
  if (query.length > 8000) throw new SimError("That query is too long.", 413);
  if (!(await consumeRateLimit(db, `sql:${user.id}`, 40, 60))) throw new SimError("Too many queries in a minute. Wait a moment and try again.", 429);
  return runSandboxQuery(sandbox, query);
}

/* ─────────────────────────────── Submission ─────────────────────────────── */

const KINDS = new Set(["single", "multi", "grid", "order", "sql", "code", "testcases", "diagram", "text", "stories", "form", "linereview", "terminal", "api", "pipeline"]);

/** Keeps only answers for this activity's tasks, of the right kind. Shapes are re-checked defensively by the grader. */
export function sanitiseAnswers(content: ActivityContent, raw: unknown): Answers {
  if (!raw || typeof raw !== "object") return {};
  const out: Answers = {};
  for (const task of content.tasks) {
    const a = (raw as Record<string, unknown>)[task.id] as TaskAnswer | undefined;
    if (a && typeof a === "object" && KINDS.has(a.kind) && a.kind === task.kind) out[task.id] = a;
  }
  return out;
}

export type SubmitResult = { autoPoints: number; autoMax: number; reviewMax: number; criteria: CriterionResult[]; role: Role };

export async function submit(db: AppDb, user: Participant, activityId: string, rawAnswers: unknown): Promise<SubmitResult> {
  const access = await getAccess(db, user, activityId);
  if (access.state !== "open") throw new SimError(access.reason ?? "This activity is not open.", 403);
  if (JSON.stringify(rawAnswers ?? {}).length > MAX_STATE) throw new SimError("Your submission is too large.", 413);
  if (!(await consumeRateLimit(db, `submit:${user.id}`, 6, 60))) throw new SimError("Please wait a moment before submitting again.", 429);
  const answers = sanitiseAnswers(access.content, rawAnswers);

  const [already] = await db
    .select({ at: simulationSubmissions.submittedAt })
    .from(simulationSubmissions)
    .where(and(eq(simulationSubmissions.activityId, activityId), eq(simulationSubmissions.profileId, user.id)));
  if (already) throw new SimError("You have already submitted this activity.", 409);

  const grade = await gradeActivity(access.content, answers);
  const reviewStatus = grade.reviewMax > 0 ? "pending" : "not_required";

  await db.transaction(async (tx) => {
    const inserted = await tx
      .insert(simulationSubmissions)
      .values({
        activityId,
        profileId: user.id,
        role: access.role,
        answers: answers as Record<string, unknown>,
        contentVersion: access.content.contentVersion,
        autoPoints: grade.autoPoints,
        autoMax: grade.autoMax,
        reviewMax: grade.reviewMax,
        reviewStatus,
        criteria: grade.criteria,
      })
      .onConflictDoNothing()
      .returning({ id: simulationSubmissions.activityId });
    if (!inserted.length) throw new SimError("You have already submitted this activity.", 409);
    await tx.insert(restorationCompletions).values({ activityId, profileId: user.id, source: "simulation" }).onConflictDoNothing();
    await tx.insert(restorationAttempts).values({
      activityId,
      profileId: user.id,
      status: "submitted",
      score: grade.autoPoints,
      details: { simulation: access.content.key, role: access.role, autoMax: grade.autoMax, reviewMax: grade.reviewMax },
    });
    await tx
      .insert(simulationWorkspaces)
      .values({ activityId, profileId: user.id, status: "submitted", state: { answers }, revision: 1, submittedAt: new Date(), contentVersion: access.content.contentVersion })
      .onConflictDoUpdate({ target: [simulationWorkspaces.activityId, simulationWorkspaces.profileId], set: { status: "submitted", state: { answers }, submittedAt: new Date(), updatedAt: new Date() } });
    await syncScoreEvents(tx, { profileId: user.id, activityId });
  });

  // Primary completions can move the office past a release threshold. Releases are idempotent and audited.
  if (access.role === "primary") await evaluateReleases(db).catch((e) => console.error("[releases] after submission", e));
  return { ...grade, role: access.role };
}

/* ─────────────────────────────── Results ─────────────────────────────── */

export type Submission = typeof simulationSubmissions.$inferSelect;

export async function getSubmission(db: AppDb, userId: string, activityId: string): Promise<Submission | null> {
  return withParticipant(db, userId, async (tx) => {
    const [s] = await tx
      .select()
      .from(simulationSubmissions)
      .where(and(eq(simulationSubmissions.activityId, activityId), eq(simulationSubmissions.profileId, userId)));
    return s ?? null;
  });
}

/** Points this submission is worth now (reviewed work included), before any bonus scaling. */
export function earnedFraction(s: Pick<Submission, "autoPoints" | "autoMax" | "reviewMax" | "reviewPoints">) {
  const max = Number(s.autoMax) + Number(s.reviewMax);
  return max > 0 ? (Number(s.autoPoints) + Number(s.reviewPoints ?? 0)) / max : 1;
}

/** Criteria with Game Master ratings merged in (the stored criteria hold the automatic results). */
export function criteriaWithReview(s: Pick<Submission, "criteria" | "review" | "reviewStatus">): CriterionResult[] {
  const ratings = (s.review?.ratings ?? {}) as Record<string, number>;
  return (s.criteria ?? []).map((c) => {
    if (c.kind !== "review" || s.reviewStatus !== "reviewed") return c;
    const pts = Number(ratings[c.id] ?? 0);
    return { ...c, points: pts, status: pts >= c.max ? "met" : pts > 0 ? "partial" : "not_met" };
  });
}

/**
 * Office progress towards the evidence batch released by this stage: aggregate counts only, from real data.
 * Returns null when no batch is linked to the stage.
 */
export async function regionProgressForStage(db: AppDb, stageId: string, regionId: string | null) {
  if (!regionId) return null;
  const [batch] = await db.select({ id: evidenceBatches.id, number: evidenceBatches.number }).from(evidenceBatches).where(eq(evidenceBatches.releaseStageId, stageId));
  if (!batch) return null;
  const p = (await getReleaseProgress(db)).find((r) => r.batchId === batch.id && r.regionId === regionId);
  if (!p) return null;
  return { batchNumber: batch.number, released: p.status === "released", completers: p.completers, denominator: p.denominator, pct: p.pct, threshold: p.threshold };
}

/* ─────────────────────────────── Scores ─────────────────────────────── */

/* ─────────────────────────────── Game Master review ─────────────────────────────── */

export async function reviewSubmission(
  tx: Executor,
  actorId: string,
  input: { activityId: string; profileId: string; ratings: Record<string, number>; comment: string },
) {
  const [s] = await tx
    .select()
    .from(simulationSubmissions)
    .where(and(eq(simulationSubmissions.activityId, input.activityId), eq(simulationSubmissions.profileId, input.profileId)));
  if (!s) throw new SimError("Submission not found.", 404);
  if (s.reviewStatus === "not_required") throw new SimError("This submission has no reviewed work.");
  const ratings: Record<string, number> = {};
  let total = 0;
  for (const c of s.criteria.filter((x) => x.kind === "review")) {
    const v = Number(input.ratings[c.id]);
    if (!Number.isFinite(v) || v < 0 || v > c.max) throw new SimError(`Rate “${c.label}” between 0 and ${c.max}.`);
    ratings[c.id] = Math.round(v * 2) / 2;
    total += ratings[c.id];
  }
  await tx
    .update(simulationSubmissions)
    .set({ reviewPoints: Math.min(total, Number(s.reviewMax)), reviewStatus: "reviewed", review: { ratings, comment: input.comment.slice(0, 4000) }, reviewedBy: actorId, reviewedAt: new Date() })
    .where(and(eq(simulationSubmissions.activityId, input.activityId), eq(simulationSubmissions.profileId, input.profileId)));
  await syncScoreEvents(tx, { profileId: input.profileId, activityId: input.activityId, actorId });
  await audit(tx, { actorId, action: s.reviewStatus === "reviewed" ? "simulation.review_update" : "simulation.review", targetType: "profile", targetId: input.profileId, details: { activityId: input.activityId, reviewPoints: total } });
}

/**
 * Reopens a submission so the participant can work and submit again (e.g. after a technical problem). Removes
 * the submission, the completion it recorded and its score events; keeps the draft. Audited. Releases already
 * made stay made (releases are sticky).
 */
export async function reopenSubmission(db: AppDb, actorId: string, input: { activityId: string; profileId: string; reason: string }) {
  if (!input.reason.trim()) throw new SimError("Give a reason for reopening.");
  await db.transaction(async (tx) => {
    const deleted = await tx
      .delete(simulationSubmissions)
      .where(and(eq(simulationSubmissions.activityId, input.activityId), eq(simulationSubmissions.profileId, input.profileId)))
      .returning({ auto: simulationSubmissions.autoPoints });
    if (!deleted.length) throw new SimError("Submission not found.", 404);
    await tx.delete(restorationCompletions).where(and(eq(restorationCompletions.activityId, input.activityId), eq(restorationCompletions.profileId, input.profileId), eq(restorationCompletions.source, "simulation")));
    await tx
      .update(simulationWorkspaces)
      .set({ status: "in_progress", submittedAt: null, updatedAt: new Date() })
      .where(and(eq(simulationWorkspaces.activityId, input.activityId), eq(simulationWorkspaces.profileId, input.profileId)));
    await syncScoreEvents(tx, { profileId: input.profileId, activityId: input.activityId, actorId });
    await audit(tx, { actorId, action: "simulation.reopen", targetType: "profile", targetId: input.profileId, details: { activityId: input.activityId, reason: input.reason.slice(0, 500), previousAutoPoints: deleted[0].auto } });
  });
}

/** The active scoring configuration's bonus percentage for secondary-track work (50 when none is active). */
export async function activeBonusPct(db: AppDb) {
  const [c] = await db.select({ pct: scoreConfigurations.secondaryBonusPct }).from(scoreConfigurations).where(eq(scoreConfigurations.status, "active")).limit(1);
  return c ? Number(c.pct) : 50;
}

/** The activity row for a code-defined simulation. */
export async function activityIdForKey(db: AppDb, key: string) {
  const [row] = await db.select({ id: restorationActivities.id }).from(restorationActivities).where(eq(restorationActivities.simulationKey, key));
  return row?.id ?? null;
}

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireGameMaster } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db/client";
import { withGameMaster } from "@/lib/db/context";
import type { Executor } from "@/lib/db/driver";
import { CLASSIFICATIONS } from "@/lib/db/schema";
import * as admin from "@/server/admin";
import { evaluateReleases } from "@/server/releases";
import * as finale from "@/server/finale";
import { reopenSubmission, reviewSubmission, SimError } from "@/server/simulations";

/* ───────────── plumbing ───────────── */

function withParam(path: string, key: string, value: string) {
  const url = new URL(path, "http://x");
  url.searchParams.delete("notice");
  url.searchParams.delete("error");
  url.searchParams.set(key, value);
  return url.pathname + url.search;
}

function errorMessage(e: unknown): string | null {
  if (e instanceof admin.AdminError || e instanceof SimError || e instanceof finale.FinaleError) return e.message;
  if (e instanceof z.ZodError) return e.issues.map((i) => `${i.path.join(".") || "Input"}: ${i.message}`).join("; ");
  const code = (e as { code?: string; cause?: { code?: string } })?.code ?? (e as { cause?: { code?: string } })?.cause?.code;
  if (code === "23505") return "That value is already in use.";
  if (code === "23503") return "That record is still referenced elsewhere and cannot be removed.";
  return null;
}

/**
 * Runs a Game Master change as the bv_game_master role, then returns to `path` with a result message.
 * With `evaluate`, release rules are re-applied afterwards (outside the transaction).
 */
async function run(
  path: string,
  fn: (tx: Executor, actorId: string) => Promise<string | void | { message: string; path: string }>,
  opts: { evaluate?: boolean } = {},
) {
  const gm = await requireGameMaster();
  const db = await getDb();
  let target: string;
  try {
    const result = await withGameMaster(db, gm.id, (tx) => fn(tx, gm.id));
    if (opts.evaluate) await evaluateReleases(db);
    target = typeof result === "object" ? withParam(result.path, "notice", result.message) : withParam(path, "notice", result || "Saved.");
  } catch (e) {
    const msg = errorMessage(e);
    if (!msg) throw e;
    target = withParam(path, "error", msg);
  }
  revalidatePath("/", "layout");
  redirect(target);
}

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const optStr = (fd: FormData, k: string) => str(fd, k) || null;
const optNum = (fd: FormData, k: string) => (str(fd, k) === "" ? null : Number(str(fd, k)));
const bool = (fd: FormData, k: string) => fd.get(k) === "on" || fd.get(k) === "true";
const back = (fd: FormData, fallback: string) => {
  const b = str(fd, "back");
  return b.startsWith("/admin") ? b : fallback;
};

/* ───────────── participants ───────────── */

export async function changeRegionAction(fd: FormData) {
  const id = z.uuid().parse(str(fd, "id"));
  await run(`/admin/participants/${id}`, async (tx, actor) => {
    await admin.changeParticipantRegion(tx, actor, id, str(fd, "regionId"), str(fd, "reason"));
    return "Office updated. Evidence visibility follows the new office immediately.";
  }, { evaluate: true });
}

export async function changeTrackAction(fd: FormData) {
  const id = z.uuid().parse(str(fd, "id"));
  const track = z.enum(["swe", "sa"]).parse(str(fd, "track"));
  await run(`/admin/participants/${id}`, async (tx, actor) => {
    await admin.changeParticipantTrack(tx, actor, id, track, str(fd, "reason"));
    return "Track updated. Restoration progress now follows the new track.";
  }, { evaluate: true });
}

export async function setParticipantStatusAction(fd: FormData) {
  const id = z.uuid().parse(str(fd, "id"));
  const status = z.enum(["active", "disabled"]).parse(str(fd, "status"));
  await run(`/admin/participants/${id}`, async (tx, actor) => {
    await admin.setParticipantStatus(tx, actor, id, status);
    return status === "disabled" ? "Participant disabled and signed out." : "Participant re-enabled.";
  }, { evaluate: true });
}

export async function signOutEverywhereAction(fd: FormData) {
  const id = z.uuid().parse(str(fd, "id"));
  await run(`/admin/participants/${id}`, async (tx, actor) => {
    await admin.signOutEverywhere(tx, actor, id);
    return "All of this participant's sessions were signed out.";
  });
}

export async function setGameMasterAction(fd: FormData) {
  const id = z.uuid().parse(str(fd, "id"));
  const grant = str(fd, "grant") === "true";
  await run(`/admin/participants/${id}`, async (tx, actor) => {
    await admin.setGameMaster(tx, actor, id, grant);
    return grant ? "Game Master role granted." : "Game Master role removed.";
  }, { evaluate: true });
}

export async function toggleCompletionAction(fd: FormData) {
  const profileId = z.uuid().parse(str(fd, "profileId"));
  const activityId = z.uuid().parse(str(fd, "activityId"));
  const complete = str(fd, "complete") === "true";
  await run(back(fd, `/admin/participants/${profileId}`), async (tx, actor) => {
    if (complete) {
      await admin.recordCompletion(tx, actor, activityId, profileId);
      const { audit } = await import("@/server/audit");
      await audit(tx, { actorId: actor, action: "completion.record", targetType: "profile", targetId: profileId, details: { activityId } });
      return "Completion recorded.";
    }
    await admin.removeCompletion(tx, actor, activityId, profileId);
    return "Completion removed.";
  }, { evaluate: true });
}

export async function bulkCompletionsAction(fd: FormData) {
  const activityId = z.uuid().parse(str(fd, "activityId"));
  const emails = str(fd, "emails").split(/[\s,;]+/);
  await run("/admin/program", async (tx, actor) => {
    const r = await admin.bulkRecordCompletions(tx, actor, activityId, emails);
    return `Recorded ${r.recorded} completion${r.recorded === 1 ? "" : "s"}${r.already ? `, ${r.already} already recorded` : ""}${r.missing.length ? `. Not found or not active: ${r.missing.slice(0, 8).join(", ")}${r.missing.length > 8 ? "…" : ""}` : ""}.`;
  }, { evaluate: true });
}

/* ───────────── access codes (plaintext is returned once, never stored) ───────────── */

export type CodeResult = { code?: string; region?: string; error?: string } | null;

export async function createCodeAction(_prev: CodeResult, fd: FormData): Promise<CodeResult> {
  const gm = await requireGameMaster();
  try {
    const r = await withGameMaster(await getDb(), gm.id, (tx) => admin.createCode(tx, gm.id, str(fd, "regionId"), optStr(fd, "label")));
    revalidatePath("/admin/codes");
    return { code: r.code, region: r.regionLabel };
  } catch (e) {
    const msg = errorMessage(e);
    if (!msg) throw e;
    return { error: msg };
  }
}

export async function rotateCodeAction(_prev: CodeResult, fd: FormData): Promise<CodeResult> {
  const gm = await requireGameMaster();
  try {
    const id = z.uuid().parse(str(fd, "id"));
    const r = await withGameMaster(await getDb(), gm.id, (tx) => admin.rotateCode(tx, gm.id, id));
    revalidatePath("/admin/codes");
    return { code: r.code, region: r.regionLabel };
  } catch (e) {
    const msg = errorMessage(e);
    if (!msg) throw e;
    return { error: msg };
  }
}

export async function setCodeStatusAction(fd: FormData) {
  const id = z.uuid().parse(str(fd, "id"));
  const status = z.enum(["active", "inactive", "revoked"]).parse(str(fd, "status"));
  await run("/admin/codes", async (tx, actor) => {
    await admin.setCodeStatus(tx, actor, id, status);
    return status === "revoked" ? "Code revoked." : status === "inactive" ? "Code deactivated." : "Code reactivated.";
  });
}

/* ───────────── stages & activities ───────────── */

const stageSchema = z.object({
  title: z.string().min(1).max(120),
  description: z.string().max(4000).nullable(),
  internalLabel: z.string().max(200).nullable(),
  scheduledStart: z.iso.date().nullable(),
  scheduledEnd: z.iso.date().nullable(),
  status: z.enum(["queued", "active", "closed"]),
  contentStatus: z.enum(["pending", "ready"]),
  trackSplit: z.boolean(),
});

export async function updateStageAction(fd: FormData) {
  const id = z.uuid().parse(str(fd, "id"));
  await run(`/admin/program?stage=${id}`, async (tx, actor) => {
    const input = stageSchema.parse({
      title: str(fd, "title"),
      description: optStr(fd, "description"),
      internalLabel: optStr(fd, "internalLabel"),
      scheduledStart: optStr(fd, "scheduledStart"),
      scheduledEnd: optStr(fd, "scheduledEnd"),
      status: str(fd, "status"),
      contentStatus: str(fd, "contentStatus"),
      trackSplit: bool(fd, "trackSplit"),
    });
    await admin.updateStage(tx, actor, id, input);
    return "Stage saved.";
  });
}

const activitySchema = z.object({
  title: z.string().min(1).max(160),
  description: z.string().max(4000).nullable(),
  launchUrl: z.url({ protocol: /^https?$/ }).nullable(),
  isRequired: z.boolean(),
  points: z.number().min(-100000).max(100000).nullable(),
  sortOrder: z.number().int(),
  contentStatus: z.enum(["pending", "ready"]),
  track: z.enum(["swe", "sa"]).nullable(),
});

function activityInput(fd: FormData) {
  return activitySchema.parse({
    title: str(fd, "title"),
    description: optStr(fd, "description"),
    launchUrl: optStr(fd, "launchUrl"),
    isRequired: bool(fd, "isRequired"),
    points: optNum(fd, "points"),
    sortOrder: Number(str(fd, "sortOrder") || 0),
    contentStatus: str(fd, "contentStatus") || "pending",
    track: optStr(fd, "track"),
  });
}

export async function createActivityAction(fd: FormData) {
  const stageId = z.uuid().parse(str(fd, "stageId"));
  await run(`/admin/program?stage=${stageId}`, async (tx, actor) => {
    await admin.createActivity(tx, actor, stageId, activityInput(fd));
    return "Activity added.";
  }, { evaluate: true });
}

export async function updateActivityAction(fd: FormData) {
  const id = z.uuid().parse(str(fd, "id"));
  await run(back(fd, "/admin/program"), async (tx, actor) => {
    await admin.updateActivity(tx, actor, id, activityInput(fd));
    return "Activity saved. Point changes apply to the scoreboard after Recalculate on the Scoring page.";
  }, { evaluate: true });
}

export async function deleteActivityAction(fd: FormData) {
  const id = z.uuid().parse(str(fd, "id"));
  await run(back(fd, "/admin/program"), async (tx, actor) => {
    await admin.deleteActivity(tx, actor, id);
    return "Activity deleted.";
  });
}

/* ───────────── evidence ───────────── */

export async function updateBatchAction(fd: FormData) {
  const id = z.uuid().parse(str(fd, "id"));
  await run("/admin/evidence", async (tx, actor) => {
    const threshold = optNum(fd, "releaseThresholdPct");
    if (threshold !== null && (threshold <= 0 || threshold > 100)) throw new admin.AdminError("Threshold must be between 1 and 100.");
    const when = optStr(fd, "scheduledReleaseAt");
    await admin.updateBatch(tx, actor, id, {
      internalTitle: optStr(fd, "internalTitle"),
      releaseStageId: optStr(fd, "releaseStageId"),
      releaseThresholdPct: threshold,
      autoRelease: bool(fd, "autoRelease"),
      scheduledReleaseAt: when ? new Date(when) : null,
    });
    return "Batch release rule saved.";
  }, { evaluate: true });
}

const evidenceSchema = z.object({
  code: z.string().regex(/^[A-Z]{2,4}-[0-9]{3}$/, "Use a code like BV-010"),
  title: z.string().min(1).max(200),
  docType: z.string().min(1).max(60),
  batchId: z.uuid().nullable(),
  renderer: z.string().min(1).max(40),
  classification: z.enum(CLASSIFICATIONS).nullable(),
  preparedDate: z.iso.date().nullable(),
  sortOrder: z.number().int(),
  isReady: z.boolean(),
});

export async function saveEvidenceAction(fd: FormData) {
  const id = optStr(fd, "id");
  const input = {
    code: str(fd, "code").toUpperCase(),
    title: str(fd, "title"),
    docType: str(fd, "docType"),
    // An empty choice is the evidence reserve: the document is kept but belongs to no batch.
    batchId: optStr(fd, "batchId"),
    renderer: str(fd, "renderer") || "asset",
    classification: optStr(fd, "classification"),
    preparedDate: optStr(fd, "preparedDate"),
    sortOrder: Number(str(fd, "sortOrder") || 0),
    isReady: bool(fd, "isReady"),
  };
  const contentRaw = fd.get("content");
  await run(id ? `/admin/evidence/${id}` : "/admin/evidence/new", async (tx, actor) => {
    const parsed = evidenceSchema.parse(input);
    let content: Record<string, unknown> | undefined;
    if (typeof contentRaw === "string" && contentRaw.trim()) {
      try {
        content = JSON.parse(contentRaw);
      } catch {
        throw new admin.AdminError("Structured content is not valid JSON.");
      }
    }
    const saved = await admin.saveEvidence(tx, actor, id, { ...parsed, ...(content ? { content } : {}) });
    return id ? "Document saved." : { message: `Document ${parsed.code} created.`, path: `/admin/evidence/${saved}` };
  });
}

export async function uploadAssetAction(fd: FormData) {
  const id = z.uuid().parse(str(fd, "id"));
  const file = fd.get("file");
  await run(`/admin/evidence/${id}`, async (tx, actor) => {
    if (!(file instanceof File) || file.size === 0) throw new admin.AdminError("Choose an image file to upload.");
    await admin.uploadEvidenceAsset(tx, actor, id, { type: file.type, bytes: new Uint8Array(await file.arrayBuffer()) });
    return "File uploaded.";
  });
}

export async function removeAssetAction(fd: FormData) {
  const id = z.uuid().parse(str(fd, "id"));
  await run(`/admin/evidence/${id}`, async (tx, actor) => {
    await admin.removeEvidenceAsset(tx, actor, id);
    return "File removed.";
  });
}

export async function deleteEvidenceAction(fd: FormData) {
  const id = z.uuid().parse(str(fd, "id"));
  await run("/admin/evidence", async (tx, actor) => {
    await admin.deleteEvidence(tx, actor, id);
    return "Document deleted.";
  });
}

/* ───────────── releases ───────────── */

export async function setReleaseAction(fd: FormData) {
  const batchId = z.uuid().parse(str(fd, "batchId"));
  const regionId = z.string().min(1).parse(str(fd, "regionId"));
  const op = z.enum(["release", "withhold", "hold", "unhold"]).parse(str(fd, "op"));
  const reason = str(fd, "reason");
  await run(back(fd, "/admin/releases"), async (tx, actor) => {
    if ((op === "release" || op === "withhold") && !reason) throw new admin.AdminError("A reason is required.");
    await admin.setRelease(tx, actor, batchId, regionId, op, reason);
    return { release: "Batch released to the office.", withhold: "Batch withheld from the office and placed on hold.", hold: "Automatic release paused for this office.", unhold: "Automatic release resumed for this office." }[op];
  }, { evaluate: op === "unhold" });
}

export async function evaluateReleasesAction() {
  await requireGameMaster();
  const made = await evaluateReleases(await getDb());
  revalidatePath("/", "layout");
  redirect(withParam("/admin/releases", "notice", made.length ? `Released ${made.map((m) => `Batch ${String(m.batchNumber).padStart(2, "0")} → ${m.regionId}`).join(", ")}.` : "Release rules checked. Nothing new to release."));
}

/* ───────────── scoring ───────────── */

export async function createScoreConfigAction(fd: FormData) {
  await run("/admin/scoring", async (tx, actor) => {
    const input = z
      .object({ name: z.string().min(1).max(120), regionalMetric: z.enum(["total_points", "average_points"]), notes: z.string().max(4000).nullable(), secondaryBonusPct: z.number().min(0).max(100) })
      .parse({ name: str(fd, "name"), regionalMetric: str(fd, "regionalMetric"), notes: optStr(fd, "notes"), secondaryBonusPct: Number(str(fd, "secondaryBonusPct") || 50) });
    await admin.createScoreConfig(tx, actor, input);
    return "Draft configuration created. Nothing is shown to participants until you activate it.";
  });
}

export async function scoreConfigOpAction(fd: FormData) {
  const id = z.uuid().parse(str(fd, "id"));
  const op = z.enum(["activate", "retire", "recalculate"]).parse(str(fd, "op"));
  await run("/admin/scoring", async (tx, actor) => {
    if (op === "activate") await admin.activateScoreConfig(tx, actor, id);
    else if (op === "retire") await admin.retireScoreConfig(tx, actor, id);
    else await admin.recalculateActivityEvents(tx, actor, id);
    return { activate: "Configuration activated. Leaderboards now show its standings.", retire: "Configuration retired.", recalculate: "Activity points recalculated from recorded completions." }[op];
  });
}

export async function setBonusPctAction(fd: FormData) {
  const id = z.uuid().parse(str(fd, "id"));
  await run("/admin/scoring", async (tx, actor) => {
    await admin.setSecondaryBonusPct(tx, actor, id, Number(str(fd, "pct")));
    return "Secondary-track bonus updated.";
  });
}

export async function addAdjustmentAction(fd: FormData) {
  const configId = z.uuid().parse(str(fd, "configId"));
  await run("/admin/scoring", async (tx, actor) => {
    const points = Number(str(fd, "points"));
    if (!Number.isFinite(points) || points === 0) throw new admin.AdminError("Enter a non-zero number of points.");
    const reason = str(fd, "reason");
    if (!reason) throw new admin.AdminError("A reason is required.");
    await admin.addAdjustment(tx, actor, configId, str(fd, "email"), points, reason);
    return "Adjustment recorded.";
  });
}

/* ───────────── settings ───────────── */

export async function updateSettingsAction(fd: FormData) {
  await run("/admin/settings", async (tx, actor) => {
    const threshold = Number(str(fd, "defaultReleaseThresholdPct"));
    if (!(threshold > 0 && threshold <= 100)) throw new admin.AdminError("The default threshold must be between 1 and 100.");
    const expected: Record<string, number | null> = {};
    for (const [k, v] of fd.entries()) {
      if (k.startsWith("expected:")) {
        const n = String(v).trim();
        if (n !== "" && !(Number.isInteger(Number(n)) && Number(n) >= 0)) throw new admin.AdminError("Expected participants must be whole numbers.");
        expected[k.slice(9)] = n === "" ? null : Number(n);
      }
    }
    await admin.updateSettings(tx, actor, {
      programName: str(fd, "programName") || "The Black Veil",
      programStartDate: z.iso.date().nullable().parse(optStr(fd, "programStartDate")),
      defaultReleaseThresholdPct: threshold,
      releaseDenominator: z.enum(["active_registered", "expected_roster"]).parse(str(fd, "releaseDenominator")),
      expected,
    });
    return "Settings saved.";
  }, { evaluate: true });
}

export async function updateCanonAction(fd: FormData) {
  await run("/admin/settings", async (tx, actor) => {
    const canon = z
      .object({
        victimFirstName: z.string().min(1).max(60),
        familySurname: z.string().min(1).max(60),
        wifeFirstName: z.string().min(1).max(60),
        surnameApproved: z.boolean(),
        industrialistName: z.string().min(1).max(80),
        reviewNotes: z.string().max(2000).optional(),
      })
      .parse({
        victimFirstName: str(fd, "victimFirstName"),
        familySurname: str(fd, "familySurname"),
        wifeFirstName: str(fd, "wifeFirstName"),
        surnameApproved: bool(fd, "surnameApproved"),
        industrialistName: str(fd, "industrialistName"),
        reviewNotes: str(fd, "reviewNotes") || undefined,
      });
    await admin.updateCanon(tx, actor, canon);
    return "Story names saved. Documents use them immediately.";
  });
}

export async function updateFinaleAction(fd: FormData) {
  await run("/admin/finale", async (tx, actor) => {
    let settings: unknown;
    try {
      settings = JSON.parse(str(fd, "settings") || "{}");
    } catch {
      throw new admin.AdminError("The finale could not be read. Reload the page and try again.");
    }
    const status = z.enum(["not_configured", "draft", "open", "closed", "revealed"]).parse(str(fd, "status"));
    await finale.updateFinaleConfig(tx, actor, { status, notes: optStr(fd, "notes"), settings: finale.finaleSettings.parse(settings) });
    return status === "open" ? "Saved. The Final Investigation is open to participants." : status === "revealed" ? "Saved. The reveal is visible to participants." : "Finale saved.";
  });
}

export async function markFinaleAction(fd: FormData) {
  const profileId = z.uuid().parse(str(fd, "profileId"));
  const marks: Record<string, number | null> = {};
  for (const [k, v] of fd.entries()) if (k.startsWith("mark:")) marks[k.slice(5)] = String(v).trim() === "" ? null : Number(v);
  await run("/admin/finale", async (tx, actor) => {
    await finale.markFinale(tx, actor, profileId, marks);
    return "Marks saved.";
  });
}

/* ───────────── simulations ───────────── */

export async function reviewSubmissionAction(fd: FormData) {
  const activityId = z.uuid().parse(str(fd, "activityId"));
  const profileId = z.uuid().parse(str(fd, "profileId"));
  const ratings: Record<string, number> = {};
  for (const [k, v] of fd.entries()) if (k.startsWith("rating:")) ratings[k.slice(7)] = Number(v);
  await run(`/admin/simulations/${activityId}/${profileId}`, async (tx, actor) => {
    await reviewSubmission(tx, actor, { activityId, profileId, ratings, comment: str(fd, "comment") });
    return { message: "Review saved. Points updated.", path: str(fd, "next") === "queue" ? "/admin/simulations?status=pending" : `/admin/simulations/${activityId}/${profileId}` };
  });
}

export async function reopenSubmissionAction(fd: FormData) {
  const activityId = z.uuid().parse(str(fd, "activityId"));
  const profileId = z.uuid().parse(str(fd, "profileId"));
  const gm = await requireGameMaster();
  let target = "/admin/simulations?notice=" + encodeURIComponent("Submission reopened. The participant can continue from their saved work and submit again.");
  try {
    await reopenSubmission(await getDb(), gm.id, { activityId, profileId, reason: str(fd, "reason") });
  } catch (e) {
    const msg = errorMessage(e);
    if (!msg) throw e;
    target = withParam(`/admin/simulations/${activityId}/${profileId}`, "error", msg);
  }
  revalidatePath("/", "layout");
  redirect(target);
}

import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { and, eq, sql } from "drizzle-orm";
import { withGameMaster, withParticipant } from "@/lib/db/context";
import { rowsOf } from "@/lib/db/driver";
import {
  evidenceBatches,
  programStages,
  regionalEvidenceReleases,
  restorationActivities,
  restorationCompletions,
  scoreConfigurations,
  scoreEvents,
  simulationSubmissions,
  simulationWorkspaces,
} from "@/lib/db/schema";
import { getAccess, reopenSubmission, reviewSubmission, saveDraft, submit } from "@/server/simulations";
import { recalculateActivityEvents } from "@/server/admin";
import { gameMaster, participant, rejectsWith, testDb } from "./helpers";
import { modelAnswers } from "./simulation-answers";

describe("simulation submissions", () => {
  let driver: Awaited<ReturnType<typeof testDb>>;
  let swe: { id: string; track: "swe" | "sa" | null; regionId: string | null };
  let sa: { id: string; track: "swe" | "sa" | null; regionId: string | null };
  let other: { id: string; track: "swe" | "sa" | null; regionId: string | null };
  let gm: { id: string };
  const act: Record<string, string> = {};
  let configId: string;

  const events = async (profileId: string) =>
    driver.db.select().from(scoreEvents).where(and(eq(scoreEvents.profileId, profileId), eq(scoreEvents.configurationId, configId)));

  before(async () => {
    driver = await testDb();
    for (const a of await driver.db.select().from(restorationActivities)) if (a.simulationKey) act[a.simulationKey] = a.id;
    await driver.db.update(programStages).set({ status: "active" }).where(eq(programStages.position, 4));
    swe = await participant(driver.db, "westlake", "Sky Engineer", "swe");
    sa = await participant(driver.db, "westlake", "Ana Lyst", "sa");
    other = await participant(driver.db, "raleigh", "Other Person", "swe");
    gm = await gameMaster(driver.db);
    const [c] = await driver.db.insert(scoreConfigurations).values({ name: "Test", regionalMetric: "total_points", status: "active", activatedAt: new Date() }).returning();
    configId = c.id;
  });
  after(() => driver.close());

  it("syncs one activity per simulation with points and the right tracks", async () => {
    assert.equal(Object.keys(act).length, 16);
    const rows = await driver.db.select().from(restorationActivities);
    const s4 = rows.filter((r) => r.simulationKey?.startsWith("s4-"));
    assert.deepEqual(s4.map((r) => r.track).sort(), ["sa", "swe"]);
    assert.ok(rows.every((r) => !r.simulationKey || (r.points !== null && r.isRequired)));
    const batches = await driver.db.select().from(evidenceBatches);
    const stages = await driver.db.select().from(programStages);
    for (let n = 1; n <= 8; n++) assert.equal(batches.find((b) => b.number === n)!.releaseStageId, stages.find((s) => s.position === n)!.id, `batch ${n}`);
    assert.equal(batches.find((b) => b.number === 9)!.releaseStageId, null);
  });

  it("locks queued stages and the other track until the participant's own track is complete", async () => {
    assert.equal((await getAccess(driver.db, swe, act["s5-swe"])).state, "locked");
    const secondary = await getAccess(driver.db, sa, act["s4-swe"]);
    assert.equal(secondary.role, "secondary");
    assert.equal(secondary.state, "locked");
    await assert.rejects(submit(driver.db, sa, act["s4-swe"], {}), /opens once you have completed/);
    const primary = await getAccess(driver.db, swe, act["s4-swe"]);
    assert.deepEqual([primary.role, primary.state], ["primary", "open"]);
  });

  it("autosaves drafts with optimistic concurrency, privately", async () => {
    const first = await saveDraft(driver.db, swe, act["s4-swe"], { answers: {} }, 0);
    assert.equal(first.revision, 1);
    const second = await saveDraft(driver.db, swe, act["s4-swe"], { answers: { boundary: { kind: "single", value: "web-http" } } }, 1);
    assert.equal(second.revision, 2);
    await assert.rejects(saveDraft(driver.db, swe, act["s4-swe"], { answers: {} }, 1), /another window/);
    const seen = await withParticipant(driver.db, other.id, (tx) => tx.select().from(simulationWorkspaces));
    assert.equal(seen.length, 0);
    const gmSees = await withGameMaster(driver.db, gm.id, (tx) => tx.select({ status: simulationWorkspaces.status }).from(simulationWorkspaces));
    assert.equal(gmSees.length, 1);
    await rejectsWith(withGameMaster(driver.db, gm.id, (tx) => tx.select({ state: simulationWorkspaces.state }).from(simulationWorkspaces)), /permission denied/);
  });

  it("grades on the server, records one primary completion and refuses a second submission", async () => {
    // A browser-supplied score is ignored: only answers are read.
    const result = await submit(driver.db, swe, act["s4-swe"], { ...modelAnswers("s4-swe"), score: 9999 });
    assert.equal(result.role, "primary");
    assert.equal(result.autoPoints, result.autoMax);
    const [completion] = await driver.db.select().from(restorationCompletions).where(and(eq(restorationCompletions.profileId, swe.id), eq(restorationCompletions.activityId, act["s4-swe"])));
    assert.equal(completion.source, "simulation");
    await assert.rejects(submit(driver.db, swe, act["s4-swe"], modelAnswers("s4-swe")), /already submitted/);
    await assert.rejects(saveDraft(driver.db, swe, act["s4-swe"], { answers: {} }, 2), /already been submitted/);
    // Points: 100 × auto ÷ (auto + review max) until the review is done; nothing for speed.
    const [e] = await events(swe.id);
    assert.equal(e.source, "activity");
    assert.equal(Number(e.points), Math.round((100 * result.autoMax) / (result.autoMax + result.reviewMax) * 100) / 100);
  });

  it("participants cannot write submissions, completions or score events directly", async () => {
    await rejectsWith(
      withParticipant(driver.db, other.id, (tx) => tx.insert(simulationSubmissions).values({ activityId: act["s4-swe"], profileId: other.id, role: "primary", answers: {}, autoPoints: 100, autoMax: 100, reviewStatus: "not_required" })),
      /permission denied|row-level security/,
    );
    await rejectsWith(withParticipant(driver.db, other.id, (tx) => tx.insert(restorationCompletions).values({ activityId: act["s4-swe"], profileId: other.id })), /permission denied|row-level security/);
    const theirs = await withParticipant(driver.db, other.id, (tx) => tx.select().from(simulationSubmissions));
    assert.equal(theirs.length, 0);
  });

  it("scores the other track as a separate, bonus-only submission", async () => {
    await submit(driver.db, sa, act["s4-sa"], modelAnswers("s4-sa"));
    assert.equal((await getAccess(driver.db, sa, act["s4-swe"])).state, "open");
    const bonus = await submit(driver.db, sa, act["s4-swe"], modelAnswers("s4-swe"));
    assert.equal(bonus.role, "secondary");
    const evs = await events(sa.id);
    const primary = evs.find((e) => e.activityId === act["s4-sa"])!;
    const extra = evs.find((e) => e.activityId === act["s4-swe"])!;
    assert.equal(primary.source, "activity");
    assert.equal(extra.source, "bonus");
    const expected = Math.round(100 * (bonus.autoMax / (bonus.autoMax + bonus.reviewMax)) * 0.5 * 100) / 100;
    assert.equal(Number(extra.points), expected);
  });

  it("counts only primary completions towards the regional release", async () => {
    const [batch] = await driver.db.select().from(evidenceBatches).where(eq(evidenceBatches.number, 4));
    const [release] = await driver.db.select().from(regionalEvidenceReleases).where(and(eq(regionalEvidenceReleases.batchId, batch.id), eq(regionalEvidenceReleases.regionId, "westlake")));
    // Both Westlake participants finished Restoration IV on their own track, so Batch 04 (the 1924 collection)
    // released to Westlake by threshold. The bonus run on the other track adds nothing to the count below.
    assert.equal(release.status, "released");
    assert.equal(release.source, "threshold");
    const { getReleaseProgress } = await import("@/server/releases");
    const p = (await getReleaseProgress(driver.db)).find((x) => x.batchId === batch.id && x.regionId === "westlake")!;
    assert.equal(p.completers, 2);
    assert.equal(p.pct, 100);
  });

  it("applies Game Master rubric reviews to the score", async () => {
    const [s] = await driver.db.select().from(simulationSubmissions).where(and(eq(simulationSubmissions.profileId, swe.id), eq(simulationSubmissions.activityId, act["s4-swe"])));
    const ratings = Object.fromEntries(s.criteria.filter((c) => c.kind === "review").map((c) => [c.id, c.max]));
    await assert.rejects(withGameMaster(driver.db, gm.id, (tx) => reviewSubmission(tx, gm.id, { activityId: act["s4-swe"], profileId: swe.id, ratings: { ...ratings, "explain:cause": 99 }, comment: "" })), /between 0 and/);
    await withGameMaster(driver.db, gm.id, (tx) => reviewSubmission(tx, gm.id, { activityId: act["s4-swe"], profileId: swe.id, ratings, comment: "Clear and well evidenced." }));
    const [e] = (await events(swe.id)).filter((x) => x.activityId === act["s4-swe"]);
    assert.equal(Number(e.points), 100);
    // Recalculation from scratch gives the same events.
    await withGameMaster(driver.db, gm.id, (tx) => recalculateActivityEvents(tx, gm.id, configId));
    const [again] = (await events(swe.id)).filter((x) => x.activityId === act["s4-swe"]);
    assert.equal(Number(again.points), 100);
  });

  it("lets a Game Master reopen a submission, with an audit entry", async () => {
    await reopenSubmission(driver.db, gm.id, { activityId: act["s4-swe"], profileId: swe.id, reason: "Browser crashed during submission" });
    assert.equal((await events(swe.id)).filter((x) => x.activityId === act["s4-swe"]).length, 0);
    const [w] = await driver.db.select().from(simulationWorkspaces).where(and(eq(simulationWorkspaces.profileId, swe.id), eq(simulationWorkspaces.activityId, act["s4-swe"])));
    assert.equal(w.status, "in_progress");
    const audits = rowsOf<{ n: number }>(await driver.db.execute(sql`select count(*)::int as n from admin_audit_log where action = 'simulation.reopen'`));
    assert.equal(Number(audits[0].n), 1);
  });
});

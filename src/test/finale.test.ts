import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { and, eq } from "drizzle-orm";
import { withGameMaster, withParticipant } from "@/lib/db/context";
import { finaleSubmissions, scoreConfigurations, scoreEvents } from "@/lib/db/schema";
import { finaleForParticipant, markFinale, submitFinale, updateFinaleConfig, type FinaleSettings } from "@/server/finale";
import { listSubmissions, simulationProgress } from "@/server/admin-simulations";
import { setSecondaryBonusPct } from "@/server/admin";
import { gameMaster, participant, rejectsWith, testDb } from "./helpers";

const SETTINGS: FinaleSettings = {
  title: "The Final Investigation",
  intro: "Introduction written by the Game Masters.",
  questions: [
    { id: "q1", prompt: "Auto-marked question", kind: "choice", options: ["Alpha", "Beta"], points: 10, accepted: ["Beta"] },
    { id: "q2", prompt: "Hand-marked question", kind: "text", options: [], points: 20, accepted: [] },
  ],
  reveal: "Reveal written by the Game Masters.",
};

describe("final investigation", () => {
  let driver: Awaited<ReturnType<typeof testDb>>;
  let p: { id: string; track: "swe" | "sa" | null; regionId: string | null };
  let gm: { id: string };
  let configId: string;
  const finaleEvents = () => driver.db.select().from(scoreEvents).where(and(eq(scoreEvents.profileId, p.id), eq(scoreEvents.source, "finale")));

  before(async () => {
    driver = await testDb();
    p = await participant(driver.db, "westlake", "Fin Al", "sa");
    gm = await gameMaster(driver.db);
    const [c] = await driver.db.insert(scoreConfigurations).values({ name: "Test", regionalMetric: "total_points", status: "active", activatedAt: new Date() }).returning();
    configId = c.id;
  });
  after(() => driver.close());

  it("is hidden until a Game Master opens it, and cannot open without content", async () => {
    assert.equal(await finaleForParticipant(driver.db, p.id), null);
    await withGameMaster(driver.db, gm.id, (tx) => updateFinaleConfig(tx, gm.id, { status: "draft", notes: null, settings: SETTINGS }));
    assert.equal(await finaleForParticipant(driver.db, p.id), null);
    await rejectsWith(submitFinale(driver.db, p, { q1: "Beta" }), /not open/);
    await rejectsWith(
      withGameMaster(driver.db, gm.id, (tx) => updateFinaleConfig(tx, gm.id, { status: "open", notes: null, settings: { ...SETTINGS, questions: [] } })),
      /at least one question/,
    );
  });

  it("never sends accepted answers or the reveal before it is revealed", async () => {
    await withGameMaster(driver.db, gm.id, (tx) => updateFinaleConfig(tx, gm.id, { status: "open", notes: null, settings: SETTINGS }));
    const view = await finaleForParticipant(driver.db, p.id);
    assert.ok(view);
    assert.equal(view.reveal, null);
    assert.ok(!JSON.stringify(view).includes("accepted"));
    // Participants cannot read the configuration table directly.
    await rejectsWith(withParticipant(driver.db, p.id, (tx) => tx.execute("select settings from finale_configuration")), /permission denied/);
  });

  it("accepts one submission, auto-marks only where accepted answers exist, and keeps points off the leaderboard until the reveal", async () => {
    await submitFinale(driver.db, p, { q1: "Beta", q2: "My reasoning" });
    await rejectsWith(submitFinale(driver.db, p, { q1: "Alpha" }), /already submitted/);
    const [row] = await driver.db.select().from(finaleSubmissions).where(eq(finaleSubmissions.profileId, p.id));
    assert.deepEqual(row.marks, { q1: 10, q2: null });
    assert.equal((await finaleEvents()).length, 0, "no finale points before the reveal");
    const view = await finaleForParticipant(driver.db, p.id);
    assert.equal(view?.submission?.marks, null, "marks hidden before the reveal");
    await rejectsWith(withParticipant(driver.db, p.id, (tx) => tx.insert(finaleSubmissions).values({ profileId: p.id, answers: {} })), /permission denied/);
  });

  it("records finale points once per configuration after marking and the reveal", async () => {
    await withGameMaster(driver.db, gm.id, (tx) => markFinale(tx, gm.id, p.id, { q2: 15 }));
    await rejectsWith(withGameMaster(driver.db, gm.id, (tx) => markFinale(tx, gm.id, p.id, { q2: 25 })), /between 0 and 20/);
    await withGameMaster(driver.db, gm.id, (tx) => updateFinaleConfig(tx, gm.id, { status: "revealed", notes: null, settings: SETTINGS }));
    const ev = await finaleEvents();
    assert.equal(ev.length, 1);
    assert.equal(Number(ev[0].points), 25);
    assert.equal(ev[0].configurationId, configId);
    const view = await finaleForParticipant(driver.db, p.id);
    assert.equal(view?.reveal, SETTINGS.reveal);
    assert.equal(view?.submission?.points, 25);
    // Answered questions cannot be removed afterwards.
    await rejectsWith(
      withGameMaster(driver.db, gm.id, (tx) => updateFinaleConfig(tx, gm.id, { status: "revealed", notes: null, settings: { ...SETTINGS, questions: SETTINGS.questions.slice(0, 1) } })),
      /cannot be removed/,
    );
  });

  it("gives Game Masters progress and queue views, and a bounded bonus setting", async () => {
    const progress = await withGameMaster(driver.db, gm.id, (tx) => simulationProgress(tx));
    assert.equal(progress.activities.length, 16);
    const westlake = progress.cells[progress.activities.find((a) => a.key === "s4-sa")!.id].westlake;
    assert.deepEqual(westlake, { primary: 0, secondary: 0, eligible: 1 });
    assert.deepEqual(await withGameMaster(driver.db, gm.id, (tx) => listSubmissions(tx, { status: "pending" })), []);
    await rejectsWith(withGameMaster(driver.db, gm.id, (tx) => setSecondaryBonusPct(tx, gm.id, configId, 150)), /between 0 and 100/);
    await withGameMaster(driver.db, gm.id, (tx) => setSecondaryBonusPct(tx, gm.id, configId, 25));
    const [c] = await driver.db.select().from(scoreConfigurations).where(eq(scoreConfigurations.id, configId));
    assert.equal(Number(c.secondaryBonusPct), 25);
  });
});

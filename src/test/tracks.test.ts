import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { eq } from "drizzle-orm";
import { withParticipant } from "@/lib/db/context";
import { evidenceBatches, programStages, restorationActivities, restorationCompletions } from "@/lib/db/schema";
import { getStagesForParticipant } from "@/server/program";
import { getReleaseProgress } from "@/server/releases";
import { participant, testDb } from "./helpers";

describe("tracks", () => {
  let driver: Awaited<ReturnType<typeof testDb>>;
  let stageFour: { id: string };
  let sweActivity: string;
  let saActivity: string;
  let swe: { id: string };
  let sa: { id: string };

  before(async () => {
    driver = await testDb();
    [stageFour] = await driver.db.select().from(programStages).where(eq(programStages.position, 4));
    // Restoration IV's built-in simulations: one per track.
    const [a1] = await driver.db.select().from(restorationActivities).where(eq(restorationActivities.simulationKey, "s4-swe"));
    const [a2] = await driver.db.select().from(restorationActivities).where(eq(restorationActivities.simulationKey, "s4-sa"));
    sweActivity = a1.id;
    saActivity = a2.id;
    swe = await participant(driver.db, "westlake", "Sky Engineer", "swe");
    sa = await participant(driver.db, "westlake", "Ana Lyst", "sa");
  });
  after(() => driver.close());

  it("splits Restorations II–VIII by track and shares Restoration I", async () => {
    const stages = await driver.db.select().from(programStages);
    assert.deepEqual(stages.map((s) => s.position).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8]);
    const split = stages.filter((s) => s.trackSplit).map((s) => s.position).sort((a, b) => a - b);
    assert.deepEqual(split, [2, 3, 4, 5, 6, 7, 8]);
  });

  it("shows both simulations but counts only the participant's own track", async () => {
    const view = async (id: string, track: "swe" | "sa") =>
      (await withParticipant(driver.db, id, (tx) => getStagesForParticipant(tx, id, track))).find((s) => s.position === 4)!;
    const before = await view(sa.id, "sa");
    assert.equal(before.trackSplit, true);
    assert.equal(before.activities.length, 2);
    assert.equal(before.requiredCount, 1);

    // The other track's simulation is extra: it does not complete the stage.
    await driver.db.insert(restorationCompletions).values({ activityId: sweActivity, profileId: sa.id });
    const extra = await view(sa.id, "sa");
    assert.equal(extra.pct, 0);
    assert.notEqual(extra.mine, "complete");

    await driver.db.insert(restorationCompletions).values({ activityId: saActivity, profileId: sa.id });
    assert.equal((await view(sa.id, "sa")).mine, "complete");
  });

  it("release thresholds count each participant's own track", async () => {
    const [batch] = await driver.db.select().from(evidenceBatches).where(eq(evidenceBatches.number, 4));
    await driver.db.update(evidenceBatches).set({ releaseStageId: stageFour.id }).where(eq(evidenceBatches.id, batch.id));
    const westlake = async () => (await getReleaseProgress(driver.db)).find((p) => p.batchId === batch.id && p.regionId === "westlake")!;

    // The analyst finished their own track; the engineer has not done the SWE simulation yet.
    assert.equal((await westlake()).completers, 1);
    await driver.db.insert(restorationCompletions).values({ activityId: sweActivity, profileId: swe.id });
    const done = await westlake();
    assert.equal(done.completers, 2);
    assert.equal(done.pct, 100);
  });
});

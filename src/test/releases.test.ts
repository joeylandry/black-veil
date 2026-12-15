import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { and, eq } from "drizzle-orm";
import { evidenceBatches, programSettings, programStages, regionalEvidenceReleases, regions, restorationActivities, restorationCompletions } from "@/lib/db/schema";
import { evaluateReleases } from "@/server/releases";
import { participant, testDb } from "./helpers";

describe("regional release threshold", () => {
  let driver: Awaited<ReturnType<typeof testDb>>;
  let activityId: string;
  let batchId: string;
  const people: { id: string }[] = [];
  const status = async (region: string) =>
    (await driver.db.select().from(regionalEvidenceReleases).where(and(eq(regionalEvidenceReleases.batchId, batchId), eq(regionalEvidenceReleases.regionId, region))))[0];

  before(async () => {
    driver = await testDb();
    const [stage] = await driver.db.select().from(programStages).where(eq(programStages.position, 1));
    // Restoration I's built-in simulation (shared by both tracks) is its only required activity.
    const [a] = await driver.db.select().from(restorationActivities).where(eq(restorationActivities.stageId, stage.id));
    activityId = a.id;
    batchId = (await driver.db.select().from(evidenceBatches).where(eq(evidenceBatches.number, 1)))[0].id;
    for (let i = 0; i < 5; i++) people.push(await participant(driver.db, "ireland"));
  });
  after(() => driver.close());

  it("does not release below 80% of active participants", async () => {
    for (const p of people.slice(0, 3)) await driver.db.insert(restorationCompletions).values({ activityId, profileId: p.id });
    await evaluateReleases(driver.db); // 3 / 5 = 60%
    assert.equal((await status("ireland")).status, "withheld");
  });

  it("releases at exactly the threshold, only to that office", async () => {
    await driver.db.insert(restorationCompletions).values({ activityId, profileId: people[3].id });
    const made = await evaluateReleases(driver.db); // 4 / 5 = 80%
    assert.deepEqual(made.map((m) => m.regionId), ["ireland"]);
    assert.equal((await status("ireland")).status, "released");
    assert.equal((await status("raleigh")).status, "withheld");
  });

  it("is sticky when participants join afterwards", async () => {
    for (let i = 0; i < 5; i++) await participant(driver.db, "ireland"); // now 4 / 10
    await evaluateReleases(driver.db);
    assert.equal((await status("ireland")).status, "released");
  });

  it("respects holds and the expected-roster denominator", async () => {
    const people2 = [await participant(driver.db, "raleigh"), await participant(driver.db, "raleigh")];
    for (const p of people2) await driver.db.insert(restorationCompletions).values({ activityId, profileId: p.id });
    await driver.db.update(programSettings).set({ releaseDenominator: "expected_roster" });
    await driver.db.update(regions).set({ expectedParticipants: 10 }).where(eq(regions.id, "raleigh"));
    await evaluateReleases(driver.db); // 2 / 10 expected
    assert.equal((await status("raleigh")).status, "withheld");
    await driver.db.update(regions).set({ expectedParticipants: 2 }).where(eq(regions.id, "raleigh"));
    await driver.db.update(regionalEvidenceReleases).set({ held: true }).where(and(eq(regionalEvidenceReleases.batchId, batchId), eq(regionalEvidenceReleases.regionId, "raleigh")));
    await evaluateReleases(driver.db);
    assert.equal((await status("raleigh")).status, "withheld");
    await driver.db.update(regionalEvidenceReleases).set({ held: false }).where(and(eq(regionalEvidenceReleases.batchId, batchId), eq(regionalEvidenceReleases.regionId, "raleigh")));
    await evaluateReleases(driver.db);
    assert.equal((await status("raleigh")).status, "released");
  });
});

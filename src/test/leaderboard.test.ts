import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { scoreConfigurations, scoreEvents } from "@/lib/db/schema";
import { displayName, getIndividualLeaderboard, getRegionalStandings } from "@/server/leaderboard";
import { gameMaster, participant, testDb } from "./helpers";

describe("leaderboards", () => {
  let driver: Awaited<ReturnType<typeof testDb>>;
  before(async () => {
    driver = await testDb();
  });
  after(() => driver.close());

  it("shows the pending state with no active scoring configuration", async () => {
    await participant(driver.db, "merrimack");
    const regional = await getRegionalStandings(driver.db);
    assert.equal(regional.pending, true);
    const individual = await getIndividualLeaderboard(driver.db, { meId: "x", regionId: "merrimack", scope: "region" });
    assert.equal(individual.pending, true);
    assert.equal(individual.rows.length, 0);
  });

  it("derives the leader and ranks from recorded points only", async () => {
    const a = await participant(driver.db, "westlake", "Avery Carter");
    const b = await participant(driver.db, "westlake", "Morgan Rivera");
    const c = await participant(driver.db, "raleigh", "Casey Lee");
    const gm = await gameMaster(driver.db);
    const [cfg] = await driver.db.insert(scoreConfigurations).values({ name: "Test", regionalMetric: "total_points", status: "active" }).returning();
    await driver.db.insert(scoreEvents).values([
      { configurationId: cfg.id, profileId: a.id, source: "adjustment", points: 30 },
      { configurationId: cfg.id, profileId: b.id, source: "adjustment", points: 30 },
      { configurationId: cfg.id, profileId: c.id, source: "adjustment", points: 50 },
      { configurationId: cfg.id, profileId: gm.id, source: "adjustment", points: 999 },
    ]);
    const regional = await getRegionalStandings(driver.db);
    assert.equal(regional.pending, false);
    if (regional.pending) return;
    assert.equal(regional.leader.kind, "single");
    if (regional.leader.kind === "single") {
      assert.equal(regional.leader.standing.regionId, "westlake");
      assert.equal(regional.leader.standing.value, 60);
      assert.equal(regional.leader.leadOverSecond, 10);
    }
    const individual = await getIndividualLeaderboard(driver.db, { meId: b.id, regionId: "westlake", scope: "region" });
    assert.deepEqual(individual.rows.map((r) => [r.displayName, r.rank, r.isMe]), [["A. Carter", 1, false], ["M. Rivera", 1, true]]);
    const global = await getIndividualLeaderboard(driver.db, { meId: b.id, regionId: "westlake", scope: "global" });
    assert.ok(!global.rows.some((r) => r.profileId === gm.id), "Game Masters are excluded");
    assert.equal(global.rows[0].displayName, "C. Lee");
  });

  it("abbreviates names", () => {
    assert.equal(displayName("Joey T. Landry"), "J. Landry");
    assert.equal(displayName("Cher"), "Cher");
  });
});

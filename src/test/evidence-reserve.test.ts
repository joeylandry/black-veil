import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { eq, inArray, isNull, sql } from "drizzle-orm";
import { withGameMaster, withParticipant } from "@/lib/db/context";
import { evidenceBatches, evidenceItems, regionalEvidenceReleases } from "@/lib/db/schema";
import { listBatchesAdmin, saveEvidence } from "@/server/admin";
import { getReleasedEvidence, listReleasedEvidence } from "@/server/evidence";
import { gameMaster, participant, testDb } from "./helpers";

const RESERVE = ["BV-010", "BV-011", "BV-012", "BV-013"];
const SUPPLEMENTAL = ["BV-014", "BV-015", "BV-016", "BV-017", "BV-018", "BV-019", "BV-020"];
const PRIVATE_AFFAIRS = ["BV-021", "BV-022", "BV-023", "BV-024", "BV-025", "BV-026", "BV-027", "BV-028"];

describe("evidence release order and the reserve", () => {
  let driver: Awaited<ReturnType<typeof testDb>>;
  let alice: { id: string };
  let gm: { id: string };

  const codesIn = async (number: number | null) => {
    const rows = await driver.db
      .select({ code: evidenceItems.code })
      .from(evidenceItems)
      .leftJoin(evidenceBatches, eq(evidenceBatches.id, evidenceItems.batchId))
      .where(number === null ? isNull(evidenceItems.batchId) : eq(evidenceBatches.number, number))
      .orderBy(evidenceItems.sortOrder);
    return rows.map((r) => r.code);
  };

  before(async () => {
    driver = await testDb();
    alice = await participant(driver.db, "merrimack", "Alice Reserve");
    gm = await gameMaster(driver.db);
  });
  after(() => driver.close());

  it("seeds Batch 02 as the supplemental investigation, Batch 03 as the new set, and the 1924 collection in reserve", async () => {
    assert.deepEqual(await codesIn(2), SUPPLEMENTAL);
    assert.deepEqual(await codesIn(3), PRIVATE_AFFAIRS);
    assert.deepEqual((await codesIn(null)).sort(), RESERVE);
    const titles = await driver.db.select({ n: evidenceBatches.number, t: evidenceBatches.internalTitle }).from(evidenceBatches).where(inArray(evidenceBatches.number, [2, 3]));
    assert.deepEqual(Object.fromEntries(titles.map((r) => [r.n, r.t])), { 2: "Supplemental Investigation", 3: "Private Affairs" });
  });

  it("never releases reserved documents, even when every batch is released", async () => {
    await driver.db.update(regionalEvidenceReleases).set({ status: "released", source: "manual", releasedAt: new Date() }).where(eq(regionalEvidenceReleases.regionId, "merrimack"));
    const docs = await withParticipant(driver.db, alice.id, (tx) => listReleasedEvidence(tx));
    const codes = docs.map((d) => d.code);
    for (const code of [...SUPPLEMENTAL, ...PRIVATE_AFFAIRS]) assert.ok(codes.includes(code), code);
    for (const code of RESERVE) {
      assert.ok(!codes.includes(code), code);
      assert.equal(await withParticipant(driver.db, alice.id, (tx) => getReleasedEvidence(tx, code)), null);
    }
    const raw = await withParticipant(driver.db, alice.id, (tx) => tx.execute(sql`select code from evidence_items where code in ('BV-010','BV-011','BV-012','BV-013')`));
    assert.equal((Array.isArray(raw) ? raw : (raw as { rows: unknown[] }).rows).length, 0);
    const tabs = docs.filter((d) => d.batchNumber === 3).map((d) => d.code);
    assert.deepEqual(tabs.sort(), PRIVATE_AFFAIRS);
  });

  it("lists the reserve for Game Masters and lets them return a document to a batch", async () => {
    const { reserve } = await withGameMaster(driver.db, gm.id, (tx) => listBatchesAdmin(tx));
    assert.deepEqual(reserve.map((r) => r.code).sort(), RESERVE);
    const [item] = await driver.db.select().from(evidenceItems).where(eq(evidenceItems.code, "BV-010"));
    const [batchFour] = await driver.db.select().from(evidenceBatches).where(eq(evidenceBatches.number, 4));
    const input = { code: item.code, title: item.title, docType: item.docType, renderer: item.renderer, classification: item.classification, preparedDate: item.preparedDate, sortOrder: item.sortOrder, isReady: item.isReady };
    await withGameMaster(driver.db, gm.id, (tx) => saveEvidence(tx, gm.id, item.id, { ...input, batchId: batchFour.id }));
    assert.ok(await withParticipant(driver.db, alice.id, (tx) => getReleasedEvidence(tx, "BV-010")), "released with Batch 04");
    await withGameMaster(driver.db, gm.id, (tx) => saveEvidence(tx, gm.id, item.id, { ...input, batchId: null }));
    assert.equal(await withParticipant(driver.db, alice.id, (tx) => getReleasedEvidence(tx, "BV-010")), null, "held again");
  });

  it("reorganises a database seeded in the old order (migration 0007)", async () => {
    const old = await testDb();
    try {
      const id = async (n: number) => (await old.db.select().from(evidenceBatches).where(eq(evidenceBatches.number, n)))[0].id;
      const [two, three] = [await id(2), await id(3)];
      // The layout before the change: 1924 collection in Batch 02, supplemental in Batch 03, no BV-021 … BV-028.
      await old.db.delete(evidenceItems).where(inArray(evidenceItems.code, PRIVATE_AFFAIRS));
      await old.db.update(evidenceItems).set({ batchId: two }).where(inArray(evidenceItems.code, RESERVE));
      await old.db.update(evidenceItems).set({ batchId: three }).where(inArray(evidenceItems.code, SUPPLEMENTAL));
      await old.db.update(evidenceBatches).set({ internalTitle: "The 1924 Black Veil" }).where(eq(evidenceBatches.id, two));
      await old.db.update(evidenceBatches).set({ internalTitle: "Supplemental Investigation" }).where(eq(evidenceBatches.id, three));

      await old.migrator.exec(readFileSync(path.join(process.cwd(), "db/migrations/0007_evidence_reserve.sql"), "utf8"));

      const codes = async (batchId: string | null) =>
        (await old.db.select({ code: evidenceItems.code }).from(evidenceItems).where(batchId === null ? isNull(evidenceItems.batchId) : eq(evidenceItems.batchId, batchId))).map((r) => r.code).sort();
      assert.deepEqual(await codes(null), RESERVE);
      assert.deepEqual(await codes(two), SUPPLEMENTAL);
      assert.deepEqual(await codes(three), []);
      const titles = await old.db.select({ id: evidenceBatches.id, t: evidenceBatches.internalTitle }).from(evidenceBatches).where(inArray(evidenceBatches.id, [two, three]));
      assert.equal(titles.find((t) => t.id === two)?.t, "Supplemental Investigation");
      assert.equal(titles.find((t) => t.id === three)?.t, "Private Affairs");
    } finally {
      await old.close();
    }
  });
});

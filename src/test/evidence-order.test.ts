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

const COLLECTION_1924 = ["BV-010", "BV-011", "BV-012", "BV-013"];
const SUPPLEMENTAL = ["BV-014", "BV-015", "BV-016", "BV-017", "BV-018", "BV-019", "BV-020"];
const PRIVATE_AFFAIRS = ["BV-021", "BV-022", "BV-023", "BV-024", "BV-025", "BV-026", "BV-027", "BV-028"];
const CLOSING_THE_HOUSE = ["BV-029", "BV-030", "BV-031", "BV-032", "BV-033"];

describe("evidence release order, Batch 04 and the reserve", () => {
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

  it("seeds Batch 02 as the supplemental investigation, Batch 03 as private affairs, Batch 04 as the 1924 collection", async () => {
    assert.deepEqual(await codesIn(2), SUPPLEMENTAL);
    assert.deepEqual(await codesIn(3), PRIVATE_AFFAIRS);
    assert.deepEqual(await codesIn(4), COLLECTION_1924);
    assert.deepEqual(await codesIn(5), CLOSING_THE_HOUSE);
    assert.deepEqual(await codesIn(null), [], "nothing built-in is held in the reserve");
    const titles = await driver.db.select({ n: evidenceBatches.number, t: evidenceBatches.internalTitle }).from(evidenceBatches).where(inArray(evidenceBatches.number, [2, 3, 4, 5]));
    assert.deepEqual(Object.fromEntries(titles.map((r) => [r.n, r.t])), { 2: "Supplemental Investigation", 3: "Private Affairs", 4: "The 1924 Black Veil", 5: "Closing the House" });
  });

  it("releases the 1924 collection with Batch 04 and not before", async () => {
    const [batchFour] = await driver.db.select().from(evidenceBatches).where(eq(evidenceBatches.number, 4));
    const merrimack = (number: number) =>
      sql`${regionalEvidenceReleases.regionId} = 'merrimack' and ${regionalEvidenceReleases.batchId} in (select id from evidence_batches where number <= ${number})`;
    await driver.db.update(regionalEvidenceReleases).set({ status: "released", source: "manual", releasedAt: new Date() }).where(merrimack(3));
    let codes = (await withParticipant(driver.db, alice.id, (tx) => listReleasedEvidence(tx))).map((d) => d.code);
    for (const code of COLLECTION_1924) assert.ok(!codes.includes(code), `${code} withheld until Batch 04`);
    await driver.db.update(regionalEvidenceReleases).set({ status: "released", source: "manual", releasedAt: new Date() }).where(eq(regionalEvidenceReleases.batchId, batchFour.id));
    const docs = await withParticipant(driver.db, alice.id, (tx) => listReleasedEvidence(tx));
    codes = docs.map((d) => d.code);
    for (const code of [...SUPPLEMENTAL, ...PRIVATE_AFFAIRS, ...COLLECTION_1924]) assert.ok(codes.includes(code), code);
    assert.deepEqual(docs.filter((d) => d.batchNumber === 4).map((d) => d.code).sort(), COLLECTION_1924);
  });

  it("releases the closing of the house with Batch 05 and not before, each artifact as its built image", async () => {
    let codes = (await withParticipant(driver.db, alice.id, (tx) => listReleasedEvidence(tx))).map((d) => d.code);
    for (const code of CLOSING_THE_HOUSE) assert.ok(!codes.includes(code), `${code} withheld until Batch 05`);
    const [batchFive] = await driver.db.select().from(evidenceBatches).where(eq(evidenceBatches.number, 5));
    await driver.db.update(regionalEvidenceReleases).set({ status: "released", source: "manual", releasedAt: new Date() }).where(eq(regionalEvidenceReleases.batchId, batchFive.id));
    const docs = await withParticipant(driver.db, alice.id, (tx) => listReleasedEvidence(tx));
    codes = docs.map((d) => d.code);
    assert.deepEqual(docs.filter((d) => d.batchNumber === 5).map((d) => d.code).sort(), CLOSING_THE_HOUSE);
    for (const d of docs.filter((x) => x.batchNumber === 5)) {
      assert.equal(d.renderer, "asset", d.code);
      assert.doesNotMatch(JSON.stringify(d), /storyNote|reserved|withheld|Ashford|betray|Jeweler/i, `${d.code} carries no story-team note`);
    }
  });

  it("never releases a document a Game Master holds in reserve, even when every batch is released, and can return it", async () => {
    await driver.db.update(regionalEvidenceReleases).set({ status: "released", source: "manual", releasedAt: new Date() }).where(eq(regionalEvidenceReleases.regionId, "merrimack"));
    const [item] = await driver.db.select().from(evidenceItems).where(eq(evidenceItems.code, "BV-010"));
    const input = { code: item.code, title: item.title, docType: item.docType, renderer: item.renderer, classification: item.classification, preparedDate: item.preparedDate, sortOrder: item.sortOrder, isReady: item.isReady };
    assert.ok(await withParticipant(driver.db, alice.id, (tx) => getReleasedEvidence(tx, "BV-010")), "released with Batch 04");

    await withGameMaster(driver.db, gm.id, (tx) => saveEvidence(tx, gm.id, item.id, { ...input, batchId: null }));
    const { reserve } = await withGameMaster(driver.db, gm.id, (tx) => listBatchesAdmin(tx));
    assert.deepEqual(reserve.map((r) => r.code), ["BV-010"]);
    const codes = (await withParticipant(driver.db, alice.id, (tx) => listReleasedEvidence(tx))).map((d) => d.code);
    assert.ok(!codes.includes("BV-010"));
    assert.equal(await withParticipant(driver.db, alice.id, (tx) => getReleasedEvidence(tx, "BV-010")), null, "held");
    const raw = await withParticipant(driver.db, alice.id, (tx) => tx.execute(sql`select code from evidence_items where code = 'BV-010'`));
    assert.equal((Array.isArray(raw) ? raw : (raw as { rows: unknown[] }).rows).length, 0);

    await withGameMaster(driver.db, gm.id, (tx) => saveEvidence(tx, gm.id, item.id, { ...input, batchId: item.batchId }));
    assert.ok(await withParticipant(driver.db, alice.id, (tx) => getReleasedEvidence(tx, "BV-010")), "returned to Batch 04");
  });

  it("reorganises a database seeded in the old order (migrations 0007 and 0008)", async () => {
    const old = await testDb();
    try {
      const id = async (n: number) => (await old.db.select().from(evidenceBatches).where(eq(evidenceBatches.number, n)))[0].id;
      const [two, three, four] = [await id(2), await id(3), await id(4)];
      // The layout before the change: 1924 collection in Batch 02, supplemental in Batch 03, no BV-021 … BV-028,
      // and no title on Batch 04.
      await old.db.delete(evidenceItems).where(inArray(evidenceItems.code, PRIVATE_AFFAIRS));
      await old.db.update(evidenceItems).set({ batchId: two }).where(inArray(evidenceItems.code, COLLECTION_1924));
      await old.db.update(evidenceItems).set({ batchId: three }).where(inArray(evidenceItems.code, SUPPLEMENTAL));
      await old.db.update(evidenceBatches).set({ internalTitle: "The 1924 Black Veil" }).where(eq(evidenceBatches.id, two));
      await old.db.update(evidenceBatches).set({ internalTitle: "Supplemental Investigation" }).where(eq(evidenceBatches.id, three));
      await old.db.update(evidenceBatches).set({ internalTitle: null }).where(eq(evidenceBatches.id, four));

      const migrate = (file: string) => old.migrator.exec(readFileSync(path.join(process.cwd(), "db/migrations", file), "utf8"));
      await migrate("0007_evidence_reserve.sql");

      const codes = async (batchId: string | null) =>
        (await old.db.select({ code: evidenceItems.code }).from(evidenceItems).where(batchId === null ? isNull(evidenceItems.batchId) : eq(evidenceItems.batchId, batchId))).map((r) => r.code).sort();
      assert.deepEqual(await codes(null), COLLECTION_1924, "0007 holds the 1924 collection in reserve");
      assert.deepEqual(await codes(two), SUPPLEMENTAL);
      assert.deepEqual(await codes(three), []);

      await migrate("0008_batch_04_1924.sql");
      assert.deepEqual(await codes(null), [], "0008 empties the reserve");
      assert.deepEqual(await codes(four), COLLECTION_1924, "0008 makes the 1924 collection Batch 04");
      assert.deepEqual(await codes(two), SUPPLEMENTAL);
      const titles = await old.db.select({ id: evidenceBatches.id, t: evidenceBatches.internalTitle }).from(evidenceBatches).where(inArray(evidenceBatches.id, [two, three, four]));
      assert.equal(titles.find((t) => t.id === two)?.t, "Supplemental Investigation");
      assert.equal(titles.find((t) => t.id === three)?.t, "Private Affairs");
      assert.equal(titles.find((t) => t.id === four)?.t, "The 1924 Black Veil");
    } finally {
      await old.close();
    }
  });
});

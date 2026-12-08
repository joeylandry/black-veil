import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { and, eq, sql } from "drizzle-orm";
import { withGameMaster, withParticipant } from "@/lib/db/context";
import { caseFolders, caseTimelineEvents, evidenceBatches, profiles, regionalEvidenceReleases } from "@/lib/db/schema";
import { getReleasedEvidence, listReleasedEvidence } from "@/server/evidence";
import { addEvidenceToFolder, attachTimelineEvidence, createFolder, createTimelineEvent, listFolders, listTimeline } from "@/server/investigation";
import { gameMaster, participant, rejectsWith, testDb } from "./helpers";

describe("row level security", () => {
  let driver: Awaited<ReturnType<typeof testDb>>;
  let alice: { id: string };
  let bob: { id: string };
  let gm: { id: string };

  before(async () => {
    driver = await testDb();
    alice = await participant(driver.db, "merrimack", "Alice Example");
    bob = await participant(driver.db, "westlake", "Bob Example");
    gm = await gameMaster(driver.db);
    const [b1] = await driver.db.select().from(evidenceBatches).where(eq(evidenceBatches.number, 1));
    await driver.db
      .update(regionalEvidenceReleases)
      .set({ status: "released", source: "manual", releasedAt: new Date() })
      .where(and(eq(regionalEvidenceReleases.batchId, b1.id), eq(regionalEvidenceReleases.regionId, "merrimack")));
  });
  after(() => driver.close());

  it("shows released evidence only to offices it was released to", async () => {
    const aliceDocs = await withParticipant(driver.db, alice.id, (tx) => listReleasedEvidence(tx));
    const bobDocs = await withParticipant(driver.db, bob.id, (tx) => listReleasedEvidence(tx));
    assert.equal(aliceDocs.length, 9);
    assert.deepEqual(aliceDocs.map((d) => d.code).sort(), ["BV-001", "BV-002", "BV-003", "BV-004", "BV-005", "BV-006", "BV-007", "BV-008", "BV-009"]);
    assert.equal(bobDocs.length, 0);
    assert.equal(await withParticipant(driver.db, bob.id, (tx) => getReleasedEvidence(tx, "BV-001")), null);
  });

  it("hides unreleased evidence rows even with a raw query", async () => {
    const rows = await withParticipant(driver.db, bob.id, (tx) => tx.execute(sql`select code from evidence_items`));
    const list = Array.isArray(rows) ? rows : (rows as { rows: unknown[] }).rows;
    assert.equal(list.length, 0);
  });

  it("denies participants the Game-Master-only columns", async () => {
    await rejectsWith(withParticipant(driver.db, alice.id, (tx) => tx.execute(sql`select internal_title from evidence_batches`)), /permission denied/);
    await rejectsWith(withParticipant(driver.db, alice.id, (tx) => tx.execute(sql`select internal_label from program_stages`)), /permission denied/);
  });

  it("keeps each participant's case file private", async () => {
    const folderId = await withParticipant(driver.db, alice.id, (tx) => createFolder(tx, alice.id, "The Butler"));
    const bobSees = await withParticipant(driver.db, bob.id, (tx) => listFolders(tx, alice.id));
    assert.equal(bobSees.length, 0);
    await rejectsWith(withParticipant(driver.db, bob.id, (tx) => tx.insert(caseFolders).values({ ownerId: alice.id, name: "Forged" })), /row-level security/);
    const changed = await withParticipant(driver.db, bob.id, (tx) => tx.update(caseFolders).set({ name: "Hijacked" }).where(eq(caseFolders.id, folderId)).returning());
    assert.equal(changed.length, 0);
  });

  it("lets a participant file only evidence released to their office", async () => {
    const bobFolder = await withParticipant(driver.db, bob.id, (tx) => createFolder(tx, bob.id, "Mine"));
    const [doc] = await withParticipant(driver.db, alice.id, (tx) => listReleasedEvidence(tx));
    await rejectsWith(withParticipant(driver.db, bob.id, (tx) => addEvidenceToFolder(tx, bob.id, bobFolder, doc.id)), /./);
  });

  it("keeps each participant's timeline private and limited to their released evidence", async () => {
    const [doc] = await withParticipant(driver.db, alice.id, (tx) => listReleasedEvidence(tx));
    const eventId = await withParticipant(driver.db, alice.id, (tx) =>
      createTimelineEvent(tx, alice.id, { datePrecision: "day", date: "1926-10-31", timeOfDay: null, time: "21:40", title: "Alice's event", details: "", evidenceIds: [doc.id] }),
    );
    const mine = await withParticipant(driver.db, alice.id, (tx) => listTimeline(tx, alice.id));
    assert.equal(mine.length, 1);
    assert.deepEqual(mine[0].evidence.map((e) => e.code), [doc.code]);
    assert.equal((await withParticipant(driver.db, bob.id, (tx) => listTimeline(tx, alice.id))).length, 0);
    const changed = await withParticipant(driver.db, bob.id, (tx) => tx.update(caseTimelineEvents).set({ title: "Hijacked" }).where(eq(caseTimelineEvents.id, eventId)).returning());
    assert.equal(changed.length, 0);
    // Bob cannot attach to Alice's event, nor attach evidence not released to his office to his own.
    await rejectsWith(withParticipant(driver.db, bob.id, (tx) => attachTimelineEvidence(tx, bob.id, eventId, doc.id)), /./);
    const bobEvent = await withParticipant(driver.db, bob.id, (tx) => createTimelineEvent(tx, bob.id, { datePrecision: "none", date: null, timeOfDay: null, time: null, title: "Bob's event", details: "", evidenceIds: [] }));
    await rejectsWith(withParticipant(driver.db, bob.id, (tx) => attachTimelineEvidence(tx, bob.id, bobEvent, doc.id)), /./);
    await rejectsWith(withGameMaster(driver.db, gm.id, (tx) => tx.select({ id: caseTimelineEvents.id }).from(caseTimelineEvents)), /permission denied/);
  });

  it("gives Game Masters no access to private workspaces", async () => {
    await rejectsWith(withGameMaster(driver.db, gm.id, (tx) => tx.select({ id: caseFolders.id }).from(caseFolders)), /permission denied/);
    await rejectsWith(withGameMaster(driver.db, gm.id, (tx) => tx.execute(sql`select body from case_notes`)), /permission denied/);
  });

  it("gives the Game Master role nothing unless the caller holds it", async () => {
    const rows = await withGameMaster(driver.db, alice.id, (tx) => tx.select({ id: profiles.id }).from(profiles));
    assert.equal(rows.length, 0);
  });

  it("keeps the audit log append-only and attributed", async () => {
    await rejectsWith(withGameMaster(driver.db, gm.id, (tx) => tx.execute(sql`delete from admin_audit_log`)), /permission denied/);
    await rejectsWith(
      withGameMaster(driver.db, gm.id, (tx) => tx.execute(sql`insert into admin_audit_log (actor_id, action) values (${alice.id}, 'forged')`)),
      /row-level security/,
    );
  });
});

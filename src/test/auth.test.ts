import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { eq } from "drizzle-orm";
import { hashAccessCode, normalizeAccessCode } from "@/lib/auth/crypto";
import { profiles, regionalAccessCodes } from "@/lib/db/schema";
import { consumeAuthToken, registerParticipant, requestSignIn } from "@/server/auth";
import { addCode, testDb } from "./helpers";

describe("registration and sign-in", () => {
  let driver: Awaited<ReturnType<typeof testDb>>;
  before(async () => {
    driver = await testDb();
    await addCode(driver.db, "raleigh", "BV-TEST-RALE");
  });
  after(() => driver.close());

  it("stores access codes only as keyed hashes", async () => {
    const rows = await driver.db.select().from(regionalAccessCodes);
    assert.ok(rows.length >= 1);
    for (const r of rows) {
      assert.ok(!r.codeHash.includes("RALE"));
      assert.equal(r.codeHash.length, 64);
    }
    assert.equal(hashAccessCode(" bv-test-rale "), hashAccessCode("BV-TEST-RALE"));
    assert.equal(normalizeAccessCode("bv test rale"), normalizeAccessCode("BV-TEST-RALE"));
  });

  it("assigns the office from the code and activates on link confirmation", async () => {
    const r = await registerParticipant(driver.db, { accessCode: "bv-test-rale", fullName: "Riley Quinn", email: "Riley@Example.com", track: "sa" }, "t1");
    assert.equal(r.ok, true);
    assert.ok(r.ok && r.issued);
    const [p] = await driver.db.select().from(profiles).where(eq(profiles.email, "riley@example.com"));
    assert.equal(p.regionId, "raleigh");
    assert.equal(p.track, "sa");
    assert.equal(p.status, "pending");
    const session = await consumeAuthToken(driver.db, r.ok && r.issued ? r.issued.token : "");
    assert.ok(session);
    const [after] = await driver.db.select().from(profiles).where(eq(profiles.id, p.id));
    assert.equal(after.status, "active");
    // Tokens are single use.
    assert.equal(await consumeAuthToken(driver.db, r.ok && r.issued ? r.issued.token : ""), null);
  });

  it("requires a track", async () => {
    for (const track of [undefined, "", "pm"]) {
      const r = await registerParticipant(driver.db, { accessCode: "bv-test-rale", fullName: "Tao Lin", email: "tao@example.com", track }, "t4");
      assert.deepEqual(r.ok ? null : r.field, "track");
    }
  });

  it("rejects unknown and deactivated codes", async () => {
    const bad = await registerParticipant(driver.db, { accessCode: "NOPE-NOPE", fullName: "Sam Doe", email: "sam@example.com", track: "swe" }, "t2");
    assert.equal(bad.ok, false);
    await driver.db.update(regionalAccessCodes).set({ status: "inactive" });
    const off = await registerParticipant(driver.db, { accessCode: "BV-TEST-RALE", fullName: "Sam Doe", email: "sam@example.com", track: "swe" }, "t2");
    assert.equal(off.ok, false);
    await driver.db.update(regionalAccessCodes).set({ status: "active" });
  });

  it("does not reveal whether an email is registered on sign-in", async () => {
    const unknown = await requestSignIn(driver.db, { email: "ghost@example.com" }, "t3");
    assert.deepEqual(unknown, { ok: true, issued: null });
    const known = await requestSignIn(driver.db, { email: "riley@example.com" }, "t3");
    assert.ok(known.ok && known.issued);
  });

  it("rate-limits repeated registration attempts", async () => {
    let limited = false;
    for (let i = 0; i < 12; i++) {
      const r = await registerParticipant(driver.db, { accessCode: "WRONG-CODE", fullName: "Spam Bot", email: `s${i}@example.com`, track: "swe" }, "flood");
      if (!r.ok && r.field === "form") limited = true;
    }
    assert.ok(limited);
  });
});

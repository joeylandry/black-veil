import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { gradeActivity } from "@/server/grading";
import { KEYS } from "@/simulations/keys";
import { ACTIVITIES, STAGES } from "@/simulations/registry";
import { RUNNERS } from "@/simulations/runners";
import { parseMermaid } from "@/simulations/engine/mermaid";
import type { Accept } from "@/simulations/keys/types";
import { modelAnswers } from "./simulation-answers";

const flat = (a: Accept): unknown[] => (Array.isArray(a) ? a : typeof a === "object" ? [a.num] : [a]);

describe("simulation content and keys", () => {
  it("defines eight stages within 60 minutes per participant", () => {
    assert.deepEqual(STAGES.map((s) => s.position), [1, 2, 3, 4, 5, 6, 7, 8]);
    for (const s of STAGES) {
      const shared = s.activities.filter((a) => a.track === null).reduce((m, a) => m + a.minutes, 0);
      for (const track of ["swe", "sa"] as const) {
        const own = s.activities.filter((a) => a.track === track).reduce((m, a) => m + a.minutes, 0);
        assert.ok(shared + own <= 60, `${s.title} (${track}) takes ${shared + own} minutes`);
      }
    }
  });

  it("never labels anything for participants with a week number", () => {
    const participantText = JSON.stringify(STAGES.map((s) => ({ ...s, internalLabel: undefined })));
    assert.doesNotMatch(participantText, /\bweek\s*\d/i);
  });

  for (const [key, content] of Object.entries(ACTIVITIES)) {
    it(`${key}: every task has a consistent key`, () => {
      const keys = KEYS[key];
      assert.ok(keys, "missing keys");
      assert.deepEqual(Object.keys(keys).sort(), content.tasks.map((t) => t.id).sort());
      for (const task of content.tasks) {
        const k = keys[task.id];
        const where = `${key}/${task.id}`;
        if (k.kind === "text" || k.kind === "stories") assert.ok(task.kind === k.kind, where);
        else assert.equal(k.kind, task.kind, where);
        if (task.kind === "single" && k.kind === "single") assert.ok(task.options.some((o) => o.id === k.answer), where);
        if (task.kind === "multi" && k.kind === "multi") for (const a of k.answers) assert.ok(task.options.some((o) => o.id === a), `${where}: ${a}`);
        if (task.kind === "order" && k.kind === "order") {
          const ids = task.items.map((i) => i.id).sort();
          if (k.order) assert.deepEqual([...k.order].sort(), ids, where);
          for (const [x, y] of k.before ?? []) assert.ok(ids.includes(x) && ids.includes(y), where);
        }
        if (task.kind === "grid" && k.kind === "grid") {
          for (const [row, cols] of Object.entries(k.cells)) {
            assert.ok(task.rows.some((r) => r.id === row), `${where}: row ${row}`);
            for (const [col, accept] of Object.entries(cols)) {
              const column = task.columns.find((c) => c.id === col);
              assert.ok(column, `${where}: column ${col}`);
              if (column.type === "select") for (const v of flat(accept)) assert.ok(column.options.includes(String(v)), `${where}: “${v}” is not an option of ${col}`);
            }
          }
        }
        if (task.kind === "linereview" && k.kind === "linereview") {
          for (const [file, lines] of Object.entries(k.flags)) {
            const f = task.files.find((x) => x.path === file);
            assert.ok(f, `${where}: file ${file}`);
            const n = f.content.split("\n").length;
            for (const [line, cats] of Object.entries(lines)) {
              assert.ok(Number(line) >= 1 && Number(line) <= n, `${where}: line ${line}`);
              for (const c of cats) assert.ok(task.categories?.includes(c), `${where}: category ${c}`);
            }
          }
          assert.ok(Object.values(k.flags).reduce((m, l) => m + Object.keys(l).length, 0) <= task.maxFlags, `${where}: maxFlags too low`);
        }
        if (task.kind === "form" && k.kind === "form") {
          for (const [field, vals] of Object.entries(k.fields ?? {})) {
            const f = task.fields.find((x) => x.id === field);
            assert.ok(f?.options, `${where}: field ${field}`);
            for (const v of vals) assert.ok(f.options.includes(v), `${where}: ${v}`);
          }
          if (k.coverage) assert.ok(task.fields.some((f) => f.id === k.coverage!.field), where);
        }
        if (task.kind === "diagram" && k.kind === "diagram") {
          const names = [...(k.edges ?? []), ...(k.forbidden ?? []), ...(k.messages ?? []), ...(k.forbiddenMessages ?? [])].flatMap((e) => [e.from, e.to].flat());
          for (const n of names) assert.ok(n === "[*]" || task.palette.includes(n), `${where}: ${n} not in palette`);
          assert.equal(parseMermaid(task.starter, task.dialect).errors.length, 0, `${where}: starter does not parse`);
        }
        if (task.kind === "code") {
          const runner = RUNNERS[task.runner];
          assert.ok(runner, where);
          const initial = Object.fromEntries(task.slots.map((s) => [s.id, s.initial]));
          const failing = task.tests.filter((t) => {
            const out = runner.run(initial, t.input);
            return !out.ok || out.value !== runner.reference(t.input);
          });
          assert.ok(failing.length > 0, `${where}: the starting code already passes every visible test`);
        }
        if (task.kind === "testcases") assert.ok(RUNNERS[task.runner], where);
      }
    });
  }
});

describe("simulation grading", () => {
  for (const key of Object.keys(ACTIVITIES)) {
    it(`${key}: a complete, correct submission earns every automatic point`, async () => {
      const result = await gradeActivity(ACTIVITIES[key], modelAnswers(key));
      const missed = result.criteria.filter((c) => c.kind === "auto" && c.status !== "met");
      assert.deepEqual(missed.map((c) => `${c.id}: ${c.points}/${c.max} — ${c.feedback}`), []);
      assert.equal(result.autoPoints, result.autoMax);
      assert.ok(result.criteria.filter((c) => c.kind === "review").every((c) => c.status === "pending" && c.points === null));
    });

    it(`${key}: an empty submission earns no automatic points`, async () => {
      const content = ACTIVITIES[key];
      // Untouched code workspaces are graded with their starting (defective) code.
      const result = await gradeActivity(content, {});
      const codeTasks = content.tasks.filter((t) => t.kind === "code").map((t) => t.id);
      for (const c of result.criteria.filter((x) => x.kind === "auto" && !codeTasks.includes(x.id))) assert.equal(c.points, 0, `${c.id}: ${c.feedback}`);
      const nonCode = result.criteria.filter((x) => x.kind === "auto" && !codeTasks.includes(x.id));
      assert.equal(nonCode.reduce((m, c) => m + (c.points ?? 0), 0), 0);
    });
  }

  it("gives partial credit and does not reveal the key in feedback", async () => {
    const answers = modelAnswers("s2-core");
    answers["q-dupes"] = { kind: "sql", query: "select venue_exec_id from trades group by venue_exec_id having count(*) > 1" };
    answers.claims = { kind: "grid", cells: {} };
    const result = await gradeActivity(ACTIVITIES["s2-core"], answers);
    const dupes = result.criteria.find((c) => c.id === "q-dupes")!;
    assert.equal(dupes.status, "partial");
    const claims = result.criteria.find((c) => c.id === "claims")!;
    assert.equal(claims.points, 0);
    assert.doesNotMatch(JSON.stringify(result.criteria), /Established by the data|Contradicted/);
  });

  it("rejects a flawed fix that only passes the visible tests", async () => {
    const answers = modelAnswers("s5-swe");
    // Matches the API host loosely: passes the visible tests, leaks the token to a look-alike host.
    answers.security = { kind: "code", slots: { attach: "req.url.includes('api.itp.example')", allow: "auth.hasToken() && !auth.isExpired()" } };
    const result = await gradeActivity(ACTIVITIES["s5-swe"], answers);
    assert.equal(result.criteria.find((c) => c.id === "security")!.status, "partial");
  });

  it("re-runs API requests against the participant's own code", async () => {
    const answers = modelAnswers("s6-swe");
    answers.authz = { kind: "code", slots: { valid: "token.exp > now", canRead: "true" } };
    const result = await gradeActivity(ACTIVITIES["s6-swe"], answers);
    const probe = result.criteria.find((c) => c.id === "probe")!;
    assert.notEqual(probe.status, "met");
  });
});

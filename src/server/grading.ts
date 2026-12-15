import "server-only";
import type { CriterionResult } from "@/lib/db/schema";
import { DATASETS } from "@/simulations/data/orders";
import { runPipeline, type Frame } from "@/simulations/engine/frame";
import { replay, type RepoDef } from "@/simulations/engine/git";
import { normCard, parseMermaid, type Parsed } from "@/simulations/engine/mermaid";
import { KEYS } from "@/simulations/keys";
import type { Accept, EdgeRule, MessageRule, TaskKey } from "@/simulations/keys/types";
import { RUNNERS } from "@/simulations/runners";
import { SERVICES } from "@/simulations/services";
import type { ActivityContent, Answers, Task, TaskAnswer } from "@/simulations/types";
import { runSandboxQuery } from "./sql-sandbox";

/**
 * Server-side grading for Restoration Bench simulations. Every automatically assessed task is re-evaluated here
 * from the participant's submitted work — no score computed in the browser is trusted. Interpretive work is
 * recorded as pending rubric criteria for a Game Master. Feedback reports what was achieved without revealing
 * the answer key.
 */

export type GradeResult = { autoPoints: number; autoMax: number; reviewMax: number; criteria: CriterionResult[] };
type Partial = { score: number; feedback: string };

const clamp = (n: number) => (Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0);
const round2 = (n: number) => Math.round(n * 100) / 100;
const norm = (s: unknown) => String(s ?? "").trim().toLowerCase();
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

function accepts(accept: Accept, value: unknown): boolean {
  if (Array.isArray(accept)) return accept.some((a) => accepts(a, value));
  if (typeof accept === "object" && accept !== null) return Math.abs(Number(value) - accept.num) <= accept.tol;
  if (typeof accept === "boolean") return Boolean(value) === accept;
  if (typeof accept === "number") return value !== "" && value !== null && value !== undefined && Math.abs(Number(value) - accept) < 1e-9;
  return norm(value) === norm(accept);
}

function lcs<A, B>(a: A[], b: B[], eq: (x: A, y: B) => boolean) {
  const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) dp[i][j] = eq(a[i - 1], b[j - 1]) ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
  return dp[a.length][b.length];
}

/* ---------------------------------------------------------------- choice, grid, order */

function gradeSingle(key: Extract<TaskKey, { kind: "single" }>, a: TaskAnswer): Partial {
  if (a.kind !== "single" || !a.value) return { score: 0, feedback: "Not answered." };
  return a.value === key.answer ? { score: 1, feedback: "Correct." } : { score: 0, feedback: "That is not the best-supported answer." };
}

function gradeMulti(key: Extract<TaskKey, { kind: "multi" }>, a: TaskAnswer): Partial {
  if (a.kind !== "multi" || !a.values.length) return { score: 0, feedback: "Not answered." };
  const want = new Set(key.answers);
  const tp = a.values.filter((v) => want.has(v)).length;
  const fp = a.values.filter((v) => !want.has(v)).length;
  return { score: clamp((tp - 0.5 * fp) / want.size), feedback: `${tp} of ${want.size} correct selections${fp ? `; ${plural(fp, "selection")} that should not have been chosen` : ""}.` };
}

function gradeGrid(key: Extract<TaskKey, { kind: "grid" }>, a: TaskAnswer): Partial {
  const cells = a.kind === "grid" ? a.cells : {};
  const answered = Object.values(cells).some((row) => Object.values(row ?? {}).some((v) => v !== "" && v !== null && v !== undefined && v !== false));
  if (!answered) return { score: 0, feedback: "Not answered." };
  let total = 0;
  let right = 0;
  for (const [row, cols] of Object.entries(key.cells))
    for (const [col, accept] of Object.entries(cols)) {
      total++;
      if (accepts(accept, cells[row]?.[col])) right++;
    }
  return { score: total ? right / total : 0, feedback: `${right} of ${total} entries correct.` };
}

function gradeOrder(key: Extract<TaskKey, { kind: "order" }>, a: TaskAnswer): Partial {
  if (a.kind !== "order" || !a.order.length) return { score: 0, feedback: "Not answered." };
  if (key.before?.length) {
    const pos = new Map(a.order.map((id, i) => [id, i]));
    const ok = key.before.filter(([x, y]) => pos.has(x) && pos.has(y) && pos.get(x)! < pos.get(y)!).length;
    return { score: ok / key.before.length, feedback: `${ok} of ${key.before.length} ordering requirements satisfied.` };
  }
  const want = key.order ?? [];
  const l = lcs(a.order, want, (x, y) => x === y);
  return { score: want.length ? l / want.length : 0, feedback: l === want.length ? "The sequence is correct." : `${l} of ${want.length} steps are in the correct relative order.` };
}

/* ---------------------------------------------------------------- SQL */

const cellNorm = (v: unknown) => {
  if (v === null || v === undefined) return "∅";
  const s = String(v).trim();
  if (s !== "" && !Number.isNaN(Number(s))) return String(Math.round(Number(s) * 10000) / 10000);
  return s;
};

async function gradeSql(task: Extract<Task, { kind: "sql" }>, key: Extract<TaskKey, { kind: "sql" }>, a: TaskAnswer): Promise<Partial> {
  if (a.kind !== "sql" || !a.query.trim()) return { score: 0, feedback: "No query submitted." };
  const [mine, ref] = await Promise.all([runSandboxQuery(task.sandbox, a.query), runSandboxQuery(task.sandbox, key.reference)]);
  if (!ref.ok) throw new Error(`Reference query failed for ${task.id}: ${ref.error}`);
  if (!mine.ok) return { score: 0, feedback: `The submitted query does not run: ${mine.error}` };
  if (mine.rows.length !== ref.rows.length)
    return { score: 0, feedback: `The query returns ${plural(mine.rows.length, "row")}; the question calls for a different set of rows.` };
  const required = key.required ?? ref.columns.map((_, i) => i);
  const colValues = (rows: unknown[][], i: number) => rows.map((r) => cellNorm(r[i])).sort().join("\u0001");
  const used = new Set<number>();
  const mapping: [number, number][] = [];
  for (const ri of required) {
    const sig = colValues(ref.rows, ri);
    const pj = mine.columns.findIndex((_, j) => !used.has(j) && colValues(mine.rows, j) === sig);
    if (pj >= 0) {
      used.add(pj);
      mapping.push([ri, pj]);
    }
  }
  const tuples = (rows: unknown[][], idx: number[]) => rows.map((r) => idx.map((i) => cellNorm(r[i])).join("\u0001")).sort().join("\u0002");
  const aligned = mapping.length > 0 && tuples(ref.rows, mapping.map((m) => m[0])) === tuples(mine.rows, mapping.map((m) => m[1]));
  const score = (mapping.length / required.length) * (aligned ? 1 : 0.5);
  return {
    score,
    feedback:
      score >= 0.999
        ? `Correct result: ${plural(ref.rows.length, "row")} with the information asked for.`
        : `Right number of rows; ${mapping.length} of ${required.length} required pieces of information match${aligned ? "" : ", but they are not combined correctly row by row"}.`,
  };
}

/* ---------------------------------------------------------------- code and test design */

function gradeCode(task: Extract<Task, { kind: "code" }>, key: Extract<TaskKey, { kind: "code" }>, a: TaskAnswer): Partial {
  const runner = RUNNERS[task.runner];
  const slots = a.kind === "code" ? a.slots : Object.fromEntries(task.slots.map((s) => [s.id, s.initial]));
  const pass = (input: Record<string, unknown>) => {
    const out = runner.run(slots, input);
    return out.ok && out.value === runner.reference(input);
  };
  const v = task.tests.filter((t) => pass(t.input)).length;
  const h = key.hidden.filter((t) => pass(t.input)).length;
  const total = task.tests.length + key.hidden.length;
  return { score: (v + h) / total, feedback: `Visible tests: ${v} of ${task.tests.length} pass. Additional server tests: ${h} of ${key.hidden.length} pass.` };
}

function gradeTestcases(task: Extract<Task, { kind: "testcases" }>, key: Extract<TaskKey, { kind: "testcases" }>, a: TaskAnswer): Partial {
  const runner = RUNNERS[task.runner];
  const rows = a.kind === "testcases" ? a.rows.slice(0, task.maxRows) : [];
  if (!rows.length) return { score: 0, feedback: "No test cases submitted." };
  const correct: Record<string, unknown>[] = [];
  for (const row of rows) {
    const input: Record<string, unknown> = {};
    for (const f of task.fields) input[f.id] = f.type === "number" ? (row[f.id] === "" || row[f.id] === undefined ? NaN : Number(row[f.id])) : row[f.id] ?? "";
    try {
      if (task.fields.some((f) => f.type === "number" && Number.isNaN(input[f.id] as number))) continue;
      if (String(row.expected ?? "").trim() === runner.reference(input)) correct.push(input);
    } catch {
      /* an input the routine rejects cannot be a passing test case */
    }
  }
  const covered = key.partitions.filter((p) => correct.some((i) => p.match(i)));
  const acc = correct.length / Math.max(rows.length, task.minRows);
  const cov = covered.length / key.partitions.length;
  return {
    score: 0.35 * acc + 0.65 * cov,
    feedback: `${correct.length} of ${rows.length} test cases state the required result. They cover ${covered.length} of ${key.partitions.length} behaviours that need a test${covered.length ? ` (${covered.map((p) => p.label.toLowerCase()).join("; ")})` : ""}.`,
  };
}

/* ---------------------------------------------------------------- diagrams */

const nm = (s: string) => s.toLowerCase().replace(/[^a-z0-9*\[\]]/g, "");

function names(p: Parsed, id: string) {
  const n = [...p.nodes, ...p.participants].find((x) => x.id === id);
  return new Set([nm(id), nm(n?.label ?? id)]);
}

type NEdge = { from: string; to: string; inherit: boolean; cards: Record<string, string | undefined> };
function normEdges(p: Parsed): NEdge[] {
  return p.edges.map((e) => {
    const rev = e.arrow.startsWith("<");
    const from = rev ? e.to : e.from;
    const to = rev ? e.from : e.to;
    return { from, to, inherit: e.arrow.includes("|>") || e.arrow.includes("<|"), cards: { [e.from]: e.fromCard, [e.to]: e.toCard } };
  });
}

function edgeScore(p: Parsed, edges: NEdge[], rule: EdgeRule): number {
  const froms = (Array.isArray(rule.from) ? rule.from : [rule.from]).map(nm);
  const tos = (Array.isArray(rule.to) ? rule.to : [rule.to]).map(nm);
  const hit = (id: string, list: string[]) => list.some((x) => names(p, id).has(x));
  let best = 0;
  for (const e of edges) {
    if (rule.inherit && !e.inherit) continue;
    const fwd = hit(e.from, froms) && hit(e.to, tos);
    const back = (rule.undirected || (p.dialect === "class" && !rule.inherit)) && hit(e.to, froms) && hit(e.from, tos);
    if (!fwd && !back) continue;
    if (!rule.cards) return 1;
    const okCards = Object.entries(rule.cards).every(([node, accepted]) => {
      const id = [e.from, e.to].find((x) => names(p, x).has(nm(node)));
      return id !== undefined && accepted.map(normCard).includes(normCard(e.cards[id]));
    });
    best = Math.max(best, okCards ? 1 : 0.5);
  }
  return best;
}

function gradeDiagram(task: Extract<Task, { kind: "diagram" }>, key: Extract<TaskKey, { kind: "diagram" }>, a: TaskAnswer): Partial {
  if (a.kind !== "diagram" || !a.source.trim()) return { score: 0, feedback: "No diagram submitted." };
  const p = parseMermaid(a.source, task.dialect);
  const edges = normEdges(p);
  const parts: number[] = [];
  const notes: string[] = [];
  if (key.edges?.length) {
    const s = key.edges.map((r) => edgeScore(p, edges, r));
    const full = s.filter((x) => x === 1).length;
    parts.push(s.reduce((x, y) => x + y, 0) / s.length);
    notes.push(`${full} of ${key.edges.length} required ${p.dialect === "class" ? "relationships" : "transitions"} present${s.some((x) => x === 0.5) ? " (some with incorrect multiplicities)" : ""}`);
  }
  if (key.messages?.length) {
    const msgMatch = (m: (typeof p.messages)[number], r: MessageRule) => names(p, m.from).has(nm(r.from)) && (Array.isArray(r.to) ? r.to : [r.to]).some((t) => names(p, m.to).has(nm(t)));
    const l = lcs(p.messages, key.messages, msgMatch);
    parts.push(l / key.messages.length);
    notes.push(`${l} of ${key.messages.length} required interactions present in a valid order`);
  }
  let forbidden = 0;
  for (const r of key.forbidden ?? []) if (edgeScore(p, edges, { ...r, cards: undefined }) > 0) forbidden++;
  for (const r of key.forbiddenMessages ?? []) if (p.messages.some((m) => names(p, m.from).has(nm(r.from)) && (Array.isArray(r.to) ? r.to : [r.to]).some((t) => names(p, m.to).has(nm(t))))) forbidden++;
  if (forbidden) notes.push(`${plural(forbidden, "path")} that the scenario does not allow`);
  if (p.errors.length) notes.push(`${plural(p.errors.length, "line")} could not be read`);
  const base = parts.length ? parts.reduce((x, y) => x + y, 0) / parts.length : 0;
  return { score: clamp(base - 0.15 * forbidden), feedback: `${notes.join("; ")}.` };
}

/* ---------------------------------------------------------------- structured writing */

function gradeStories(task: Extract<Task, { kind: "stories" }>, a: TaskAnswer): Partial {
  const stories = a.kind === "stories" ? a.stories.slice(0, task.maxStories) : [];
  const filled = (s: string) => s.trim().split(/\s+/).filter(Boolean).length >= 2;
  const gwt = (c: string) => /\bgiven\b/i.test(c) && /\bwhen\b/i.test(c) && /\bthen\b/i.test(c);
  const valid = stories.filter((s) => filled(s.asA) && filled(s.iWant) && filled(s.soThat) && s.criteria.filter(gwt).length >= task.minCriteria).length;
  return { score: clamp(valid / task.minStories), feedback: `${valid} of the ${task.minStories} required stories are complete (role, need, benefit and ${task.minCriteria}+ Given/When/Then criteria).` };
}

function gradeForm(key: Extract<TaskKey, { kind: "form" }>, a: TaskAnswer): Partial {
  const entries = a.kind === "form" ? a.entries : [];
  const parts: number[] = [];
  const notes: string[] = [];
  if (key.fields) {
    const f = Object.entries(key.fields);
    const ok = f.filter(([id, accepted]) => accepted.some((v) => norm(v) === norm(entries[0]?.[id]))).length;
    parts.push(ok / f.length);
    notes.push(`${ok} of ${f.length} assessed selections correct`);
  }
  if (key.coverage) {
    const present = new Set(entries.map((e) => e[key.coverage!.field]));
    const ok = key.coverage.groups.filter((g) => g.some((v) => present.has(v))).length;
    parts.push(ok / key.coverage.groups.length);
    notes.push(`${ok} of ${key.coverage.groups.length} areas that need coverage are covered`);
  }
  return { score: parts.length ? parts.reduce((x, y) => x + y, 0) / parts.length : 0, feedback: `${notes.join("; ")}.` };
}

function gradeLinereview(task: Extract<Task, { kind: "linereview" }>, key: Extract<TaskKey, { kind: "linereview" }>, a: TaskAnswer): Partial {
  const flags = a.kind === "linereview" ? a.flags.slice(0, task.maxFlags) : [];
  let total = 0;
  let found = 0;
  let categorised = 0;
  let credit = 0;
  for (const [file, lines] of Object.entries(key.flags))
    for (const [line, cats] of Object.entries(lines)) {
      total++;
      const f = flags.find((x) => x.file === file && x.line === Number(line));
      if (!f) continue;
      found++;
      if (!task.categories) credit += 1;
      else {
        const ok = cats.length === 0 || cats.includes(f.category ?? "");
        if (ok) categorised++;
        credit += ok ? 1 : 0.6;
      }
    }
  const wrong = flags.filter((f) => !key.flags[f.file]?.[f.line] && !key.neutral?.[f.file]?.includes(f.line)).length;
  return {
    score: clamp((credit - 0.5 * wrong) / total),
    feedback: `Found ${found} of ${total} problem lines${task.categories ? ` (${categorised} with the best-fitting category)` : ""}${wrong ? `; ${plural(wrong, "flagged line")} that ${wrong === 1 ? "is" : "are"} not a problem` : ""}.`,
  };
}

/* ---------------------------------------------------------------- tools: terminal, API, analytics */

function gradeTerminal(content: ActivityContent, task: Extract<Task, { kind: "terminal" }>, key: Extract<TaskKey, { kind: "terminal" }>, a: TaskAnswer): Partial {
  const res = content.resources.find((r) => r.id === task.repoResource);
  if (!res || res.kind !== "repo") throw new Error(`Repository resource missing for ${task.id}`);
  const commands = a.kind === "terminal" ? a.commands.slice(0, 200) : [];
  if (!commands.length) return { score: 0, feedback: "No terminal work recorded." };
  const { state } = replay(res.repo as RepoDef, commands);
  const met = key.checks.filter((c) => c.test(state));
  return { score: met.length / key.checks.length, feedback: key.checks.map((c) => `${met.includes(c) ? "✓" : "✗"} ${c.label}`).join(" · ") };
}

function gradeApi(task: Extract<Task, { kind: "api" }>, key: Extract<TaskKey, { kind: "api" }>, a: TaskAnswer, answers: Answers): Partial {
  const service = SERVICES[task.service];
  const history = a.kind === "api" ? a.history.slice(0, 200) : [];
  const chosen = a.kind === "api" ? a.goals : {};
  const ids = Object.keys(key.goals);
  const met = ids.filter((g) => {
    const entry = history[chosen[g] ?? -1];
    if (!entry) return false;
    const res = service(entry.request, answers as Record<string, unknown>);
    return key.goals[g](entry.request, res);
  });
  return { score: met.length / ids.length, feedback: `${met.length} of ${ids.length} behaviours demonstrated by a request in your history (re-run on the server).` };
}

function frameFor(dataset: string): Frame {
  const d = DATASETS[dataset];
  if (!d) throw new Error(`Unknown dataset ${dataset}`);
  return d.frame();
}

function gradePipeline(task: Extract<Task, { kind: "pipeline" }>, key: Extract<TaskKey, { kind: "pipeline" }>, a: TaskAnswer): Partial {
  const df = frameFor(task.dataset);
  const slots = a.kind === "pipeline" ? a.slots : {};
  const scores: number[] = [];
  const notes: string[] = [];
  for (const slot of task.slots) {
    const k = key.slots[slot.id];
    const ops = (slots[slot.id] ?? []).slice(0, 30);
    const ref = runPipeline(df, k.reference).frame;
    const mine = runPipeline(df, ops);
    if (!ops.length || mine.error) {
      scores.push(0);
      notes.push(`${slot.label}: ${ops.length ? "pipeline fails" : "not built"}`);
      continue;
    }
    let s: number;
    if (k.compare === "rows") {
      const sig = (v: unknown) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v === null ? "∅" : String(v));
      const mineRows = mine.frame.rows.map((r) => Object.values(r).map(sig));
      const matched = ref.rows.filter((r) => {
        const want = Object.values(r).map(sig);
        return mineRows.some((m) => want.every((w) => m.some((x) => (typeof w === "number" && typeof x === "number" ? Math.abs(w - x) <= 0.0015 : x === w))));
      }).length;
      s = matched / ref.rows.length;
      if (mine.frame.rows.length > ref.rows.length * 1.5 + 1) s *= 0.5;
    } else {
      const col = k.compare.set;
      if (!mine.frame.columns.includes(col)) s = 0;
      else {
        const want = new Set(ref.rows.map((r) => String(r[col])));
        const got = mine.frame.rows.map((r) => String(r[col]));
        const gotSet = new Set(got);
        const inter = [...gotSet].filter((x) => want.has(x)).length;
        s = (inter / (want.size + gotSet.size - inter)) * (got.length === gotSet.size ? 1 : 0.5);
      }
    }
    scores.push(s);
    notes.push(`${slot.label}: ${s >= 0.999 ? "matches" : s > 0 ? "partly matches" : "does not match"}`);
  }
  return { score: scores.reduce((x, y) => x + y, 0) / scores.length, feedback: `${notes.join(" · ")}.` };
}

/* ---------------------------------------------------------------- entry point */

async function gradeTask(content: ActivityContent, task: Task, key: TaskKey, a: TaskAnswer | undefined, answers: Answers): Promise<Partial> {
  if (!a) a = { kind: "text", text: "" };
  switch (key.kind) {
    case "single": return gradeSingle(key, a);
    case "multi": return gradeMulti(key, a);
    case "grid": return gradeGrid(key, a);
    case "order": return gradeOrder(key, a);
    case "sql": return gradeSql(task as Extract<Task, { kind: "sql" }>, key, a);
    case "code": return gradeCode(task as Extract<Task, { kind: "code" }>, key, a);
    case "testcases": return gradeTestcases(task as Extract<Task, { kind: "testcases" }>, key, a);
    case "diagram": return gradeDiagram(task as Extract<Task, { kind: "diagram" }>, key, a);
    case "stories": return gradeStories(task as Extract<Task, { kind: "stories" }>, a);
    case "form": return gradeForm(key, a);
    case "linereview": return gradeLinereview(task as Extract<Task, { kind: "linereview" }>, key, a);
    case "terminal": return gradeTerminal(content, task as Extract<Task, { kind: "terminal" }>, key, a);
    case "api": return gradeApi(task as Extract<Task, { kind: "api" }>, key, a, answers);
    case "pipeline": return gradePipeline(task as Extract<Task, { kind: "pipeline" }>, key, a);
    case "text": return { score: 0, feedback: "" };
  }
}

export async function gradeActivity(content: ActivityContent, answers: Answers): Promise<GradeResult> {
  const keys = KEYS[content.key];
  if (!keys) throw new Error(`No answer key for ${content.key}`);
  const criteria: CriterionResult[] = [];
  let autoPoints = 0;
  let autoMax = 0;
  let reviewMax = 0;
  for (const task of content.tasks) {
    const key = keys[task.id];
    if (!key) throw new Error(`No answer key for ${content.key}/${task.id}`);
    const answer = answers[task.id];
    if (answer && answer.kind !== task.kind) throw new Error(`Answer for ${task.id} has the wrong shape.`);
    if (task.points > 0) {
      const r = await gradeTask(content, task, key, answer, answers);
      const pts = round2(task.points * clamp(r.score));
      autoPoints += pts;
      autoMax += task.points;
      criteria.push({ id: task.id, label: task.title, kind: "auto", points: pts, max: task.points, status: pts >= task.points - 0.005 ? "met" : pts > 0 ? "partial" : "not_met", feedback: r.feedback });
    }
    for (const c of task.review?.criteria ?? []) {
      reviewMax += c.max;
      criteria.push({ id: `${task.id}:${c.id}`, label: `${task.title} — ${c.label}`, kind: "review", points: null, max: c.max, status: "pending", feedback: c.description });
    }
  }
  return { autoPoints: round2(autoPoints), autoMax, reviewMax, criteria };
}

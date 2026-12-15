"use client";

import { Fragment, useState } from "react";
import { RUNNERS } from "@/simulations/runners";
import type { Outcome } from "@/simulations/runners/types";
import { CellInput } from "./basic-tasks";
import { Md } from "./md";
import type { SandboxMeta, TaskProps } from "./shared";

/* ───────────────────────── Code: fill the editable conditions, run the visible tests ───────────────────────── */

export function CodeTask({ task, answer, set, ctx }: TaskProps<"code">) {
  const slots = answer?.slots ?? Object.fromEntries(task.slots.map((s) => [s.id, s.initial]));
  const [results, setResults] = useState<{ id: string; out: Outcome; expected: string }[] | null>(null);
  const runner = RUNNERS[task.runner];
  const parts = task.template.split(/⟦([a-z0-9_-]+)⟧/i);
  const slotLabel = Object.fromEntries(task.slots.map((s) => [s.id, s.label]));
  const put = (id: string, v: string) => {
    set({ kind: "code", slots: { ...slots, [id]: v } });
    setResults(null);
  };
  const runTests = () => setResults(task.tests.map((t) => ({ id: t.id, out: runner.run(slots, t.input), expected: runner.reference(t.input) })));
  const passed = results?.filter((r) => r.out.ok && r.out.value === r.expected).length ?? 0;

  return (
    <div className="sim-code">
      <div className="sim-editor">
        <div className="sim-editor-bar">
          <span className="mono">{task.fileName}</span>
          <span className="faint">{task.language}</span>
        </div>
        <pre className="sim-code-pre">
          <code>
            {parts.map((p, i) =>
              i % 2 === 0 ? (
                <Fragment key={i}>{p}</Fragment>
              ) : (
                <input
                  key={i}
                  className="sim-slot"
                  aria-label={slotLabel[p] ?? p}
                  title={slotLabel[p]}
                  spellCheck={false}
                  autoComplete="off"
                  value={slots[p] ?? ""}
                  readOnly={ctx.readOnly}
                  maxLength={400}
                  style={{ width: `${Math.max(8, (slots[p] ?? "").length + 2)}ch` }}
                  onChange={(e) => put(p, e.target.value)}
                />
              ),
            )}
          </code>
        </pre>
      </div>
      <ul className="sim-slot-list">
        {task.slots.map((s) => (
          <li key={s.id}>
            <span className="sim-slot-tag">{s.id}</span> {s.label}
          </li>
        ))}
      </ul>
      {task.context && <Md text={task.context} className="sim-context" />}
      <div className="btn-row">
        <button type="button" className="btn btn-primary btn-sm" onClick={runTests}>Run visible tests</button>
        {results && (
          <span className={`status ${passed === results.length ? "status-active" : "status-gold"}`} aria-live="polite">
            {passed} / {results.length} passing
          </span>
        )}
      </div>
      {results && (
        <div className="table-wrap">
          <table className="table sim-results-table">
            <thead>
              <tr>
                <th scope="col">Test</th>
                <th scope="col">Input</th>
                <th scope="col">Result</th>
                <th scope="col">Required</th>
              </tr>
            </thead>
            <tbody>
              {results.map((r) => {
                const t = task.tests.find((x) => x.id === r.id)!;
                const ok = r.out.ok && r.out.value === r.expected;
                return (
                  <tr key={r.id} className={ok ? "is-pass" : "is-fail"}>
                    <td>
                      <span aria-hidden>{ok ? "✓" : "✗"}</span> {t.name}
                    </td>
                    <td className="faint">{t.description}</td>
                    <td className="mono">{r.out.ok ? r.out.value : <span className="sim-err">{r.out.kind === "syntax" ? "Syntax error" : "Error"}: {r.out.error}</span>}</td>
                    <td className="mono">{r.expected}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="sim-hint">
        Visible tests run in your browser. Hidden tests run on submission and check the same rules with other inputs.
      </p>
    </div>
  );
}

/* ───────────────────────── Test cases: design inputs and the result each must produce ───────────────────────── */

export function TestcasesTask({ task, answer, set, ctx }: TaskProps<"testcases">) {
  const rows = answer?.rows ?? [];
  const runner = RUNNERS[task.runner];
  const codeTask = ctx.content.tasks.find((t) => t.kind === "code" && t.runner === task.runner);
  const codeSlots = codeTask?.kind === "code" ? (ctx.answers[codeTask.id]?.kind === "code" ? (ctx.answers[codeTask.id] as { slots: Record<string, string> }).slots : Object.fromEntries(codeTask.slots.map((s) => [s.id, s.initial]))) : {};
  const [ran, setRan] = useState<Record<number, Outcome>>({});
  const put = (next: Record<string, string | number>[]) => {
    set({ kind: "testcases", rows: next });
    setRan({});
  };
  const patch = (i: number, k: string, v: string | number | boolean) => put(rows.map((r, j) => (j === i ? { ...r, [k]: typeof v === "boolean" ? String(v) : v } : r)));
  const inputOf = (r: Record<string, string | number>) => Object.fromEntries(task.fields.map((f) => [f.id, f.type === "number" ? (r[f.id] === "" || r[f.id] === undefined ? NaN : Number(r[f.id])) : r[f.id] ?? ""]));
  const runAll = () => {
    const out: Record<number, Outcome> = {};
    rows.forEach((r, i) => {
      const input = inputOf(r);
      if (task.fields.some((f) => f.type === "number" && Number.isNaN(input[f.id] as number))) out[i] = { ok: false, kind: "runtime", error: "Fill every number." };
      else {
        try {
          out[i] = runner.run(codeSlots, input);
        } catch (e) {
          out[i] = { ok: false, kind: "runtime", error: e instanceof Error ? e.message : String(e) };
        }
      }
    });
    setRan(out);
  };
  const runLabel = codeTask ? "Your corrected code returns" : "The routine returns";

  return (
    <div className="sim-testcases">
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">#</th>
              {task.fields.map((f) => (
                <th key={f.id} scope="col">{f.label}</th>
              ))}
              <th scope="col">Expected result</th>
              <th scope="col">{runLabel}</th>
              <th scope="col"><span className="sr-only">Remove</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td className="mono">{i + 1}</td>
                {task.fields.map((f) => (
                  <td key={f.id}>
                    <CellInput col={f} label={`Row ${i + 1}: ${f.label}`} value={r[f.id]} disabled={ctx.readOnly} onChange={(v) => patch(i, f.id, v)} />
                  </td>
                ))}
                <td>
                  {task.outcomes.length ? (
                    <select className="select sim-cell" aria-label={`Row ${i + 1}: expected result`} value={String(r.expected ?? "")} disabled={ctx.readOnly} onChange={(e) => patch(i, "expected", e.target.value)}>
                      <option value="">—</option>
                      {task.outcomes.map((o) => (
                        <option key={o} value={o}>{o}</option>
                      ))}
                    </select>
                  ) : (
                    <input className="input sim-cell mono" aria-label={`Row ${i + 1}: expected result`} value={String(r.expected ?? "")} readOnly={ctx.readOnly} maxLength={200} onChange={(e) => patch(i, "expected", e.target.value)} />
                  )}
                </td>
                <td className="mono sim-ran">{ran[i] ? ran[i].ok ? ran[i].value : <span className="sim-err">{ran[i].error}</span> : <span className="faint">—</span>}</td>
                <td>
                  {!ctx.readOnly && (
                    <button type="button" className="btn btn-xs btn-ghost" aria-label={`Remove row ${i + 1}`} onClick={() => put(rows.filter((_, j) => j !== i))}>✕</button>
                  )}
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={task.fields.length + 4} className="sim-empty">No test cases yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="btn-row">
        {!ctx.readOnly && rows.length < task.maxRows && (
          <button type="button" className="btn btn-sm" onClick={() => put([...rows, { expected: "" }])}>+ Add test case</button>
        )}
        <button type="button" className="btn btn-sm" onClick={runAll} disabled={!rows.length}>Run</button>
      </div>
      <p className="sim-hint">
        {task.minRows}–{task.maxRows} test cases.{" "}
        {codeTask ? "“Run” executes your corrected code from the earlier task, which may itself be wrong: record the result the specification requires." : "“Run” executes the routine as it is today."}
      </p>
    </div>
  );
}

/* ───────────────────────── SQL: query the sandbox database ───────────────────────── */

type SqlRun = { ok: true; columns: string[]; rows: (string | number | null)[][]; truncated: boolean; ms: number } | { ok: false; error: string };

export function SqlConsole({ activityId, target, query, onQuery, readOnly, sandbox }: { activityId: string; target: string; query: string; onQuery: (q: string) => void; readOnly: boolean; sandbox?: SandboxMeta[string] }) {
  const [res, setRes] = useState<SqlRun | null>(null);
  const [busy, setBusy] = useState(false);
  const exec = async () => {
    setBusy(true);
    try {
      const r = await fetch(`/api/simulations/${activityId}/sql`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ target, query }) });
      const body = await r.json().catch(() => ({ error: "The database did not respond." }));
      setRes(r.ok ? (body as SqlRun) : { ok: false, error: body.error ?? `Request failed (${r.status}).` });
    } catch {
      setRes({ ok: false, error: "Network error: check your connection and run the query again." });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="sim-sql">
      {sandbox && (
        <details className="sim-schema-mini">
          <summary>Tables in {sandbox.title}</summary>
          <ul>
            {sandbox.tables.map((t) => (
              <li key={t.name}>
                <span className="mono">{t.name}</span>
                <span className="faint"> ({t.columns.map((c) => c.name).join(", ")})</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      <textarea
        className="textarea sim-sql-input"
        aria-label="SQL query"
        spellCheck={false}
        value={query}
        readOnly={readOnly}
        maxLength={4000}
        onChange={(e) => onQuery(e.target.value)}
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
            e.preventDefault();
            void exec();
          }
        }}
      />
      <div className="btn-row">
        <button type="button" className="btn btn-primary btn-sm" onClick={exec} disabled={busy || !query.trim()}>
          {busy ? "Running…" : "Run query"}
        </button>
        <span className="faint">Ctrl + Enter · read-only, simulated data · results limited to 500 rows</span>
      </div>
      <div aria-live="polite">
        {res && !res.ok && <p className="sim-err sim-sql-error">{res.error}</p>}
        {res?.ok && (
          <>
            <p className="faint">
              {res.rows.length} row{res.rows.length === 1 ? "" : "s"}
              {res.truncated ? " (truncated)" : ""} · {res.ms} ms
            </p>
            <ResultTable columns={res.columns} rows={res.rows} />
          </>
        )}
      </div>
    </div>
  );
}

export function ResultTable({ columns, rows }: { columns: string[]; rows: (string | number | null)[][] }) {
  return (
    <div className="table-wrap sim-result">
      <table className="table">
        <thead>
          <tr>{columns.map((c, i) => <th key={i} scope="col">{c}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>{r.map((v, j) => <td key={j} className="mono">{v === null ? <span className="faint">NULL</span> : String(v)}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SqlTask({ task, answer, set, ctx }: TaskProps<"sql">) {
  const query = answer?.query ?? task.starter;
  return (
    <div>
      <div className="sim-expect">
        <p className="field-label">The result should contain</p>
        <Md text={task.expect} />
      </div>
      <SqlConsole activityId={ctx.activityId} target={task.id} query={query} onQuery={(q) => set({ kind: "sql", query: q })} readOnly={ctx.readOnly} sandbox={ctx.sandboxes[task.sandbox]} />
      <p className="sim-hint">Your saved query is what is graded: it runs again against the same data when you submit.</p>
    </div>
  );
}

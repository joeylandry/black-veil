"use client";

import { useMemo, useState } from "react";
import { DATASETS } from "@/simulations/data/orders";
import { type AggFn, type FilterOp, type Frame, OP_KINDS, type Op, runPipeline, toPandas } from "@/simulations/engine/frame";
import { SERVICES } from "@/simulations/services";
import type { ApiHistoryEntry, ApiRequest } from "@/simulations/types";
import type { TaskProps } from "./shared";

/* ───────────────────────── API workbench ───────────────────────── */

const METHODS: ApiRequest["method"][] = ["GET", "POST", "PUT", "PATCH", "DELETE"];
const headersToText = (h: Record<string, string>) => Object.entries(h).map(([k, v]) => `${k}: ${v}`).join("\n");
const textToHeaders = (t: string) =>
  Object.fromEntries(
    t
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.includes(":"))
      .map((l) => [l.slice(0, l.indexOf(":")).trim(), l.slice(l.indexOf(":") + 1).trim()] as const)
      .filter(([k]) => k),
  );
const statusTone = (s: number) => (s < 300 ? "tone-green" : s < 500 ? "tone-amber" : "tone-red");

export function ApiTask({ task, answer, set, ctx }: TaskProps<"api">) {
  const history = answer?.history ?? [];
  const goals = answer?.goals ?? {};
  const preset = task.presets[0] ?? { method: "GET" as const, path: "/", headers: {}, body: "" };
  const [method, setMethod] = useState<ApiRequest["method"]>(preset.method);
  const [path, setPath] = useState(preset.path);
  const [headers, setHeaders] = useState(headersToText(preset.headers));
  const [body, setBody] = useState(preset.body);
  const [shown, setShown] = useState<number | null>(history.length ? history.length - 1 : null);
  const service = SERVICES[task.service];
  const put = (h: ApiHistoryEntry[], g: Record<string, number>) => set({ kind: "api", history: h, goals: g });

  const send = () => {
    if (ctx.readOnly || history.length >= 200) return;
    const request: ApiRequest = { method, path: path.trim().slice(0, 500), headers: textToHeaders(headers), body: body.slice(0, 4000) };
    const response = service(request, ctx.answers as Record<string, unknown>);
    const next = [...history, { request, response, at: new Date().toISOString() }];
    put(next, goals);
    setShown(next.length - 1);
  };
  const load = (r: ApiRequest) => {
    setMethod(r.method);
    setPath(r.path);
    setHeaders(headersToText(r.headers));
    setBody(r.body);
  };
  const entry = shown !== null ? history[shown] : null;

  return (
    <div className="sim-api">
      <div className="sim-api-grid">
        <section className="sim-api-req" aria-label="Request">
          <div className="sim-api-line">
            <select className="select" aria-label="Method" value={method} disabled={ctx.readOnly} onChange={(e) => setMethod(e.target.value as ApiRequest["method"])}>
              {METHODS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
            <input className="input mono" aria-label="Path" value={path} readOnly={ctx.readOnly} maxLength={500} onChange={(e) => setPath(e.target.value)} />
            <button type="button" className="btn btn-primary" onClick={send} disabled={ctx.readOnly || history.length >= 200}>Send</button>
          </div>
          <label className="field">
            <span className="field-label">Headers (one per line)</span>
            <textarea className="textarea mono sim-api-headers" rows={3} spellCheck={false} value={headers} readOnly={ctx.readOnly} onChange={(e) => setHeaders(e.target.value)} />
          </label>
          {method !== "GET" && method !== "DELETE" && (
            <label className="field">
              <span className="field-label">Body</span>
              <textarea className="textarea mono" rows={4} spellCheck={false} value={body} readOnly={ctx.readOnly} onChange={(e) => setBody(e.target.value)} />
            </label>
          )}
          {task.presets.length > 0 && !ctx.readOnly && (
            <div className="btn-row">
              {task.presets.map((p, i) => (
                <button key={i} type="button" className="btn btn-xs" onClick={() => load(p)}>
                  Load example {task.presets.length > 1 ? i + 1 : ""}
                </button>
              ))}
            </div>
          )}
        </section>
        <section className="sim-api-res" aria-label="Response" aria-live="polite">
          {entry ? (
            <>
              <div className="sim-api-status">
                <span className={`status ${statusTone(entry.response.status)}`}>{entry.response.status}</span>
                <span className="mono faint">
                  #{(shown ?? 0) + 1} {entry.request.method} {entry.request.path}
                </span>
              </div>
              {Object.keys(entry.response.headers).length > 0 && <pre className="sim-pre faint">{headersToText(entry.response.headers)}</pre>}
              <pre className="sim-pre">{prettyJson(entry.response.body)}</pre>
              {entry.response.trace && entry.response.trace.length > 0 && (
                <details className="sim-trace" open>
                  <summary>Service log</summary>
                  <pre className="sim-pre faint">{entry.response.trace.join("\n")}</pre>
                </details>
              )}
              {!ctx.readOnly && (
                <button type="button" className="btn btn-xs" onClick={() => load(entry.request)}>Edit and resend</button>
              )}
            </>
          ) : (
            <p className="faint">Send a request to see the response.</p>
          )}
        </section>
      </div>

      {history.length > 0 && (
        <details className="sim-history" open={history.length <= 8}>
          <summary>History ({history.length})</summary>
          <ol>
            {history.map((h, i) => (
              <li key={i}>
                <button type="button" className={`sim-hist-btn ${i === shown ? "is-on" : ""}`} onClick={() => setShown(i)}>
                  <span className={`status ${statusTone(h.response.status)}`}>{h.response.status}</span>
                  <span className="mono">
                    #{i + 1} {h.request.method} {h.request.path}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </details>
      )}

      <h3 className="sim-subhead">Evidence for each behaviour</h3>
      <ul className="sim-goals">
        {task.goals.map((g) => (
          <li key={g.id}>
            <span>{g.label}</span>
            <select
              className="select"
              aria-label={`Request demonstrating: ${g.label}`}
              value={goals[g.id] ?? ""}
              disabled={ctx.readOnly || !history.length}
              onChange={(e) => {
                const next = { ...goals };
                if (e.target.value === "") delete next[g.id];
                else next[g.id] = Number(e.target.value);
                put(history, next);
              }}
            >
              <option value="">— attach a request —</option>
              {history.map((h, i) => (
                <option key={i} value={i}>
                  #{i + 1} {h.request.method} {h.request.path} → {h.response.status}
                </option>
              ))}
            </select>
          </li>
        ))}
      </ul>
      <p className="sim-hint">The service is a deterministic simulation. On submission, each attached request is sent again to the same service, with your final answers in place.</p>
    </div>
  );
}

function prettyJson(s: string) {
  try {
    return JSON.stringify(JSON.parse(s), null, 2);
  } catch {
    return s;
  }
}

/* ───────────────────────── Pipeline builder (pandas-style) ───────────────────────── */

const FILTER_OPS: FilterOp[] = ["==", "!=", ">", ">=", "<", "<=", "contains", "isnull", "notnull"];
const AGG_FNS: AggFn[] = ["count", "sum", "mean", "min", "max", "nunique"];

function blank(kind: Op["kind"], cols: string[]): Op {
  const c = cols[0] ?? "";
  switch (kind) {
    case "filter": return { kind, col: c, op: "==", value: "" };
    case "derive": return { kind, name: "flag", fn: "flag", col: c, arg: "" };
    case "groupby": return { kind, by: [c], aggs: [{ col: c, fn: "count", as: "n" }] };
    case "sort": return { kind, col: c, desc: true };
    case "head": return { kind, n: 10 };
    case "dropna": return { kind, cols: [] };
    case "drop_duplicates": return { kind, cols: [] };
    case "select": return { kind, cols: [] };
  }
}

/** The columns available before each step (so editors only offer columns that exist). */
function columnsBefore(df: Frame, ops: Op[]) {
  const out: string[][] = [];
  let cur = df;
  for (const op of ops) {
    out.push(cur.columns);
    const r = runPipeline(cur, [op]);
    if (r.error) {
      cur = { columns: cur.columns, rows: [] };
    } else cur = r.frame;
  }
  out.push(cur.columns);
  return out;
}

function ColsPicker({ cols, value, onChange, disabled, label }: { cols: string[]; value: string[]; onChange: (v: string[]) => void; disabled: boolean; label: string }) {
  return (
    <span className="sim-cols" role="group" aria-label={label}>
      {cols.map((c) => (
        <label key={c} className={`chip ${value.includes(c) ? "chip-gold" : ""}`}>
          <input type="checkbox" className="sr-only" checked={value.includes(c)} disabled={disabled} onChange={() => onChange(value.includes(c) ? value.filter((x) => x !== c) : [...value, c])} />
          {c}
        </label>
      ))}
    </span>
  );
}

function OpEditor({ op, cols, onChange, disabled }: { op: Op; cols: string[]; onChange: (o: Op) => void; disabled: boolean }) {
  const colSelect = (value: string, set: (v: string) => void, label: string) => (
    <select className="select sim-cell" aria-label={label} value={value} disabled={disabled} onChange={(e) => set(e.target.value)}>
      {!cols.includes(value) && <option value={value}>{value || "—"}</option>}
      {cols.map((c) => (
        <option key={c}>{c}</option>
      ))}
    </select>
  );
  switch (op.kind) {
    case "filter":
      return (
        <span className="sim-op-fields">
          {colSelect(op.col, (col) => onChange({ ...op, col }), "Column")}
          <select className="select sim-cell" aria-label="Comparison" value={op.op} disabled={disabled} onChange={(e) => onChange({ ...op, op: e.target.value as FilterOp })}>
            {FILTER_OPS.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
          {op.op !== "isnull" && op.op !== "notnull" && <input className="input sim-cell" aria-label="Value" value={op.value ?? ""} disabled={disabled} maxLength={80} onChange={(e) => onChange({ ...op, value: e.target.value })} />}
        </span>
      );
    case "derive":
      return (
        <span className="sim-op-fields">
          <input className="input sim-cell" aria-label="New column name" value={op.name} disabled={disabled} maxLength={40} onChange={(e) => onChange({ ...op, name: e.target.value.replace(/[^\w]/g, "_") })} />
          <span className="faint">=</span>
          <select className="select sim-cell" aria-label="Function" value={op.fn} disabled={disabled} onChange={(e) => onChange({ ...op, fn: e.target.value as typeof op.fn })}>
            <option value="flag">flag (col == value → 1/0)</option>
            <option value="hour">hour of</option>
            <option value="date">date of</option>
            <option value="weekday">weekday of</option>
            <option value="ratio">ratio (col / other)</option>
          </select>
          {colSelect(op.col, (col) => onChange({ ...op, col }), "Source column")}
          {op.fn === "flag" && <input className="input sim-cell" aria-label="Value that sets the flag" value={op.arg ?? ""} disabled={disabled} maxLength={80} onChange={(e) => onChange({ ...op, arg: e.target.value })} />}
          {op.fn === "ratio" && colSelect(op.arg ?? "", (arg) => onChange({ ...op, arg }), "Divide by column")}
        </span>
      );
    case "groupby":
      return (
        <span className="sim-op-fields is-stack">
          <span>
            <span className="faint">by </span>
            <ColsPicker cols={cols} value={op.by} disabled={disabled} label="Group by" onChange={(by) => onChange({ ...op, by })} />
          </span>
          {op.aggs.map((a, i) => (
            <span key={i} className="sim-op-fields">
              <input className="input sim-cell" aria-label="Result column name" value={a.as} disabled={disabled} maxLength={40} onChange={(e) => onChange({ ...op, aggs: op.aggs.map((x, j) => (j === i ? { ...x, as: e.target.value.replace(/[^\w]/g, "_") } : x)) })} />
              <span className="faint">=</span>
              <select className="select sim-cell" aria-label="Aggregate" value={a.fn} disabled={disabled} onChange={(e) => onChange({ ...op, aggs: op.aggs.map((x, j) => (j === i ? { ...x, fn: e.target.value as AggFn } : x)) })}>
                {AGG_FNS.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
              <span className="faint">of</span>
              {colSelect(a.col, (col) => onChange({ ...op, aggs: op.aggs.map((x, j) => (j === i ? { ...x, col } : x)) }), "Aggregated column")}
              {op.aggs.length > 1 && !disabled && (
                <button type="button" className="btn btn-xs btn-ghost" aria-label="Remove aggregate" onClick={() => onChange({ ...op, aggs: op.aggs.filter((_, j) => j !== i) })}>✕</button>
              )}
            </span>
          ))}
          {!disabled && op.aggs.length < 6 && (
            <button type="button" className="btn btn-xs" onClick={() => onChange({ ...op, aggs: [...op.aggs, { col: cols[0] ?? "", fn: "mean", as: `agg${op.aggs.length + 1}` }] })}>+ Aggregate</button>
          )}
        </span>
      );
    case "sort":
      return (
        <span className="sim-op-fields">
          {colSelect(op.col, (col) => onChange({ ...op, col }), "Sort column")}
          <select className="select sim-cell" aria-label="Direction" value={op.desc ? "desc" : "asc"} disabled={disabled} onChange={(e) => onChange({ ...op, desc: e.target.value === "desc" })}>
            <option value="desc">descending</option>
            <option value="asc">ascending</option>
          </select>
        </span>
      );
    case "head":
      return <input className="input sim-cell" type="number" min={1} max={500} aria-label="Rows" value={op.n} disabled={disabled} onChange={(e) => onChange({ ...op, n: Math.max(1, Math.min(500, Number(e.target.value) || 1)) })} />;
    case "dropna":
    case "drop_duplicates":
    case "select":
      return <ColsPicker cols={cols} value={op.cols} disabled={disabled} label="Columns" onChange={(c) => onChange({ ...op, cols: c })} />;
  }
}

export function PipelineTask({ task, answer, set, ctx }: TaskProps<"pipeline">) {
  const slots = useMemo(() => answer?.slots ?? {}, [answer]);
  const [slot, setSlot] = useState(task.slots[0]?.id ?? "");
  const [addKind, setAddKind] = useState<Op["kind"]>("filter");
  const df = useMemo(() => DATASETS[task.dataset]?.frame() ?? { columns: [], rows: [] }, [task.dataset]);
  const ops = useMemo(() => slots[slot] ?? [], [slots, slot]);
  const result = useMemo(() => runPipeline(df, ops), [df, ops]);
  const colsAt = useMemo(() => columnsBefore(df, ops), [df, ops]);
  const [showCode, setShowCode] = useState(false);
  const putOps = (next: Op[]) => set({ kind: "pipeline", slots: { ...slots, [slot]: next.slice(0, 30) } });
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= ops.length) return;
    const next = [...ops];
    [next[i], next[j]] = [next[j], next[i]];
    putOps(next);
  };
  const current = task.slots.find((s) => s.id === slot);
  const first = task.slots[0];
  const preview = result.frame.rows.slice(0, 25);

  return (
    <div className="sim-pipeline">
      <div className="sim-filetabs" role="tablist" aria-label="Analyses">
        {task.slots.map((s) => (
          <button key={s.id} type="button" role="tab" aria-selected={s.id === slot} className={`chip ${s.id === slot ? "chip-gold" : ""}`} onClick={() => setSlot(s.id)}>
            {s.label} {(slots[s.id]?.length ?? 0) > 0 && <span aria-label="built">•</span>}
          </button>
        ))}
      </div>
      {current?.detail && <p className="sim-slot-detail">{current.detail}</p>}
      <p className="faint">
        Each analysis starts from the raw dataset <span className="mono">{DATASETS[task.dataset]?.title ?? task.dataset}</span> ({df.rows.length} rows).
      </p>
      <ol className="sim-ops">
        {ops.map((op, i) => (
          <li key={i} className={result.failedAt === i ? "is-error" : ""}>
            <span className="sim-op-kind">{OP_KINDS.find((k) => k.kind === op.kind)?.label}</span>
            <OpEditor op={op} cols={colsAt[i] ?? df.columns} disabled={ctx.readOnly} onChange={(o) => putOps(ops.map((x, j) => (j === i ? o : x)))} />
            {!ctx.readOnly && (
              <span className="sim-order-btns">
                <button type="button" className="btn btn-xs" aria-label="Move step up" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                <button type="button" className="btn btn-xs" aria-label="Move step down" disabled={i === ops.length - 1} onClick={() => move(i, 1)}>↓</button>
                <button type="button" className="btn btn-xs btn-ghost" aria-label="Remove step" onClick={() => putOps(ops.filter((_, j) => j !== i))}>✕</button>
              </span>
            )}
          </li>
        ))}
        {!ops.length && <li className="sim-empty">No steps yet.</li>}
      </ol>
      {!ctx.readOnly && (
        <div className="btn-row">
          <select className="select sim-cell" aria-label="Step to add" value={addKind} onChange={(e) => setAddKind(e.target.value as Op["kind"])}>
            {OP_KINDS.map((k) => (
              <option key={k.kind} value={k.kind}>
                {k.label} — {k.help}
              </option>
            ))}
          </select>
          <button type="button" className="btn btn-sm" onClick={() => putOps([...ops, blank(addKind, colsAt[ops.length] ?? df.columns)])} disabled={ops.length >= 30}>+ Add step</button>
          {first && slot !== first.id && (slots[first.id]?.length ?? 0) > 0 && (
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => putOps([...(slots[first.id] ?? []), ...ops])}>Start with the “{first.label}” steps</button>
          )}
        </div>
      )}
      <div aria-live="polite">
        {result.error && (
          <p className="sim-err">
            Step {(result.failedAt ?? 0) + 1}: {result.error}
          </p>
        )}
        <p className="faint">
          Result: {result.frame.rows.length} rows × {result.frame.columns.length} columns{result.frame.rows.length > preview.length ? ` (first ${preview.length} shown)` : ""}
        </p>
        <div className="table-wrap sim-result">
          <table className="table">
            <thead>
              <tr>{result.frame.columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
            </thead>
            <tbody>
              {preview.map((r, i) => (
                <tr key={i}>{result.frame.columns.map((c) => <td key={c} className="mono">{r[c] === null ? <span className="faint">NaN</span> : String(r[c])}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <button type="button" className="btn btn-xs btn-ghost" aria-expanded={showCode} onClick={() => setShowCode((v) => !v)}>
        {showCode ? "Hide" : "Show"} equivalent pandas code
      </button>
      {showCode && <pre className="sim-pre">{`import pandas as pd\n${toPandas(ops, "orders")}`}</pre>}
      <p className="sim-hint">The pipeline runs in a built-in DataFrame engine, not a Python kernel. The pandas code is shown for reference.</p>
    </div>
  );
}

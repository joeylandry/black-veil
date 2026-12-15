"use client";

import { useId } from "react";
import type { GridColumn, StoryAnswer } from "@/simulations/types";
import { type TaskProps, words } from "./shared";

export function SingleTask({ task, answer, set, ctx }: TaskProps<"single">) {
  const name = useId();
  return (
    <fieldset className="sim-choices" disabled={ctx.readOnly}>
      <legend className="sr-only">{task.title}</legend>
      {task.options.map((o) => (
        <label key={o.id} className={`sim-choice ${answer?.value === o.id ? "is-on" : ""}`}>
          <input type="radio" name={name} checked={answer?.value === o.id} onChange={() => set({ kind: "single", value: o.id })} />
          <span>
            <strong>{o.label}</strong>
            {o.detail && <small>{o.detail}</small>}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

export function MultiTask({ task, answer, set, ctx }: TaskProps<"multi">) {
  const values = answer?.values ?? [];
  const toggle = (id: string) => set({ kind: "multi", values: values.includes(id) ? values.filter((v) => v !== id) : [...values, id] });
  return (
    <fieldset className="sim-choices" disabled={ctx.readOnly}>
      <legend className="sr-only">{task.title}</legend>
      {task.options.map((o) => (
        <label key={o.id} className={`sim-choice ${values.includes(o.id) ? "is-on" : ""}`}>
          <input type="checkbox" checked={values.includes(o.id)} onChange={() => toggle(o.id)} />
          <span>
            <strong>{o.label}</strong>
            {o.detail && <small>{o.detail}</small>}
          </span>
        </label>
      ))}
      <p className="sim-hint">Select every item that applies. Incorrect selections reduce the score.</p>
    </fieldset>
  );
}

export function CellInput({ col, value, onChange, disabled, label }: { col: GridColumn; value: string | number | boolean | undefined; onChange: (v: string | number | boolean) => void; disabled: boolean; label: string }) {
  switch (col.type) {
    case "select":
      return (
        <select className="select sim-cell" aria-label={label} value={String(value ?? "")} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
          <option value="">—</option>
          {col.options.map((o) => (
            <option key={o} value={o}>{o}</option>
          ))}
        </select>
      );
    case "number":
      return (
        <span className="sim-num">
          <input
            className="input sim-cell"
            type="number"
            aria-label={label}
            step={col.step ?? "any"}
            min={col.min}
            max={col.max}
            value={value === undefined || value === "" ? "" : String(value)}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))}
          />
          {col.suffix && <span className="faint">{col.suffix}</span>}
        </span>
      );
    case "check":
      return <input type="checkbox" className="sim-check" aria-label={label} checked={value === true} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />;
    case "text":
      return <input className="input sim-cell" aria-label={label} value={String(value ?? "")} disabled={disabled} maxLength={300} onChange={(e) => onChange(e.target.value)} />;
  }
}

export function GridTask({ task, answer, set, ctx }: TaskProps<"grid">) {
  const cells = answer?.cells ?? {};
  const update = (row: string, col: string, v: string | number | boolean) => set({ kind: "grid", cells: { ...cells, [row]: { ...(cells[row] ?? {}), [col]: v } } });
  return (
    <div className="table-wrap sim-grid">
      <table className="table">
        <thead>
          <tr>
            <th scope="col">Item</th>
            {task.columns.map((c) => (
              <th key={c.id} scope="col">{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {task.rows.map((r) => (
            <tr key={r.id}>
              <th scope="row">
                <span className="sim-row-label">{r.label}</span>
                {r.detail && <small className="sim-row-detail">{r.detail}</small>}
              </th>
              {task.columns.map((c) => (
                <td key={c.id}>
                  <CellInput col={c} label={`${r.label}: ${c.label}`} value={cells[r.id]?.[c.id]} disabled={ctx.readOnly} onChange={(v) => update(r.id, c.id, v)} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function OrderTask({ task, answer, set, ctx }: TaskProps<"order">) {
  const byId = Object.fromEntries(task.items.map((i) => [i.id, i]));
  const touched = !!answer;
  const order = answer?.order ?? (task.pool ? [] : task.items.map((i) => i.id));
  const pool = task.items.filter((i) => !order.includes(i.id));
  const put = (next: string[]) => set({ kind: "order", order: next });
  const move = (idx: number, d: -1 | 1) => {
    const j = idx + d;
    if (j < 0 || j >= order.length) return;
    const next = [...order];
    [next[idx], next[j]] = [next[j], next[idx]];
    put(next);
  };
  return (
    <div className="sim-order">
      <ol className="sim-order-list" aria-label="Your sequence">
        {order.map((id, idx) => (
          <li key={id}>
            <span className="sim-order-n">{idx + 1}</span>
            <span className="grow">
              <strong>{byId[id]?.label}</strong>
              {byId[id]?.detail && <small>{byId[id].detail}</small>}
            </span>
            {!ctx.readOnly && (
              <span className="sim-order-btns">
                <button type="button" className="btn btn-xs" onClick={() => move(idx, -1)} disabled={idx === 0} aria-label={`Move ${byId[id]?.label} up`}>↑</button>
                <button type="button" className="btn btn-xs" onClick={() => move(idx, 1)} disabled={idx === order.length - 1} aria-label={`Move ${byId[id]?.label} down`}>↓</button>
                {task.pool && (
                  <button type="button" className="btn btn-xs" onClick={() => put(order.filter((x) => x !== id))} aria-label={`Remove ${byId[id]?.label}`}>✕</button>
                )}
              </span>
            )}
          </li>
        ))}
        {!order.length && <li className="sim-empty">Add steps from the list below.</li>}
      </ol>
      {task.pool && pool.length > 0 && (
        <div className="sim-pool">
          <p className="field-label">Available steps</p>
          <ul>
            {pool.map((i) => (
              <li key={i.id}>
                <button type="button" className="btn btn-sm" disabled={ctx.readOnly} onClick={() => put([...order, i.id])}>
                  + {i.label}
                </button>
                {i.detail && <small>{i.detail}</small>}
              </li>
            ))}
          </ul>
          <p className="sim-hint">Not every step belongs in the sequence.</p>
        </div>
      )}
      {!touched && !task.pool && !ctx.readOnly && (
        <div className="sim-confirm">
          <span className="faint">Arrange the items, or confirm this order if you believe it is already correct.</span>
          <button type="button" className="btn btn-sm" onClick={() => put(order)}>Confirm this order</button>
        </div>
      )}
    </div>
  );
}

export function TextTask({ task, answer, set, ctx }: TaskProps<"text">) {
  const text = answer?.text ?? "";
  const n = words(text);
  const id = useId();
  return (
    <div className="field">
      <label className="sr-only" htmlFor={id}>{task.title}</label>
      <textarea
        id={id}
        className="textarea sim-text"
        value={text}
        placeholder={task.placeholder}
        readOnly={ctx.readOnly}
        maxLength={8000}
        onChange={(e) => set({ kind: "text", text: e.target.value })}
      />
      <p className={`sim-hint ${n < task.minWords ? "" : "is-ok"}`} aria-live="polite">
        {n} words{n < task.minWords ? ` · at least ${task.minWords} needed` : ""}
      </p>
    </div>
  );
}

const emptyStory = (): StoryAnswer => ({ title: "", asA: "", iWant: "", soThat: "", criteria: ["Given \nWhen \nThen "] });

export function StoriesTask({ task, answer, set, ctx }: TaskProps<"stories">) {
  const stories = answer?.stories ?? [];
  const put = (next: StoryAnswer[]) => set({ kind: "stories", stories: next });
  const patch = (i: number, p: Partial<StoryAnswer>) => put(stories.map((s, j) => (j === i ? { ...s, ...p } : s)));
  return (
    <div className="sim-stories">
      {stories.map((s, i) => (
        <article key={i} className="sim-card">
          <div className="sim-card-head">
            <strong>Story {i + 1}</strong>
            {!ctx.readOnly && (
              <button type="button" className="btn btn-xs btn-ghost" onClick={() => put(stories.filter((_, j) => j !== i))}>Remove</button>
            )}
          </div>
          <div className="form-grid sim-story-grid">
            <label className="field">
              <span className="field-label">Title</span>
              <input className="input" value={s.title} readOnly={ctx.readOnly} maxLength={160} onChange={(e) => patch(i, { title: e.target.value })} />
            </label>
            <label className="field">
              <span className="field-label">As a</span>
              <input className="input" value={s.asA} readOnly={ctx.readOnly} maxLength={200} onChange={(e) => patch(i, { asA: e.target.value })} />
            </label>
            <label className="field">
              <span className="field-label">I want</span>
              <input className="input" value={s.iWant} readOnly={ctx.readOnly} maxLength={300} onChange={(e) => patch(i, { iWant: e.target.value })} />
            </label>
            <label className="field">
              <span className="field-label">So that</span>
              <input className="input" value={s.soThat} readOnly={ctx.readOnly} maxLength={300} onChange={(e) => patch(i, { soThat: e.target.value })} />
            </label>
          </div>
          <p className="field-label">Acceptance criteria (Given / When / Then)</p>
          {s.criteria.map((c, ci) => (
            <div key={ci} className="sim-criterion">
              <textarea
                className="textarea"
                aria-label={`Story ${i + 1}, criterion ${ci + 1}`}
                rows={3}
                value={c}
                readOnly={ctx.readOnly}
                maxLength={800}
                onChange={(e) => patch(i, { criteria: s.criteria.map((x, k) => (k === ci ? e.target.value : x)) })}
              />
              {!ctx.readOnly && (
                <button type="button" className="btn btn-xs btn-ghost" onClick={() => patch(i, { criteria: s.criteria.filter((_, k) => k !== ci) })} aria-label={`Remove criterion ${ci + 1}`}>✕</button>
              )}
            </div>
          ))}
          {!ctx.readOnly && s.criteria.length < 8 && (
            <button type="button" className="btn btn-sm" onClick={() => patch(i, { criteria: [...s.criteria, "Given \nWhen \nThen "] })}>+ Criterion</button>
          )}
        </article>
      ))}
      {!ctx.readOnly && stories.length < task.maxStories && (
        <button type="button" className="btn" onClick={() => put([...stories, emptyStory()])}>+ Add a story</button>
      )}
      <p className="sim-hint">
        {task.minStories}–{task.maxStories} stories, each with at least {task.minCriteria} testable criteria.
      </p>
    </div>
  );
}

export function FormTask({ task, answer, set, ctx }: TaskProps<"form">) {
  const entries = answer?.entries ?? [{}];
  const put = (next: Record<string, string>[]) => set({ kind: "form", entries: next });
  const patch = (i: number, field: string, v: string) => put(entries.map((e, j) => (j === i ? { ...e, [field]: v } : e)));
  const rep = task.repeat;
  return (
    <div className="sim-forms">
      {entries.map((e, i) => (
        <article key={i} className={rep ? "sim-card" : "sim-form-single"}>
          {rep && (
            <div className="sim-card-head">
              <strong>
                {rep.noun[0].toUpperCase() + rep.noun.slice(1)} {i + 1}
              </strong>
              {!ctx.readOnly && entries.length > 1 && (
                <button type="button" className="btn btn-xs btn-ghost" onClick={() => put(entries.filter((_, j) => j !== i))}>Remove</button>
              )}
            </div>
          )}
          <div className="sim-form-fields">
            {task.fields.map((f) => (
              <label key={f.id} className={`field ${f.type === "textarea" ? "is-wide" : ""}`}>
                <span className="field-label">{f.label}</span>
                {f.type === "select" ? (
                  <select className="select" value={e[f.id] ?? ""} disabled={ctx.readOnly} onChange={(ev) => patch(i, f.id, ev.target.value)}>
                    <option value="">—</option>
                    {f.options?.map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                ) : f.type === "textarea" ? (
                  <textarea className="textarea" rows={3} value={e[f.id] ?? ""} placeholder={f.placeholder} readOnly={ctx.readOnly} maxLength={3000} onChange={(ev) => patch(i, f.id, ev.target.value)} />
                ) : (
                  <input className="input" value={e[f.id] ?? ""} placeholder={f.placeholder} readOnly={ctx.readOnly} maxLength={400} onChange={(ev) => patch(i, f.id, ev.target.value)} />
                )}
                {f.help && <small className="faint">{f.help}</small>}
              </label>
            ))}
          </div>
        </article>
      ))}
      {rep && !ctx.readOnly && entries.length < rep.max && (
        <button type="button" className="btn" onClick={() => put([...entries, {}])}>+ Add {rep.noun}</button>
      )}
      {rep && <p className="sim-hint">At least {rep.min}, up to {rep.max}.</p>}
    </div>
  );
}


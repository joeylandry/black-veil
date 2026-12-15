"use client";

import { useState } from "react";
import type { FinaleQuestion, FinaleSettings } from "@/server/finale";

type Q = FinaleQuestion;

const STATUS_HELP: Record<string, string> = {
  not_configured: "Hidden from participants.",
  draft: "Hidden from participants while you write it.",
  open: "Participants see the introduction and questions in their navigation and can submit once.",
  closed: "Participants can read their answers; no new submissions.",
  revealed: "Participants see the reveal and their marks. Finale points are added to the leaderboards.",
};

/**
 * Game Master editor for the Final Investigation. Story text, questions and accepted answers are written here
 * by the Game Masters from established canon; nothing is pre-filled.
 */
export function FinaleEditor({ status, notes, settings, locked, action }: { status: string; notes: string; settings: FinaleSettings; locked: string[]; action: (fd: FormData) => Promise<void> }) {
  const [s, setS] = useState<FinaleSettings>(settings);
  const [st, setSt] = useState(status);
  const put = (p: Partial<FinaleSettings>) => setS((x) => ({ ...x, ...p }));
  const putQ = (i: number, p: Partial<Q>) => put({ questions: s.questions.map((q, j) => (j === i ? { ...q, ...p } : q)) });
  const nextId = () => {
    let n = s.questions.length + 1;
    while (s.questions.some((q) => q.id === `q${n}`)) n++;
    return `q${n}`;
  };
  return (
    <form action={action} className="stack">
      <input type="hidden" name="settings" value={JSON.stringify(s)} />
      <div className="form-grid">
        <div className="field span-2">
          <label className="field-label" htmlFor="finale-status">Status</label>
          <select id="finale-status" className="input select" name="status" value={st} aria-describedby="finale-status-help" onChange={(e) => setSt(e.target.value)}>
            <option value="not_configured">Not configured</option>
            <option value="draft">Draft (hidden)</option>
            <option value="open">Open to participants</option>
            <option value="closed">Closed</option>
            <option value="revealed">Revealed</option>
          </select>
          <small className="faint" id="finale-status-help">{STATUS_HELP[st]}</small>
        </div>
        <label className="field span-2">
          <span className="field-label">Title shown to participants</span>
          <input className="input" value={s.title} maxLength={120} onChange={(e) => put({ title: e.target.value })} />
        </label>
        <label className="field span-4">
          <span className="field-label">Introduction (participants see this when open; Markdown-lite)</span>
          <textarea className="input textarea" style={{ minHeight: 160 }} value={s.intro} maxLength={20000} onChange={(e) => put({ intro: e.target.value })} />
        </label>
      </div>

      <h3 className="sim-subhead">Questions</h3>
      {s.questions.length === 0 && <p className="faint">No questions yet.</p>}
      {s.questions.map((q, i) => (
        <fieldset key={i} className="sim-card" style={{ margin: 0 }}>
          <legend className="sr-only">Question {i + 1}</legend>
          <div className="sim-card-head">
            <strong>Question {i + 1}</strong>
            {!locked.includes(q.id) && (
              <button type="button" className="btn btn-xs btn-ghost" onClick={() => put({ questions: s.questions.filter((_, j) => j !== i) })}>Remove</button>
            )}
          </div>
          <div className="form-grid">
            <label className="field">
              <span className="field-label">Id</span>
              <input className="input mono" value={q.id} readOnly={locked.includes(q.id)} pattern="[a-z0-9\-]{1,40}" onChange={(e) => putQ(i, { id: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })} />
            </label>
            <label className="field">
              <span className="field-label">Answer type</span>
              <select className="input select" value={q.kind} onChange={(e) => putQ(i, { kind: e.target.value as Q["kind"] })}>
                <option value="text">Written answer</option>
                <option value="choice">Choose one option</option>
              </select>
            </label>
            <label className="field">
              <span className="field-label">Points</span>
              <input className="input" type="number" min={0} max={1000} value={q.points} onChange={(e) => putQ(i, { points: Number(e.target.value) || 0 })} />
            </label>
            <label className="field span-4">
              <span className="field-label">Question</span>
              <textarea className="input textarea" style={{ minHeight: 70 }} value={q.prompt} maxLength={2000} onChange={(e) => putQ(i, { prompt: e.target.value })} />
            </label>
            {q.kind === "choice" && (
              <label className="field span-2">
                <span className="field-label">Options (one per line)</span>
                <textarea className="input textarea" style={{ minHeight: 90 }} value={q.options.join("\n")} onChange={(e) => putQ(i, { options: e.target.value.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 12) })} />
              </label>
            )}
            <label className={`field ${q.kind === "choice" ? "span-2" : "span-4"}`}>
              <span className="field-label">Accepted answers — Game Masters only (one per line; leave empty to mark by hand)</span>
              <textarea className="input textarea" style={{ minHeight: 90 }} value={q.accepted.join("\n")} onChange={(e) => putQ(i, { accepted: e.target.value.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 20) })} />
            </label>
          </div>
        </fieldset>
      ))}
      <div>
        <button type="button" className="btn btn-sm" disabled={s.questions.length >= 30} onClick={() => put({ questions: [...s.questions, { id: nextId(), prompt: "", kind: "text", options: [], points: 10, accepted: [] }] })}>
          + Add question
        </button>
      </div>

      <label className="field">
        <span className="field-label">Reveal — Game Masters only until the status is Revealed (Markdown-lite)</span>
        <textarea className="input textarea" style={{ minHeight: 200 }} value={s.reveal} maxLength={40000} onChange={(e) => put({ reveal: e.target.value })} />
      </label>
      <label className="field">
        <span className="field-label">Planning notes (Game Masters only)</span>
        <textarea className="input textarea" name="notes" style={{ minHeight: 100 }} defaultValue={notes} />
      </label>
      <div><button className="btn btn-primary" type="submit">Save finale</button></div>
    </form>
  );
}

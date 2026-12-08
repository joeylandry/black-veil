"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { IconDoc, IconFlag, IconPencil, IconPlus, IconTrash, IconX } from "@/components/icons";
import { TIMES_OF_DAY, whenLabel, type DatePrecision, type TimeOfDay, type When } from "@/lib/timeline-when";
import * as act from "./actions";
import type { ActionResult } from "./actions";
import { ConfirmDialog, EVIDENCE_MIME } from "./workspace";

type Doc = { id: string; code: string; title: string };
type Event = When & { id: string; title: string; details: string; evidence: Doc[] };
/** Form state. `day` is YYYY-MM-DD; `timeMode` is no time, an exact time, or a rough time of day. */
type Draft = {
  datePrecision: DatePrecision;
  day: string;
  month: string;
  year: string;
  timeMode: "none" | "exact" | TimeOfDay;
  time: string;
  title: string;
  details: string;
  evidence: Doc[];
};

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function draftFrom(e: Event | null, defaultDate: string): Draft {
  const date = e?.date ?? defaultDate;
  const [y = "", m = "01"] = date ? date.split("-") : [];
  return {
    datePrecision: e ? e.datePrecision : defaultDate ? "day" : "none",
    day: date,
    month: m,
    year: y,
    timeMode: e?.time ? "exact" : e?.timeOfDay ?? "none",
    time: e?.time ?? "",
    title: e?.title ?? "",
    details: e?.details ?? "",
    evidence: e?.evidence ?? [],
  };
}

function whenFrom(d: Draft): When {
  const year = /^\d{4}$/.test(d.year) ? d.year : null;
  if (d.datePrecision === "day") {
    return {
      datePrecision: "day",
      date: d.day || null,
      time: d.timeMode === "exact" && d.time ? d.time : null,
      timeOfDay: d.timeMode !== "none" && d.timeMode !== "exact" ? d.timeMode : null,
    };
  }
  if (d.datePrecision === "month") return { datePrecision: "month", date: year ? `${year}-${d.month}-01` : null, timeOfDay: null, time: null };
  if (d.datePrecision === "year") return { datePrecision: "year", date: year ? `${year}-01-01` : null, timeOfDay: null, time: null };
  return { datePrecision: "none", date: null, timeOfDay: null, time: null };
}

/**
 * My Timeline: the participant's own private sequence of events. Each event has an optional time, a title,
 * details, and any released documents attached (pick them in the form, or drop one from Add Evidence onto an
 * event). Events are placed by when they happened: an exact day (with an exact or rough time, or none), a month,
 * or a year. Undated events go last. `events` arrives already in that order from the server.
 */
export function Timeline({ events, evidence, defaultDate }: { events: Event[]; evidence: Doc[]; defaultDate: string }) {
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [draft, setDraft] = useState<Draft>(() => draftFrom(null, defaultDate));
  const [error, setError] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Event | null>(null);

  const call = <T,>(fn: () => Promise<ActionResult<T>>, ok?: () => void) =>
    start(async () => {
      const res = await fn();
      if (!res.ok) return setError(res.error);
      setError(null);
      ok?.();
    });

  const openNew = () => {
    // New events start on the day of the latest dated event, so a run of events on one night is quick to enter.
    const lastDay = [...events].reverse().find((e) => e.datePrecision === "day")?.date;
    setDraft(draftFrom(null, lastDay ?? defaultDate));
    setEditing("new");
    setError(null);
  };
  const openEdit = (e: Event) => {
    setDraft(draftFrom(e, defaultDate));
    setEditing(e.id);
    setError(null);
  };
  const save = () => {
    const input = { ...whenFrom(draft), title: draft.title, details: draft.details, evidenceIds: draft.evidence.map((d) => d.id) };
    if (editing === "new") call(() => act.createTimelineEventAction(input), () => setEditing(null));
    else if (editing) {
      const id = editing;
      call(() => act.updateTimelineEventAction(id, input), () => setEditing(null));
    }
  };
  const dropOn = (e: React.DragEvent, eventId: string) => {
    setOverId(null);
    const raw = e.dataTransfer.getData(EVIDENCE_MIME);
    if (!raw) return;
    e.preventDefault();
    const { evidenceId } = JSON.parse(raw) as { evidenceId: string };
    call(() => act.attachTimelineEvidenceAction(eventId, evidenceId));
  };

  const form = (
    <form
      className="tl-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (draft.title.trim()) save();
      }}
    >
      <label className="field">
        <span className="field-label">What happened</span>
        <input className="input" placeholder="Event title" maxLength={160} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} autoFocus />
      </label>
      <fieldset className="tl-when">
        <legend className="field-label">When</legend>
        <select className="select" aria-label="How precisely you know the date" value={draft.datePrecision} onChange={(e) => setDraft({ ...draft, datePrecision: e.target.value as DatePrecision })}>
          <option value="day">On a day</option>
          <option value="month">Sometime in a month</option>
          <option value="year">Sometime in a year</option>
          <option value="none">Unknown</option>
        </select>
        {draft.datePrecision === "day" && (
          <>
            <input className="input" type="date" aria-label="Date" value={draft.day} onChange={(e) => setDraft({ ...draft, day: e.target.value })} required />
            <select className="select" aria-label="Time" value={draft.timeMode} onChange={(e) => setDraft({ ...draft, timeMode: e.target.value as Draft["timeMode"] })}>
              <option value="none">Any time</option>
              <option value="exact">Exact time…</option>
              {TIMES_OF_DAY.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
            {draft.timeMode === "exact" && (
              <input className="input" type="time" aria-label="Exact time" value={draft.time} onChange={(e) => setDraft({ ...draft, time: e.target.value })} required />
            )}
          </>
        )}
        {draft.datePrecision === "month" && (
          <select className="select" aria-label="Month" value={draft.month} onChange={(e) => setDraft({ ...draft, month: e.target.value })}>
            {MONTHS.map((name, i) => <option key={name} value={String(i + 1).padStart(2, "0")}>{name}</option>)}
          </select>
        )}
        {(draft.datePrecision === "month" || draft.datePrecision === "year") && (
          <input className="input tl-year" inputMode="numeric" pattern="\d{4}" maxLength={4} aria-label="Year" placeholder="Year" value={draft.year} onChange={(e) => setDraft({ ...draft, year: e.target.value.replace(/\D/g, "") })} required />
        )}
      </fieldset>
      <label className="field">
        <span className="field-label">Details <span className="faint">(optional)</span></span>
        <textarea className="input textarea" rows={3} maxLength={5000} placeholder="Who, where, and what makes you think so" value={draft.details} onChange={(e) => setDraft({ ...draft, details: e.target.value })} />
      </label>
      <div className="field">
        <span className="field-label">Evidence <span className="faint">(optional)</span></span>
        <div className="tl-chips">
          {draft.evidence.map((d) => (
            <span key={d.id} className="tl-chip">
              <IconDoc size={14} /> {d.code} · {d.title}
              <button type="button" aria-label={`Detach ${d.title}`} onClick={() => setDraft({ ...draft, evidence: draft.evidence.filter((x) => x.id !== d.id) })}><IconX size={12} /></button>
            </span>
          ))}
          <select
            className="select tl-attach"
            aria-label="Attach a document"
            value=""
            onChange={(e) => {
              const doc = evidence.find((d) => d.id === e.target.value);
              if (doc) setDraft({ ...draft, evidence: [...draft.evidence, doc] });
            }}
          >
            <option value="">{evidence.length ? "Attach a document…" : "No evidence released yet"}</option>
            {evidence.filter((d) => !draft.evidence.some((x) => x.id === d.id)).map((d) => (
              <option key={d.id} value={d.id}>{d.code} · {d.title}</option>
            ))}
          </select>
        </div>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(null)}>Cancel</button>
        <button type="submit" className="btn btn-primary btn-sm" disabled={pending || !draft.title.trim()}>{pending ? "Saving…" : editing === "new" ? "Add event" : "Save event"}</button>
      </div>
    </form>
  );

  return (
    <section className={`panel timeline-panel${pending ? " is-busy" : ""}`} aria-labelledby="timeline-title">
      <div className="timeline-head">
        <div>
          <h2 id="timeline-title" className="ws-col-title"><IconFlag size={22} /> My Timeline</h2>
          <p className="muted timeline-lede">Piece together what happened. Events are placed by date and time; attach evidence to any event, or drag a document from Add Evidence onto one. Private to you.</p>
        </div>
        {editing !== "new" && (
          <button type="button" className="btn btn-primary btn-sm" onClick={openNew}><IconPlus size={16} /> Add Event</button>
        )}
      </div>
      {error && !editing && <p className="form-error" role="alert">{error}</p>}

      {events.length === 0 && editing !== "new" ? (
        <div className="empty timeline-empty">
          <IconFlag size={30} />
          <h3>Start your timeline</h3>
          <p>Add the first event you can place. Events line up by date and time automatically.</p>
        </div>
      ) : (
        <ol className="tl">
          {events.map((ev) =>
            editing === ev.id ? (
              <li key={ev.id} className="tl-event is-editing"><span className="tl-dot" aria-hidden />{form}</li>
            ) : (
              <li
                key={ev.id}
                className={`tl-event${overId === ev.id ? " is-over" : ""}`}
                onDragOver={(e) => {
                  if (e.dataTransfer.types.includes(EVIDENCE_MIME)) {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "copy";
                    setOverId(ev.id);
                  }
                }}
                onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOverId(null)}
                onDrop={(e) => dropOn(e, ev.id)}
              >
                <span className="tl-dot" aria-hidden />
                <div className="tl-card">
                  <div className="tl-card-head">
                    <div>
                      <p className={`tl-when-label${ev.datePrecision === "none" ? " is-undated" : ""}`}>{whenLabel(ev) || "Undated"}</p>
                      <h3 className="tl-title">{ev.title}</h3>
                    </div>
                    <div className="tl-actions">
                      <button type="button" className="icon-btn icon-btn-sm" aria-label={`Edit ${ev.title}`} onClick={() => openEdit(ev)}><IconPencil size={15} /></button>
                      <button type="button" className="icon-btn icon-btn-sm" aria-label={`Delete ${ev.title}`} onClick={() => setConfirmDelete(ev)}><IconTrash size={15} /></button>
                    </div>
                  </div>
                  {ev.details && <p className="tl-details">{ev.details}</p>}
                  {ev.evidence.length > 0 && (
                    <div className="tl-chips">
                      {ev.evidence.map((d) => (
                        <Link key={d.id} className="tl-chip is-link" href={`/evidence/${d.code}`}><IconDoc size={14} /> {d.code} · {d.title}</Link>
                      ))}
                    </div>
                  )}
                  {overId === ev.id && <p className="tl-drop-hint">Drop to attach to this event</p>}
                </div>
              </li>
            ),
          )}
          {editing === "new" && <li className="tl-event is-editing"><span className="tl-dot" aria-hidden />{form}</li>}
        </ol>
      )}

      <ConfirmDialog
        open={confirmDelete !== null}
        title={`Delete “${confirmDelete?.title ?? ""}”?`}
        body="This removes the event from your timeline. Archive documents are not affected."
        confirmLabel="Delete event"
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          const ev = confirmDelete;
          setConfirmDelete(null);
          if (ev) call(() => act.deleteTimelineEventAction(ev.id));
        }}
      />
    </section>
  );
}

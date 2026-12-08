"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { IconChevronDown, IconDoc, IconFlag, IconPencil, IconPlus, IconTrash, IconX } from "@/components/icons";
import * as act from "./actions";
import type { ActionResult } from "./actions";
import { ConfirmDialog, EVIDENCE_MIME } from "./workspace";

type Doc = { id: string; code: string; title: string };
type Event = { id: string; whenLabel: string; title: string; details: string; evidence: Doc[] };
type Draft = { whenLabel: string; title: string; details: string; evidence: Doc[] };

const EMPTY: Draft = { whenLabel: "", title: "", details: "", evidence: [] };

/**
 * My Timeline: the participant's own private sequence of events. Each event has an optional time, a title,
 * details, and any released documents attached (pick them in the form, or drop one from Add Evidence onto an
 * event). Events stay in the order the participant puts them.
 */
export function Timeline({ events, evidence }: { events: Event[]; evidence: Doc[] }) {
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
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
    setDraft(EMPTY);
    setEditing("new");
    setError(null);
  };
  const openEdit = (e: Event) => {
    setDraft({ whenLabel: e.whenLabel, title: e.title, details: e.details, evidence: e.evidence });
    setEditing(e.id);
    setError(null);
  };
  const save = () => {
    const input = { whenLabel: draft.whenLabel, title: draft.title, details: draft.details, evidenceIds: draft.evidence.map((d) => d.id) };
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
      <div className="tl-form-row">
        <label className="field tl-when-field">
          <span className="field-label">When</span>
          <input className="input" placeholder="e.g. 9:40 PM" maxLength={80} value={draft.whenLabel} onChange={(e) => setDraft({ ...draft, whenLabel: e.target.value })} />
        </label>
        <label className="field" style={{ flex: 1 }}>
          <span className="field-label">What happened</span>
          <input className="input" placeholder="Event title" maxLength={160} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} autoFocus />
        </label>
      </div>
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
          <p className="muted timeline-lede">Piece together what happened, in your own order. Attach evidence to any event, or drag a document from Add Evidence onto one. Private to you.</p>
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
          <p>Add the first event you can place. You can reorder events at any time.</p>
        </div>
      ) : (
        <ol className="tl">
          {events.map((ev, i) =>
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
                      {ev.whenLabel && <p className="tl-when">{ev.whenLabel}</p>}
                      <h3 className="tl-title">{ev.title}</h3>
                    </div>
                    <div className="tl-actions">
                      <button type="button" className="icon-btn icon-btn-sm" aria-label={`Move ${ev.title} earlier`} disabled={i === 0 || pending} onClick={() => call(() => act.moveTimelineEventAction(ev.id, "up"))}>
                        <IconChevronDown size={16} style={{ transform: "rotate(180deg)" }} />
                      </button>
                      <button type="button" className="icon-btn icon-btn-sm" aria-label={`Move ${ev.title} later`} disabled={i === events.length - 1 || pending} onClick={() => call(() => act.moveTimelineEventAction(ev.id, "down"))}>
                        <IconChevronDown size={16} />
                      </button>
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

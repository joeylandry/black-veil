"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { IconFolder, IconNote, IconX } from "@/components/icons";

type LinkedNote = { id: string; title: string; excerpt: string; folderId: string; folderName: string };

/** The participant's notes linked to this document, from any folder, shown wherever the document is viewed. */
export function LinkedNotes({ notes }: { notes: LinkedNote[] }) {
  const panelId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => wrapRef.current && !wrapRef.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (notes.length === 0) return null;
  const label = `${notes.length} linked ${notes.length === 1 ? "note" : "notes"}`;

  return (
    <div className="atcf-anchor" ref={wrapRef}>
      <button ref={buttonRef} type="button" className="btn linked-notes-btn" aria-expanded={open} aria-controls={panelId} aria-label={label} title={label} onClick={() => setOpen((v) => !v)}>
        <IconNote size={18} /> {notes.length}
      </button>
      {open && (
        <div id={panelId} className="atcf-pop" role="dialog" aria-label="Linked notes">
          <div className="atcf-head">
            <div>
              <p className="atcf-title">Your notes</p>
              <p className="atcf-doc">Linked to this document</p>
            </div>
            <button type="button" className="icon-btn atcf-x" aria-label="Close" onClick={() => setOpen(false)}><IconX size={16} /></button>
          </div>
          <ul className="atcf-browse">
            {notes.map((n) => (
              <li key={n.id} className="atcf-row">
                <Link className="atcf-open linked-note" href={`/investigation?folder=${n.folderId}&tab=notes&note=${n.id}`} onClick={() => setOpen(false)}>
                  <IconNote size={17} />
                  <span className="linked-note-text">
                    <strong>{n.title}</strong>
                    {n.excerpt && <span>{n.excerpt}</span>}
                    <small><IconFolder size={12} /> {n.folderName}</small>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

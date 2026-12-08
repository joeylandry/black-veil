"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { IconCheck, IconChevronLeft, IconChevronRight, IconDoc, IconFolder, IconPlus, IconX } from "@/components/icons";
import { addToCaseFileAction } from "@/app/(app)/investigation/actions";

type Item = { evidenceId: string; code: string; title: string };
type Folder = { id: string; name: string; parentId: string | null; items: Item[] };

/**
 * Add to Case File: a small folder browser that opens under its button. Participants can move through their
 * folders, open any document already filed there, and save this document to whichever folder they like.
 */
export function AddToCaseFile({ evidenceId, code, title, folders: serverFolders }: { evidenceId: string; code: string; title: string; folders: Folder[] }) {
  const router = useRouter();
  const panelId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [error, setError] = useState<string | null>(null);
  // The folder "Open" goes to: the one being browsed, else the one most recently saved to.
  const [lastSaved, setLastSaved] = useState<string | null>(null);
  const [pending, start] = useTransition();
  // Shown straight away; the server copy catches up when the page refreshes.
  const [addedTo, setAddedTo] = useState<string[]>([]);
  const [created, setCreated] = useState<Folder[]>([]);

  const folders = [...serverFolders, ...created.filter((c) => !serverFolders.some((f) => f.id === c.id))];
  const byId = new Map(folders.map((f) => [f.id, f]));
  const current = at ? byId.get(at) ?? null : null;
  const holds = (f: Folder) => f.items.some((i) => i.evidenceId === evidenceId) || addedTo.includes(f.id);
  const inCaseFile = folders.some(holds);
  const children = folders.filter((f) => f.parentId === (current?.id ?? null));
  const items = current
    ? [...current.items, ...(addedTo.includes(current.id) && !current.items.some((i) => i.evidenceId === evidenceId) ? [{ evidenceId, code, title }] : [])]
    : [];
  const trail: Folder[] = [];
  for (let f = current; f; f = f.parentId ? byId.get(f.parentId) ?? null : null) trail.unshift(f);
  const openTarget = current ?? (lastSaved ? byId.get(lastSaved) ?? null : null);

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  };
  const go = (folderId: string | null) => {
    setAt(folderId);
    setCreating(false);
    setError(null);
  };

  useEffect(() => {
    if (!open) return;
    panelRef.current?.focus();
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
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

  const save = (target: { folderId: string } | { newFolderName: string; parentId: string | null }) => {
    if (pending) return;
    setError(null);
    start(async () => {
      const res = await addToCaseFileAction(evidenceId, target);
      if (!res.ok || !res.data) return setError(res.ok ? "Something went wrong. Please try again." : res.error);
      const { folderId } = res.data;
      if ("newFolderName" in target) {
        setCreated((c) => [...c, { id: folderId, name: target.newFolderName.trim(), parentId: target.parentId, items: [] }]);
        setCreating(false);
        setNewName("");
        setAt(folderId);
      }
      setAddedTo((a) => (a.includes(folderId) ? a : [...a, folderId]));
      setLastSaved(folderId);
      router.refresh();
    });
  };

  return (
    <div className="atcf-anchor" ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className="btn btn-primary"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => (open ? close() : (go(at), setOpen(true)))}
      >
        {inCaseFile ? <><IconCheck size={18} /> In Case File</> : <><IconFolder size={18} /> Add to Case File</>}
      </button>
      {open && (
        <div ref={panelRef} id={panelId} className="atcf-pop" role="dialog" aria-label="Add to Case File" tabIndex={-1}>
          <div className="atcf-head">
            {current ? (
              <div className="atcf-here-head">
                <button type="button" className="atcf-back" aria-label={`Back to ${trail.length > 1 ? trail[trail.length - 2].name : "all folders"}`} onClick={() => go(current.parentId)}>
                  <IconChevronLeft size={16} />
                </button>
                <p className="atcf-title">{current.name}</p>
                {holds(current) ? (
                  <span className="atcf-chip is-saved"><IconCheck size={13} /> Saved</span>
                ) : (
                  <button type="button" className="atcf-chip" disabled={pending} onClick={() => save({ folderId: current.id })} aria-label={`Save to ${current.name}`}>
                    <IconPlus size={13} /> Save
                  </button>
                )}
              </div>
            ) : (
              <p className="atcf-title">Add to Case File</p>
            )}
            <button type="button" className="icon-btn atcf-x" aria-label="Close" onClick={() => close()}><IconX size={16} /></button>
          </div>

          {error && <p className="form-error" role="alert">{error}</p>}

          <ul className="atcf-browse">
            {children.map((f) => (
              <li key={f.id} className="atcf-row">
                <button type="button" className="atcf-open" onClick={() => go(f.id)} aria-label={`Open ${f.name}`}>
                  <IconFolder size={17} />
                  <span className="atcf-name">{f.name}</span>
                  <IconChevronRight size={15} />
                </button>
                {holds(f) ? (
                  <span className="atcf-chip is-saved"><IconCheck size={13} /> Saved</span>
                ) : (
                  <button type="button" className="atcf-chip" disabled={pending} onClick={() => save({ folderId: f.id })} aria-label={`Save to ${f.name}`}>
                    <IconPlus size={13} /> Save
                  </button>
                )}
              </li>
            ))}
            {items.map((i) => (
              <li key={i.evidenceId} className={`atcf-row atcf-item${i.evidenceId === evidenceId ? " is-current" : ""}`}>
                {i.evidenceId === evidenceId ? (
                  <span className="atcf-open">
                    <IconDoc size={17} />
                    <span className="atcf-name">{i.title}</span>
                    <span className="atcf-code">Viewing</span>
                  </span>
                ) : (
                  <Link className="atcf-open" href={`/evidence/${i.code}`} onClick={() => close(false)}>
                    <IconDoc size={17} />
                    <span className="atcf-name">{i.title}</span>
                    <span className="atcf-code">{i.code}</span>
                  </Link>
                )}
              </li>
            ))}
            {children.length === 0 && items.length === 0 && (
              <li className="atcf-empty">{current ? "This folder is empty." : "No folders yet."}</li>
            )}
          </ul>

          {creating ? (
            <form
              className="atcf-create"
              onSubmit={(e) => {
                e.preventDefault();
                if (newName.trim()) save({ newFolderName: newName, parentId: current?.id ?? null });
              }}
            >
              <input className="input" aria-label="New folder name" placeholder="Folder name" value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={80} autoFocus />
              <button type="submit" className="btn btn-primary btn-sm" disabled={pending || !newName.trim()}>{pending ? "Saving…" : "Create & save"}</button>
              <button type="button" className="icon-btn icon-btn-sm" aria-label="Cancel new folder" onClick={() => setCreating(false)}><IconX size={15} /></button>
            </form>
          ) : (
            <button type="button" className="atcf-newbtn" onClick={() => setCreating(true)}>
              <IconPlus size={16} /> New folder
            </button>
          )}

          <div className="atcf-foot">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => close()}>Done</button>
            {openTarget && (
              <Link className="btn btn-sm" href={`/investigation?folder=${openTarget.id}`} onClick={() => close(false)}>
                <IconFolder size={16} /> Open “{openTarget.name}”
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

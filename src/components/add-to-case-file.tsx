"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { IconCheck, IconFolder, IconPlus, IconX } from "@/components/icons";
import { addToCaseFileAction } from "@/app/(app)/investigation/actions";

type Folder = { id: string; name: string; depth: number; itemCount: number; hasDoc: boolean };
type Saved = { folderId: string; name: string; already: boolean };

/** Saves a reference to this document in one of the participant's private case folders. */
export function AddToCaseFile({ evidenceId, title, folders }: { evidenceId: string; title: string; folders: Folder[] }) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const firstFree = () => folders.find((f) => !f.hasDoc)?.id ?? "new";
  const [choice, setChoice] = useState<string>(firstFree);
  const [newName, setNewName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [pending, start] = useTransition();
  const savedCount = folders.filter((f) => f.hasDoc).length;

  const open = () => {
    setSaved(null);
    setError(null);
    setNewName("");
    setChoice(firstFree());
    dialogRef.current?.showModal();
  };
  const close = () => dialogRef.current?.close();

  const canSave = choice === "new" ? newName.trim().length > 0 : !folders.find((f) => f.id === choice)?.hasDoc;

  const submit = () => {
    if (!canSave || pending) return;
    setError(null);
    start(async () => {
      const res = await addToCaseFileAction(evidenceId, choice === "new" ? { newFolderName: newName } : { folderId: choice });
      if (!res.ok || !res.data) return setError(res.ok ? "Something went wrong. Please try again." : res.error);
      const name = choice === "new" ? newName.trim() : folders.find((f) => f.id === choice)?.name ?? "folder";
      setSaved({ folderId: res.data.folderId, name, already: res.data.result === "exists" });
      router.refresh();
    });
  };

  return (
    <>
      <button type="button" className="btn btn-primary" onClick={open}>
        {savedCount > 0 ? <><IconCheck size={18} /> In Case File</> : <><IconFolder size={18} /> Add to Case File</>}
      </button>
      <dialog ref={dialogRef} className="dialog atcf" aria-labelledby="atcf-title">
        <button type="button" className="icon-btn atcf-x" aria-label="Close" onClick={close}><IconX size={18} /></button>
        {saved ? (
          <div className="dialog-body atcf-done" role="status">
            <span className="atcf-done-mark" aria-hidden><IconCheck size={26} /></span>
            <h2 id="atcf-title" className="dialog-title">{saved.already ? "Already in your case file" : "Added to your case file"}</h2>
            <p className="muted">
              <strong>{title}</strong> {saved.already ? "is already in" : "is now in"} <strong>“{saved.name}”</strong>.
            </p>
            <div className="dialog-actions">
              <button type="button" className="btn btn-ghost" onClick={close}>Done</button>
              <Link className="btn btn-primary" href={`/investigation?folder=${saved.folderId}`}>
                <IconFolder size={18} /> Open folder
              </Link>
            </div>
          </div>
        ) : (
          <form method="dialog" onSubmit={(e) => { e.preventDefault(); submit(); }}>
            <div>
              <h2 id="atcf-title" className="dialog-title">Add to Case File</h2>
              <p className="muted dialog-sub">Save <strong>{title}</strong> to one of your private folders.</p>
            </div>
            <fieldset className="atcf-list">
              <legend className="sr-only">Choose a folder</legend>
              {folders.map((f) => (
                <label key={f.id} className={`atcf-option${f.hasDoc ? " is-done" : ""}`} style={{ paddingLeft: `${0.85 + f.depth * 1.1}rem` }}>
                  <input className="sr-only" type="radio" name="folder" value={f.id} checked={choice === f.id} disabled={f.hasDoc} onChange={() => setChoice(f.id)} />
                  <span className="atcf-radio" aria-hidden />
                  <IconFolder size={18} />
                  <span className="atcf-name">{f.name}</span>
                  {f.hasDoc ? (
                    <span className="atcf-tag"><IconCheck size={14} /> Added</span>
                  ) : (
                    <span className="atcf-count">{f.itemCount} {f.itemCount === 1 ? "item" : "items"}</span>
                  )}
                </label>
              ))}
              <div className={`atcf-new${choice === "new" ? " is-open" : ""}`}>
                <label className="atcf-option">
                  <input className="sr-only" type="radio" name="folder" value="new" checked={choice === "new"} onChange={() => setChoice("new")} />
                  <span className="atcf-radio" aria-hidden />
                  <IconPlus size={18} />
                  <span className="atcf-name">New folder</span>
                </label>
                {choice === "new" && (
                  <input
                    className="input"
                    aria-label="New folder name"
                    placeholder="Name your folder, e.g. Timeline"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    maxLength={80}
                    autoFocus
                  />
                )}
              </div>
            </fieldset>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="dialog-actions">
              <button type="button" className="btn btn-ghost" onClick={close}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={pending || !canSave}>
                {pending ? "Saving…" : choice === "new" ? "Create & save" : "Save to folder"}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}

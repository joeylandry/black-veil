"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { IconCheck, IconFolder, IconPlus } from "@/components/icons";
import { addToCaseFileAction } from "@/app/(app)/investigation/actions";

type Folder = { id: string; name: string };

/** Saves a reference to this document in one of the participant's private case folders. */
export function AddToCaseFile({ evidenceId, title, folders }: { evidenceId: string; title: string; folders: Folder[] }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [choice, setChoice] = useState<string>(folders[0]?.id ?? "new");
  const [newName, setNewName] = useState("");
  const [result, setResult] = useState<{ ok: boolean; text: string; folderId?: string } | null>(null);
  const [pending, start] = useTransition();

  const open = () => {
    setResult(null);
    setChoice(folders[0]?.id ?? "new");
    dialogRef.current?.showModal();
  };

  const submit = () =>
    start(async () => {
      const res = await addToCaseFileAction(evidenceId, choice === "new" ? { newFolderName: newName } : { folderId: choice });
      if (!res.ok) return setResult({ ok: false, text: res.error });
      const name = choice === "new" ? newName.trim() : folders.find((f) => f.id === choice)?.name;
      setResult({
        ok: true,
        folderId: res.data?.folderId,
        text: res.data?.result === "exists" ? `Already in “${name}”.` : `Saved to “${name}”.`,
      });
    });

  return (
    <>
      <button type="button" className="btn btn-primary" onClick={open}>
        <IconFolder size={18} /> Add to Case File
      </button>
      <dialog ref={dialogRef} className="dialog" aria-labelledby="atcf-title" onClose={() => setResult(null)}>
        <form method="dialog" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <h2 id="atcf-title" className="dialog-title">Add to Case File</h2>
          <p className="muted dialog-sub">Save a reference to <strong>{title}</strong> in one of your private folders.</p>
          <fieldset className="folder-choices">
            <legend className="sr-only">Folder</legend>
            {folders.map((f) => (
              <label key={f.id} className="choice">
                <input type="radio" name="folder" value={f.id} checked={choice === f.id} onChange={() => setChoice(f.id)} />
                <IconFolder size={18} /> {f.name}
              </label>
            ))}
            <label className="choice">
              <input type="radio" name="folder" value="new" checked={choice === "new"} onChange={() => setChoice("new")} />
              <IconPlus size={18} /> New folder
            </label>
            {choice === "new" && (
              <input className="input" aria-label="New folder name" placeholder="Folder name" value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={80} autoFocus />
            )}
          </fieldset>
          {result && (
            <p className={result.ok ? "notice" : "form-error"} role="status">
              {result.ok && <IconCheck size={16} />} {result.text}{" "}
              {result.ok && result.folderId && <Link className="link-gold" href={`/investigation?folder=${result.folderId}`}>Open folder</Link>}
            </p>
          )}
          <div className="dialog-actions">
            <button type="button" className="btn btn-ghost" onClick={() => dialogRef.current?.close()}>Close</button>
            <button type="submit" className="btn btn-primary" disabled={pending || (choice === "new" && !newName.trim())}>
              {pending ? "Saving…" : "Save to folder"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

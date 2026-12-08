"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import {
  IconCopy,
  IconDoc,
  IconDots,
  IconFolder,
  IconGrid,
  IconGrip,
  IconInfo,
  IconLayers,
  IconList,
  IconNote,
  IconPencil,
  IconPlus,
  IconPlusCircle,
  IconSearch,
  IconTrash,
  IconX,
} from "@/components/icons";
import * as act from "./actions";
import type { ActionResult } from "./actions";

type Folder = { id: string; name: string; parentId: string | null; itemCount: number; noteCount: number };
type Item = { id: string; evidenceId: string; code: string; title: string; docType: string; batchNumber: number; cloneId: string | null };
type Note = { id: string; title: string; body: string; updatedAt: string; linkedItemIds: string[] };
type Evidence = { id: string; code: string; title: string; docType: string; batchNumber: number };
type Clone = { id: string; evidenceId: string; code: string; title: string };

export const EVIDENCE_MIME = "application/x-bv-evidence";
const ITEM_MIME = "application/x-bv-item";

/**
 * Uses a small card as the drag preview. Without it some browsers (Safari in particular) snapshot the
 * surrounding scroll list instead of the one item being dragged.
 */
function setDragGhost(e: React.DragEvent, title: string, code: string) {
  const ghost = document.createElement("div");
  ghost.className = "drag-ghost";
  const strong = document.createElement("strong");
  strong.textContent = title;
  const span = document.createElement("span");
  span.textContent = code;
  ghost.append(strong, span);
  document.body.appendChild(ghost);
  e.dataTransfer.setDragImage(ghost, 18, 18);
  setTimeout(() => ghost.remove(), 0);
}

/* ───────────────────────────── Small shared pieces ───────────────────────────── */

function useToast() {
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3800);
    return () => clearTimeout(t);
  }, [toast]);
  return { toast, show: (text: string, error = false) => setToast({ text, error }) };
}

function Menu({ label, items, icon = <IconDots size={18} />, className = "icon-btn icon-btn-sm" }: { label: string; items: { label: string; onSelect: () => void; danger?: boolean; hint?: string }[]; icon?: ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div className="menu-anchor" ref={ref}>
      <button type="button" className={className} aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen((v) => !v); }}>
        {icon}
      </button>
      {open && (
        <div className="menu" role="menu">
          {items.map((it) => (
            <button key={it.label} type="button" role="menuitem" className={`menu-item ${it.danger ? "is-danger" : ""}`} onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(false); it.onSelect(); }}>
              <span>
                {it.label}
                {it.hint && <small>{it.hint}</small>}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ConfirmDialog({ open, title, body, confirmLabel, onConfirm, onCancel }: { open: boolean; title: string; body: string; confirmLabel: string; onConfirm: () => void; onCancel: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open && !ref.current?.open) ref.current?.showModal();
    if (!open && ref.current?.open) ref.current.close();
  }, [open]);
  return (
    <dialog ref={ref} className="dialog" onClose={onCancel} aria-labelledby="confirm-title">
      <div className="dialog-body">
        <h2 id="confirm-title" className="dialog-title">{title}</h2>
        <p className="muted" style={{ margin: 0 }}>{body}</p>
        <div className="dialog-actions">
          <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
          <button type="button" className="btn btn-danger" onClick={onConfirm} autoFocus>{confirmLabel}</button>
        </div>
      </div>
    </dialog>
  );
}

/* ───────────────────────────── Workspace ───────────────────────────── */

export function Workspace(props: {
  folders: Folder[];
  selectedId: string | null;
  items: Item[];
  notes: Note[];
  evidence: Evidence[];
  clones: Clone[];
  thumbs: Record<string, ReactNode>;
  smallThumbs: Record<string, ReactNode>;
  initialTab: "evidence" | "notes";
  initialNoteId?: string | null;
}) {
  const { folders, selectedId, items, notes, evidence, clones, thumbs, smallThumbs } = props;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const { toast, show } = useToast();
  const selected = folders.find((f) => f.id === selectedId) ?? null;

  const [tab, setTab] = useState<"evidence" | "notes">(props.initialTab);
  const [view, setView] = useState<"grid" | "list">("grid");
  // The open note belongs to the folder it was opened in; switching folders closes it.
  const [openNote, setOpenNote] = useState<{ folderId: string | null; noteId: string | null }>({ folderId: selectedId, noteId: props.initialNoteId ?? null });
  const activeNoteId = openNote.folderId === selectedId ? openNote.noteId : null;
  const setActiveNoteId = (noteId: string | null) => setOpenNote({ folderId: selectedId, noteId });
  const [confirm, setConfirm] = useState<{ title: string; body: string; label: string; run: () => void } | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const call = <T,>(fn: () => Promise<ActionResult<T>>, ok?: (r: { data?: T }) => void) =>
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) show(res.error, true);
      else ok?.(res);
    });

  const addToFolder = (evidenceId: string, cloneId?: string | null) => {
    if (!selected) return show("Create or select a folder first.", true);
    call(() => act.addEvidenceAction(selected.id, evidenceId, cloneId), (r) =>
      show(r.data === "exists" ? `Already in “${selected.name}”.` : `Added to “${selected.name}”.`),
    );
  };

  const addNote = () => {
    if (!selected) return;
    call(() => act.createNoteAction(selected.id), (r) => {
      setTab("notes");
      setActiveNoteId((r.data as string) ?? null);
    });
  };

  return (
    <div className={`workspace ${pending ? "is-busy" : ""}`}>
      <FolderColumn
        folders={folders}
        selectedId={selectedId}
        onCreate={(name) => call(() => act.createFolderAction(name), (r) => router.push(`/investigation?folder=${r.data}`, { scroll: false }))}
        onRename={(id, name) => call(() => act.renameFolderAction(id, name))}
        onMove={(id, dir) => call(() => act.moveFolderAction(id, dir))}
        onNest={(id, parent) => call(() => act.nestFolderAction(id, parent))}
        onDelete={(f) =>
          setConfirm({
            title: `Delete “${f.name}”?`,
            body: "This deletes the folder, its subfolders, and the notes inside them. Archive documents are not affected.",
            label: "Delete folder",
            run: () => call(() => act.deleteFolderAction(f.id), () => router.push("/investigation", { scroll: false })),
          })
        }
      />

      <section className="panel ws-center" aria-label={selected ? `Folder ${selected.name}` : "Folder"}>
        {!selected ? (
          <div className="empty" style={{ paddingTop: "4rem" }}>
            <IconFolder size={34} />
            <h3>Start your case file</h3>
            <p>Create a folder for anything you want to track — a person, a room, a question, a theory. Then add evidence and notes to it.</p>
          </div>
        ) : (
          <>
            <FolderHeader
              folder={selected}
              itemCount={items.length}
              onRename={(name) => call(() => act.renameFolderAction(selected.id, name))}
              onDelete={() =>
                setConfirm({
                  title: `Delete “${selected.name}”?`,
                  body: "This deletes the folder, its subfolders, and the notes inside them. Archive documents are not affected.",
                  label: "Delete folder",
                  run: () => call(() => act.deleteFolderAction(selected.id), () => router.push("/investigation", { scroll: false })),
                })
              }
              onMove={(dir) => call(() => act.moveFolderAction(selected.id, dir))}
            />
            <div className="ws-tabs">
              <div role="tablist" aria-label="Folder contents" className="ws-tablist">
                <button role="tab" type="button" aria-selected={tab === "evidence"} onClick={() => setTab("evidence")}>
                  <IconDoc size={18} /> Evidence ({items.length})
                </button>
                <button role="tab" type="button" aria-selected={tab === "notes"} onClick={() => setTab("notes")}>
                  <IconNote size={18} /> Notes ({notes.length})
                </button>
              </div>
              {tab === "evidence" && (
                <div className="segmented icons" role="group" aria-label="View">
                  <button type="button" aria-pressed={view === "grid"} aria-label="Grid view" onClick={() => setView("grid")}><IconGrid size={18} /></button>
                  <button type="button" aria-pressed={view === "list"} aria-label="List view" onClick={() => setView("list")}><IconList size={18} /></button>
                </div>
              )}
            </div>

            {tab === "evidence" ? (
              <EvidencePane
                folder={selected}
                items={items}
                view={view}
                thumbs={thumbs}
                smallThumbs={smallThumbs}
                onDropEvidence={(evidenceId, cloneId) => addToFolder(evidenceId, cloneId)}
                onReorder={(ids) => call(() => act.reorderFolderItemsAction(selected.id, ids))}
                onRemove={(item) => call(() => act.removeFolderItemAction(item.id), () => show(`Removed from “${selected.name}”.`))}
                onClone={(item) => call(() => act.createCloneAction(item.evidenceId), () => show("Clone created. Find it under My Clones."))}
                onAddEvidence={() => setPickerOpen(true)}
                onAddNote={addNote}
                notesFor={(item) => notes.filter((n) => n.linkedItemIds.includes(item.id))}
                onOpenNote={(noteId) => {
                  setTab("notes");
                  setActiveNoteId(noteId);
                }}
              />
            ) : (
              <NotesPane
                key={selected.id}
                notes={notes}
                items={items}
                activeId={activeNoteId}
                setActiveId={setActiveNoteId}
                onCreate={addNote}
                onSave={(id, patch) => call(() => act.updateNoteAction(id, patch), () => show("Note saved."))}
                onDelete={(n) =>
                  setConfirm({
                    title: `Delete “${n.title}”?`,
                    body: "This note will be permanently deleted.",
                    label: "Delete note",
                    run: () => call(() => act.deleteNoteAction(n.id), () => setActiveNoteId(null)),
                  })
                }
              />
            )}
          </>
        )}
      </section>

      <EvidenceTray
        folder={selected}
        evidence={evidence}
        clones={clones}
        thumbs={smallThumbs}
        onAdd={(id) => addToFolder(id)}
        onPlaceClone={(c) => addToFolder(c.evidenceId, c.id)}
        onClone={(e) => call(() => act.createCloneAction(e.id), () => show("Clone created. Find it under My Clones."))}
        onDiscardClone={(c) => call(() => act.deleteCloneAction(c.id))}
      />

      <EvidencePicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        folderName={selected?.name ?? ""}
        evidence={evidence}
        inFolder={new Set(items.map((i) => i.evidenceId))}
        thumbs={smallThumbs}
        onAdd={(id) => addToFolder(id)}
      />

      <ConfirmDialog
        open={!!confirm}
        title={confirm?.title ?? ""}
        body={confirm?.body ?? ""}
        confirmLabel={confirm?.label ?? "Confirm"}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          confirm?.run();
          setConfirm(null);
        }}
      />

      <div className={`toast ${toast ? "is-on" : ""} ${toast?.error ? "is-error" : ""}`} role="status" aria-live="polite">
        {toast?.text}
      </div>
    </div>
  );
}

/* ───────────────────────────── Left: Case Folders ───────────────────────────── */

function FolderColumn({
  folders,
  selectedId,
  onCreate,
  onRename,
  onMove,
  onNest,
  onDelete,
}: {
  folders: Folder[];
  selectedId: string | null;
  onCreate: (name: string) => void;
  onRename: (id: string, name: string) => void;
  onMove: (id: string, dir: "up" | "down") => void;
  onNest: (id: string, parent: string | null) => void;
  onDelete: (f: Folder) => void;
}) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [query, setQuery] = useState("");
  const [renaming, setRenaming] = useState<string | null>(null);
  const [nesting, setNesting] = useState<Folder | null>(null);

  const tree = useMemo(() => {
    const out: { folder: Folder; depth: number }[] = [];
    const walk = (parent: string | null, depth: number) => {
      for (const f of folders.filter((x) => x.parentId === parent)) {
        out.push({ folder: f, depth });
        walk(f.id, depth + 1);
      }
    };
    walk(null, 0);
    // Orphans (parent deleted elsewhere) still show at the top level.
    for (const f of folders) if (!out.some((o) => o.folder.id === f.id)) out.push({ folder: f, depth: 0 });
    return out;
  }, [folders]);
  const visible = query ? tree.filter((t) => t.folder.name.toLowerCase().includes(query.toLowerCase())).map((t) => ({ ...t, depth: 0 })) : tree;

  return (
    <aside className="panel ws-folders" aria-labelledby="folders-title">
      <div className="ws-col-head">
        <h2 id="folders-title" className="ws-col-title">Case Folders</h2>
        <button type="button" className="icon-btn" aria-label="Create folder" onClick={() => setCreating(true)}>
          <IconPlus size={20} />
        </button>
      </div>
      {creating && (
        <form
          className="inline-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            onCreate(name.trim());
            setName("");
            setCreating(false);
          }}
        >
          <input className="input" aria-label="Folder name" placeholder="Folder name" autoFocus maxLength={80} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setCreating(false)} />
          <div className="inline-actions">
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setCreating(false)}>Cancel</button>
            <button type="submit" className="btn btn-sm btn-primary" disabled={!name.trim()}>Create</button>
          </div>
        </form>
      )}
      <div className="input-wrap" style={{ marginBottom: ".9rem" }}>
        <IconSearch size={18} />
        <input className="input" type="search" aria-label="Search folders" placeholder="Search folders…" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {folders.length === 0 && !creating ? (
        <div className="ws-empty-folders">
          <p>You have no folders yet.</p>
          <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
            <IconPlus size={18} /> Create a folder
          </button>
        </div>
      ) : (
        <ul className="folder-list">
          {visible.map(({ folder: f, depth }) => (
            <li key={f.id} style={{ paddingLeft: depth * 16 }}>
              {renaming === f.id ? (
                <form
                  className="inline-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const v = String(new FormData(e.currentTarget).get("name") ?? "").trim();
                    if (v) onRename(f.id, v);
                    setRenaming(null);
                  }}
                >
                  <input name="name" className="input" aria-label="New folder name" defaultValue={f.name} autoFocus maxLength={80} onKeyDown={(e) => e.key === "Escape" && setRenaming(null)} onBlur={(e) => e.currentTarget.form?.requestSubmit()} />
                </form>
              ) : (
                <div className={`folder-row ${f.id === selectedId ? "is-selected" : ""}`}>
                  <Link href={`/investigation?folder=${f.id}`} scroll={false} aria-current={f.id === selectedId ? "page" : undefined}>
                    <IconFolder size={20} />
                    <span className="name">{f.name}</span>
                    <span className="count" aria-label={`${f.itemCount} items`}>{f.itemCount}</span>
                  </Link>
                  <Menu
                    label={`Actions for ${f.name}`}
                    items={[
                      { label: "Rename", onSelect: () => setRenaming(f.id) },
                      { label: "Move up", onSelect: () => onMove(f.id, "up") },
                      { label: "Move down", onSelect: () => onMove(f.id, "down") },
                      { label: "Move into another folder…", onSelect: () => setNesting(f) },
                      ...(f.parentId ? [{ label: "Move to top level", onSelect: () => onNest(f.id, null) }] : []),
                      { label: "Delete", danger: true, onSelect: () => onDelete(f) },
                    ]}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="ws-tip">
        <IconInfo size={18} />
        <span><strong>Tip:</strong> drag evidence from the right into a folder, or use its + button. Clone a document to file it in more than one folder.</span>
      </p>
      {nesting && (
        <NestDialog folder={nesting} folders={folders} onClose={() => setNesting(null)} onPick={(parent) => { onNest(nesting.id, parent); setNesting(null); }} />
      )}
    </aside>
  );
}

function NestDialog({ folder, folders, onClose, onPick }: { folder: Folder; folders: Folder[]; onClose: () => void; onPick: (parent: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  const descendants = new Set<string>([folder.id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const f of folders) if (f.parentId && descendants.has(f.parentId) && !descendants.has(f.id)) { descendants.add(f.id); grew = true; }
  }
  const options = folders.filter((f) => !descendants.has(f.id) && f.id !== folder.parentId);
  return (
    <dialog ref={ref} className="dialog" onClose={onClose} aria-labelledby="nest-title">
      <div className="dialog-body">
        <h2 id="nest-title" className="dialog-title">Move “{folder.name}” into…</h2>
        {options.length ? (
          <div className="folder-choices">
            {options.map((f) => (
              <button key={f.id} type="button" className="choice" onClick={() => onPick(f.id)}>
                <IconFolder size={18} /> {f.name}
              </button>
            ))}
          </div>
        ) : (
          <p className="muted" style={{ margin: 0 }}>There is no other folder to move it into.</p>
        )}
        <div className="dialog-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </dialog>
  );
}

/* ───────────────────────────── Center: selected folder ───────────────────────────── */

function FolderHeader({ folder, itemCount, onRename, onDelete, onMove }: { folder: Folder; itemCount: number; onRename: (name: string) => void; onDelete: () => void; onMove: (dir: "up" | "down") => void }) {
  const [editing, setEditing] = useState(false);
  return (
    <div className="ws-folder-head">
      <IconFolder size={34} />
      <div className="title">
        {editing ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const v = String(new FormData(e.currentTarget).get("name") ?? "").trim();
              if (v && v !== folder.name) onRename(v);
              setEditing(false);
            }}
          >
            <input name="name" className="input" aria-label="Folder name" defaultValue={folder.name} autoFocus maxLength={80} onKeyDown={(e) => e.key === "Escape" && setEditing(false)} onBlur={(e) => e.currentTarget.form?.requestSubmit()} />
          </form>
        ) : (
          <h2>{folder.name}</h2>
        )}
        <p>{itemCount} {itemCount === 1 ? "item" : "items"}</p>
      </div>
      <div className="actions">
        <button type="button" className="icon-btn" aria-label="Rename folder" onClick={() => setEditing(true)}><IconPencil size={18} /></button>
        <button type="button" className="icon-btn" aria-label="Delete folder" onClick={onDelete}><IconTrash size={18} /></button>
        <Menu
          label="More folder actions"
          className="icon-btn"
          items={[
            { label: "Move up", onSelect: () => onMove("up") },
            { label: "Move down", onSelect: () => onMove("down") },
          ]}
        />
      </div>
    </div>
  );
}

function EvidencePane({
  folder,
  items,
  view,
  thumbs,
  smallThumbs,
  onDropEvidence,
  onReorder,
  onRemove,
  onClone,
  onAddEvidence,
  onAddNote,
  notesFor,
  onOpenNote,
}: {
  folder: Folder;
  items: Item[];
  view: "grid" | "list";
  thumbs: Record<string, ReactNode>;
  smallThumbs: Record<string, ReactNode>;
  onDropEvidence: (evidenceId: string, cloneId?: string | null) => void;
  onReorder: (ids: string[]) => void;
  onRemove: (item: Item) => void;
  onClone: (item: Item) => void;
  onAddEvidence: () => void;
  onAddNote: () => void;
  notesFor: (item: Item) => Note[];
  onOpenNote: (noteId: string) => void;
}) {
  const router = useRouter();
  const [over, setOver] = useState(false);
  const [dragItem, setDragItem] = useState<string | null>(null);
  const [addMenu, setAddMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!addMenu) return;
    const close = (e: MouseEvent) => !menuRef.current?.contains(e.target as Node) && setAddMenu(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAddMenu(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [addMenu]);

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setOver(false);
    const raw = e.dataTransfer.getData(EVIDENCE_MIME);
    if (raw) {
      const { evidenceId, cloneId } = JSON.parse(raw) as { evidenceId: string; cloneId?: string };
      onDropEvidence(evidenceId, cloneId);
    }
  };
  const acceptsDrop = (e: React.DragEvent) => e.dataTransfer.types.includes(EVIDENCE_MIME);

  const reorderOnto = (targetId: string) => {
    if (!dragItem || dragItem === targetId) return;
    const ids = items.map((i) => i.id).filter((id) => id !== dragItem);
    ids.splice(ids.indexOf(targetId), 0, dragItem);
    onReorder(ids);
  };

  const card = (item: Item) => {
    const linked = notesFor(item);
    return (
    <li
      key={item.id}
      className={`ws-card ${dragItem === item.id ? "is-dragging" : ""}`}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(ITEM_MIME, item.id);
        e.dataTransfer.effectAllowed = "move";
        setDragGhost(e, item.title, item.code);
        setDragItem(item.id);
      }}
      onDragEnd={() => setDragItem(null)}
      onDragOver={(e) => dragItem && e.dataTransfer.types.includes(ITEM_MIME) && e.preventDefault()}
      onDrop={(e) => {
        if (e.dataTransfer.types.includes(ITEM_MIME)) {
          e.preventDefault();
          e.stopPropagation();
          reorderOnto(item.id);
        }
      }}
    >
      <Link href={`/evidence/${item.code}`} className="ws-card-link">
        {view === "grid" ? thumbs[item.evidenceId] : smallThumbs[item.evidenceId]}
        <span className="meta">
          <span className="t">
            <IconDoc size={16} />
            <span>
              {item.title}
              {item.cloneId && <span className="tag-clone">Clone</span>}
            </span>
          </span>
          <span className="c">{item.code}</span>
        </span>
      </Link>
      {linked.length > 0 && (
        <button
          type="button"
          className="ws-card-notes"
          title={`Linked notes: ${linked.map((n) => n.title).join(", ")}`}
          aria-label={`${linked.length} linked ${linked.length === 1 ? "note" : "notes"} — open ${linked[0].title}`}
          onClick={() => onOpenNote(linked[0].id)}
        >
          <IconNote size={14} />
          {linked.length}
        </button>
      )}
      <div className="ws-card-menu">
        <Menu
          label={`Actions for ${item.title}`}
          items={[
            { label: "Open document", onSelect: () => router.push(`/evidence/${item.code}`) },
            { label: "Clone", hint: "Keep a copy to file in another folder", onSelect: () => onClone(item) },
            { label: `Remove from ${folder.name}`, hint: "The archive document is not affected", danger: true, onSelect: () => onRemove(item) },
          ]}
        />
      </div>
    </li>
    );
  };

  return (
    <div
      className={`ws-evidence ${over ? "is-over" : ""}`}
      onDragOver={(e) => {
        if (acceptsDrop(e)) {
          e.preventDefault();
          e.dataTransfer.dropEffect = "copy";
          setOver(true);
        }
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(false)}
      onDrop={onDrop}
    >
      <ul className={view === "grid" ? "ws-grid" : "ws-list"}>
        {items.map(card)}
        <li className="ws-drop">
          <div className="ws-drop-inner">
            <IconPlusCircle size={30} />
            <span>Drop evidence here<br />or add an item</span>
          </div>
          <div className="ws-add" ref={menuRef}>
            <button type="button" className="icon-btn is-gold" aria-label={`Add to ${folder.name}`} aria-haspopup="menu" aria-expanded={addMenu} onClick={() => setAddMenu((v) => !v)}>
              <IconPlus size={20} />
            </button>
            {addMenu && (
              <div className="menu" role="menu">
                <button type="button" role="menuitem" className="menu-item" onClick={() => { setAddMenu(false); onAddEvidence(); }}>
                  <IconSearch size={18} />
                  <span>Add Evidence…<small>Search and add from the archive</small></span>
                </button>
                <button type="button" role="menuitem" className="menu-item" onClick={() => { setAddMenu(false); onAddNote(); }}>
                  <IconNote size={18} />
                  <span>Add Note<small>Create a new note in this folder</small></span>
                </button>
              </div>
            )}
          </div>
        </li>
      </ul>
    </div>
  );
}

function NotesPane({
  notes,
  items,
  activeId,
  setActiveId,
  onCreate,
  onSave,
  onDelete,
}: {
  notes: Note[];
  items: Item[];
  activeId: string | null;
  setActiveId: (id: string | null) => void;
  onCreate: () => void;
  onSave: (id: string, patch: { title: string; body: string; linkedItemIds: string[] }) => void;
  onDelete: (n: Note) => void;
}) {
  const [query, setQuery] = useState("");
  const active = notes.find((n) => n.id === activeId) ?? null;
  const filtered = query
    ? notes.filter((n) => `${n.title} ${n.body}`.toLowerCase().includes(query.toLowerCase()))
    : notes;
  const fmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

  return (
    <div className="ws-notes">
      <div className="ws-notes-list">
        <div className="ws-notes-tools">
          <div className="input-wrap" style={{ flex: 1 }}>
            <IconSearch size={18} />
            <input className="input" type="search" aria-label="Search notes" placeholder="Search notes…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={onCreate}>
            <IconPlus size={16} /> New Note
          </button>
        </div>
        {notes.length === 0 ? (
          <p className="muted" style={{ margin: "1rem .2rem" }}>No notes in this folder yet.</p>
        ) : (
          <ul>
            {filtered.map((n) => (
              <li key={n.id}>
                <button type="button" className={`note-row ${n.id === activeId ? "is-active" : ""}`} onClick={() => setActiveId(n.id)}>
                  <strong>{n.title}</strong>
                  <span>{n.body.slice(0, 90) || "Empty note"}</span>
                  <small>{fmt.format(new Date(n.updatedAt))}</small>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="ws-note-editor">
        {active ? (
          <NoteEditor key={active.id + active.updatedAt} note={active} items={items} onSave={onSave} onDelete={onDelete} />
        ) : (
          <div className="empty">
            <IconNote size={30} />
            <h3>{notes.length ? "Select a note" : "Write your first note"}</h3>
            <p>Notes stay in this folder and are visible only to you.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function NoteEditor({ note, items, onSave, onDelete }: { note: Note; items: Item[]; onSave: (id: string, patch: { title: string; body: string; linkedItemIds: string[] }) => void; onDelete: (n: Note) => void }) {
  const [title, setTitle] = useState(note.title);
  const [body, setBody] = useState(note.body);
  const [linked, setLinked] = useState<string[]>(note.linkedItemIds);
  const dirty = title !== note.title || body !== note.body || linked.join() !== note.linkedItemIds.join();
  return (
    <form
      className="note-form"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(note.id, { title: title.trim() || "Untitled note", body, linkedItemIds: linked });
      }}
    >
      <label className="sr-only" htmlFor="note-title">Note title</label>
      <input id="note-title" className="input note-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} />
      <label className="sr-only" htmlFor="note-body">Note</label>
      <textarea id="note-body" className="textarea" rows={12} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write your observations…" maxLength={50000} />
      {items.length > 0 && (
        <fieldset className="note-links">
          <legend>Linked evidence</legend>
          {items.map((i) => (
            <label key={i.id} className="check">
              <input type="checkbox" checked={linked.includes(i.id)} onChange={(e) => setLinked((l) => (e.target.checked ? [...l, i.id] : l.filter((x) => x !== i.id)))} />
              {i.code} · {i.title}
            </label>
          ))}
        </fieldset>
      )}
      <div className="note-actions">
        <button type="button" className="btn btn-danger btn-sm" onClick={() => onDelete(note)}>
          <IconTrash size={16} /> Delete
        </button>
        <span className="faint" style={{ fontSize: ".85rem" }}>{dirty ? "Unsaved changes" : "Saved"}</span>
        <button type="submit" className="btn btn-primary btn-sm" disabled={!dirty}>Save note</button>
      </div>
    </form>
  );
}

/* ───────────────────────────── Right: Add Evidence tray ───────────────────────────── */

function EvidenceTray({
  folder,
  evidence,
  clones,
  thumbs,
  onAdd,
  onPlaceClone,
  onClone,
  onDiscardClone,
}: {
  folder: Folder | null;
  evidence: Evidence[];
  clones: Clone[];
  thumbs: Record<string, ReactNode>;
  onAdd: (evidenceId: string) => void;
  onPlaceClone: (c: Clone) => void;
  onClone: (e: Evidence) => void;
  onDiscardClone: (c: Clone) => void;
}) {
  const [tab, setTab] = useState<"all" | "clones">("all");
  const [q, setQ] = useState("");
  const [batch, setBatch] = useState("");
  const [type, setType] = useState("");
  const batches = [...new Set(evidence.map((e) => e.batchNumber))].sort((a, b) => a - b);
  const types = [...new Set(evidence.map((e) => e.docType))].sort();
  const list = evidence.filter(
    (e) =>
      (!q || `${e.title} ${e.code}`.toLowerCase().includes(q.toLowerCase())) &&
      (!batch || String(e.batchNumber) === batch) &&
      (!type || e.docType === type),
  );

  return (
    <aside className="panel ws-tray" aria-labelledby="tray-title">
      <div className="ws-col-head">
        <h2 id="tray-title" className="ws-col-title"><IconLayers size={24} /> Add Evidence</h2>
      </div>
      <div className="tray-tabs" role="tablist" aria-label="Evidence source">
        <button role="tab" type="button" aria-selected={tab === "all"} onClick={() => setTab("all")}>All Evidence</button>
        <button role="tab" type="button" aria-selected={tab === "clones"} onClick={() => setTab("clones")}>My Clones{clones.length ? ` (${clones.length})` : ""}</button>
      </div>
      <p className="tray-target">{folder ? <>Adding to <strong>{folder.name}</strong></> : "Select a folder to add evidence"}</p>

      {tab === "all" ? (
        <>
          <div className="input-wrap">
            <IconSearch size={18} />
            <input className="input" type="search" aria-label="Search evidence" placeholder="Search evidence…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="tray-filters">
            <select className="select" aria-label="Filter by batch" value={batch} onChange={(e) => setBatch(e.target.value)}>
              <option value="">Batch</option>
              {batches.map((b) => <option key={b} value={b}>Batch {String(b).padStart(2, "0")}</option>)}
            </select>
            <select className="select" aria-label="Filter by type" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">Type</option>
              {types.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          {evidence.length === 0 ? (
            <p className="muted">No evidence has been released to your office yet.</p>
          ) : (
            <ul className="tray-list">
              {list.map((e) => (
                <li
                  key={e.id}
                  className="tray-item"
                  draggable
                  onDragStart={(ev) => {
                    ev.dataTransfer.setData(EVIDENCE_MIME, JSON.stringify({ evidenceId: e.id }));
                    ev.dataTransfer.effectAllowed = "copy";
                    setDragGhost(ev, e.title, e.code);
                  }}
                >
                  {thumbs[e.id]}
                  <span className="meta">
                    <strong>{e.title}</strong>
                    <span>{e.code}</span>
                  </span>
                  <span className="tray-actions">
                    <button type="button" className="icon-btn icon-btn-sm" aria-label={`Add ${e.title} to ${folder?.name ?? "folder"}`} disabled={!folder} onClick={() => onAdd(e.id)}>
                      <IconPlus size={18} />
                    </button>
                    <button type="button" className="icon-btn icon-btn-sm" aria-label={`Clone ${e.title}`} onClick={() => onClone(e)}>
                      <IconCopy size={17} />
                    </button>
                    <span className="grip" aria-hidden><IconGrip size={18} /></span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : clones.length === 0 ? (
        <p className="muted tray-help">Clones you make wait here until you place them in a folder. Clone a document with the copy button in All Evidence or from a folder card&apos;s menu.</p>
      ) : (
        <ul className="tray-list">
          {clones.map((c) => (
            <li
              key={c.id}
              className="tray-item"
              draggable
              onDragStart={(ev) => {
                ev.dataTransfer.setData(EVIDENCE_MIME, JSON.stringify({ evidenceId: c.evidenceId, cloneId: c.id }));
                ev.dataTransfer.effectAllowed = "copy";
                setDragGhost(ev, c.title, `${c.code} · clone`);
              }}
            >
              {thumbs[c.evidenceId]}
              <span className="meta">
                <strong>{c.title}</strong>
                <span>{c.code} <span className="tag-clone">Clone</span></span>
              </span>
              <span className="tray-actions">
                <button type="button" className="btn btn-sm" disabled={!folder} onClick={() => onPlaceClone(c)} aria-label={`Add clone of ${c.title} to ${folder?.name ?? "folder"}`}>
                  Add to Folder
                </button>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Discard clone of ${c.title}`} onClick={() => onDiscardClone(c)}>
                  <IconX size={16} />
                </button>
                <span className="grip" aria-hidden><IconGrip size={18} /></span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}

function EvidencePicker({ open, onClose, folderName, evidence, inFolder, thumbs, onAdd }: { open: boolean; onClose: () => void; folderName: string; evidence: Evidence[]; inFolder: Set<string>; thumbs: Record<string, ReactNode>; onAdd: (id: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState("");
  useEffect(() => {
    if (open && !ref.current?.open) ref.current?.showModal();
    if (!open && ref.current?.open) ref.current.close();
  }, [open]);
  const list = evidence.filter((e) => !q || `${e.title} ${e.code} ${e.docType}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <dialog ref={ref} className="dialog dialog-wide" onClose={onClose} aria-labelledby="picker-title">
      <div className="dialog-body">
        <h2 id="picker-title" className="dialog-title">Add Evidence to “{folderName}”</h2>
        <div className="input-wrap">
          <IconSearch size={18} />
          <input className="input" type="search" aria-label="Search the archive" placeholder="Search the archive…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
        </div>
        <ul className="tray-list picker-list">
          {list.map((e) => (
            <li key={e.id} className="tray-item">
              {thumbs[e.id]}
              <span className="meta">
                <strong>{e.title}</strong>
                <span>{e.code} · {e.docType}</span>
              </span>
              {inFolder.has(e.id) ? (
                <span className="faint" style={{ fontSize: ".85rem" }}>In folder</span>
              ) : (
                <button type="button" className="btn btn-sm" onClick={() => onAdd(e.id)}>Add</button>
              )}
            </li>
          ))}
          {list.length === 0 && <li className="muted">No released documents match.</li>}
        </ul>
        <div className="dialog-actions">
          <button type="button" className="btn" onClick={onClose}>Done</button>
        </div>
      </div>
    </dialog>
  );
}

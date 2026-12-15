"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { useEffect, useMemo, useOptimistic, useRef, useState, useTransition, type CSSProperties, type ReactNode } from "react";
import {
  IconAlert,
  IconCheck,
  IconCheckCircle,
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
  IconSearch,
  IconTrash,
} from "@/components/icons";
import * as act from "./actions";
import { CollapseButton, PanelRail, ResizeHandle, panelVars, usePanelLayout } from "./panel-layout";
import type { ActionResult } from "./actions";

type Folder = { id: string; name: string; parentId: string | null; itemCount: number; noteCount: number };
type Item = { id: string; evidenceId: string; code: string; title: string; docType: string; batchNumber: number };
type Note = { id: string; title: string; body: string; updatedAt: string; linkedItemIds: string[] };
type NoteDraft = { title: string; body: string; linkedItemIds: string[] };

const DEFAULT_NOTE_TITLE = "Untitled note";
/** Nothing written yet: default or blank title, blank body, no linked evidence. */
const isEmptyNote = (n: NoteDraft) => (!n.title.trim() || n.title.trim() === DEFAULT_NOTE_TITLE) && !n.body.trim() && n.linkedItemIds.length === 0;
type Evidence = { id: string; code: string; title: string; docType: string; batchNumber: number };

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

/** success = green, error = red (failures and "already there"), info = neutral. */
type ToastTone = "success" | "error" | "info";

function useToast() {
  const [toast, setToast] = useState<{ text: string; tone: ToastTone } | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3800);
    return () => clearTimeout(t);
  }, [toast]);
  return { toast, show: (text: string, tone: ToastTone = "info") => setToast({ text, tone }) };
}

type MenuItem = { label: string; onSelect: () => void; danger?: boolean; hint?: string; icon?: ReactNode };

/**
 * A "⋯"-style menu. The list opens in a floating layer on top of the page (a portal, positioned from the button),
 * so a scrolling folder list or a narrow column can't clip it and the rows below can't paint over it. It opens
 * below the button, or above it near the bottom of the window, and aligns to whichever side has room.
 */
function Menu({ label, items, icon = <IconDots size={18} />, className = "icon-btn icon-btn-sm" }: { label: string; items: MenuItem[]; icon?: ReactNode; className?: string }) {
  const [pos, setPos] = useState<CSSProperties | null>(null);
  const open = pos !== null;
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      const t = e.target as Node;
      if (!ref.current?.contains(t) && !menuRef.current?.contains(t)) setPos(null);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setPos(null);
    // The menu is placed once, when it opens; scrolling or resizing closes it rather than leaving it behind.
    const dismiss = (e: Event) => !menuRef.current?.contains(e.target as Node) && setPos(null);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", dismiss);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("resize", dismiss);
    };
  }, [open]);
  const place = (button: HTMLElement): CSSProperties => {
    const r = button.getBoundingClientRect();
    const gap = 6;
    const room = 280; // about the menu's width
    const style: CSSProperties = r.right >= room ? { right: window.innerWidth - r.right } : { left: r.left };
    if (window.innerHeight - r.bottom < 240 && r.top > 240) style.bottom = window.innerHeight - r.top + gap;
    else style.top = r.bottom + gap;
    return style;
  };
  return (
    <div className="menu-anchor" ref={ref}>
      <button type="button" className={className} aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={(e) => { e.preventDefault(); e.stopPropagation(); setPos(open ? null : place(e.currentTarget)); }}>
        {icon}
      </button>
      {open &&
        createPortal(
          <div className="menu is-floating" role="menu" aria-label={label} ref={menuRef} style={pos}>
            {items.map((it) => (
              <button key={it.label} type="button" role="menuitem" className={`menu-item ${it.danger ? "is-danger" : ""}`} onClick={(e) => { e.preventDefault(); e.stopPropagation(); setPos(null); it.onSelect(); }}>
                {it.icon}
                <span>
                  {it.label}
                  {it.hint && <small>{it.hint}</small>}
                </span>
              </button>
            ))}
          </div>,
          document.body,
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
  thumbs: Record<string, ReactNode>;
  smallThumbs: Record<string, ReactNode>;
  initialTab: "evidence" | "notes";
  initialNoteId?: string | null;
}) {
  const { folders, selectedId, items, notes, evidence, thumbs, smallThumbs } = props;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const { toast, show } = useToast();
  const selected = folders.find((f) => f.id === selectedId) ?? null;
  // Dragged folders land in their new place at once; the server order replaces this when it returns.
  const [shownFolders, showFolderOrder] = useOptimistic(folders, (current, order: { parentId: string | null; ids: string[] }) => {
    const rank = new Map(order.ids.map((id, i) => [id, i]));
    const moved = current.filter((f) => f.parentId === order.parentId).sort((a, b) => (rank.get(a.id) ?? 1e9) - (rank.get(b.id) ?? 1e9));
    let i = 0;
    return current.map((f) => (f.parentId === order.parentId ? moved[i++] : f));
  });

  const [tab, setTab] = useState<"evidence" | "notes">(props.initialTab);
  const [view, setView] = useState<"grid" | "list">("grid");
  // The open note belongs to the folder it was opened in; switching folders closes it.
  const [openNote, setOpenNote] = useState<{ folderId: string | null; noteId: string | null }>({ folderId: selectedId, noteId: props.initialNoteId ?? null });
  const activeNoteId = openNote.folderId === selectedId ? openNote.noteId : null;
  const setActiveNoteId = (noteId: string | null) => setOpenNote({ folderId: selectedId, noteId });
  const [confirm, setConfirm] = useState<{ title: string; body: string; label: string; run: () => void } | null>(null);
  // Background saves (note autosave, empty-note clean-up) don't flash the busy cursor.
  const [, startQuiet] = useTransition();
  const quiet = (fn: () => Promise<unknown>) => startQuiet(async () => void (await fn()));
  // Notes only exist once something is written; blanks left by the old editor stay hidden.
  const visibleNotes = notes.filter((n) => !isEmptyNote(n));
  const [composeTick, setComposeTick] = useState(0);
  const [pickerOpen, setPickerOpen] = useState(false);
  // Side panels: resizable by their drag handles and collapsible to a rail (remembered in this browser).
  const rootRef = useRef<HTMLDivElement>(null);
  const { layout, save: saveLayout } = usePanelLayout();

  const call = <T,>(fn: () => Promise<ActionResult<T>>, ok?: (r: { data?: T }) => void) =>
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) show(res.error, "error");
      else ok?.(res);
    });

  const addToFolder = (evidenceId: string) => {
    if (!selected) return show("Create or select a folder first.", "error");
    call(() => act.addEvidenceAction(selected.id, evidenceId), (r) =>
      r.data === "exists" ? show(`Already in “${selected.name}”.`, "error") : show(`Added to “${selected.name}”.`, "success"),
    );
  };

  /** "Add note" elsewhere (the evidence pane) opens the Notes tab with the composer focused. */
  const addNote = () => {
    setTab("notes");
    setActiveNoteId(null);
    setComposeTick((t) => t + 1);
  };

  return (
    <div ref={rootRef} className={`workspace ${pending ? "is-busy" : ""}`} style={panelVars(layout) as CSSProperties}>
      {layout.leftCollapsed ? (
        <PanelRail side="left" label="Case Folders" icon={<IconFolder size={18} />} onOpen={() => saveLayout({ ...layout, leftCollapsed: false })} />
      ) : (
      <FolderColumn
        onCollapse={() => saveLayout({ ...layout, leftCollapsed: true })}
        folders={shownFolders}
        selectedId={selectedId}
        showTip={!(selected && tab === "notes")}
        onCreate={(name) => call(() => act.createFolderAction(name), (r) => router.push(`/investigation?folder=${r.data}`, { scroll: false }))}
        onRename={(id, name) => call(() => act.renameFolderAction(id, name))}
        onMove={(id, dir) => call(() => act.moveFolderAction(id, dir))}
        onReorder={(parentId, ids) =>
          startTransition(async () => {
            showFolderOrder({ parentId, ids });
            const res = await act.reorderFoldersAction(parentId, ids);
            if (!res.ok) show(res.error, "error");
          })
        }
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
      )}
      <ResizeHandle side="left" label="Case Folders" rootRef={rootRef} layout={layout} save={saveLayout} />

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
              onAddEvidence={() => setPickerOpen(true)}
              onAddNote={addNote}
              onRename={(name) => call(() => act.renameFolderAction(selected.id, name))}
              onDelete={() =>
                setConfirm({
                  title: `Delete “${selected.name}”?`,
                  body: "This deletes the folder, its subfolders, and the notes inside them. Archive documents are not affected.",
                  label: "Delete folder",
                  run: () => call(() => act.deleteFolderAction(selected.id), () => router.push("/investigation", { scroll: false })),
                })
              }
            />
            <div className="ws-tabs">
              <div role="tablist" aria-label="Folder contents" className="ws-tablist">
                <button role="tab" type="button" aria-selected={tab === "evidence"} onClick={() => setTab("evidence")}>
                  <IconDoc size={18} /> Evidence ({items.length})
                </button>
                <button role="tab" type="button" aria-selected={tab === "notes"} onClick={() => setTab("notes")}>
                  <IconNote size={18} /> Notes ({visibleNotes.length})
                </button>
              </div>
              {tab === "evidence" && (
                <div className="segmented icons" role="group" aria-label="View">
                  <button type="button" aria-pressed={view === "grid"} aria-label="Grid view" onClick={() => setView("grid")}><IconGrid size={18} /></button>
                  <button type="button" aria-pressed={view === "list"} aria-label="List view" onClick={() => setView("list")}><IconList size={18} /></button>
                </div>
              )}
            </div>

            <div className="ws-scroll">
            {tab === "evidence" ? (
              <EvidencePane
                folder={selected}
                items={items}
                view={view}
                thumbs={thumbs}
                smallThumbs={smallThumbs}
                onDropEvidence={(evidenceId) => addToFolder(evidenceId)}
                onReorder={(ids) => call(() => act.reorderFolderItemsAction(selected.id, ids))}
                onRemove={(item) => call(() => act.removeFolderItemAction(item.id), () => show(`Removed from “${selected.name}”.`))}
                notesFor={(item) => notes.filter((n) => n.linkedItemIds.includes(item.id))}
                onOpenNote={(noteId) => {
                  setTab("notes");
                  setActiveNoteId(noteId);
                }}
              />
            ) : (
              <NotesPane
                key={selected.id}
                folderName={selected.name}
                notes={visibleNotes}
                items={items}
                editingId={activeNoteId}
                setEditingId={setActiveNoteId}
                composeTick={composeTick}
                onCreate={(patch) => call(() => act.createNoteAction(selected.id, patch), () => show("Note added.", "success"))}
                onAutosave={(id, patch) => quiet(() => act.updateNoteAction(id, patch))}
                onDiscard={(id) => quiet(() => act.deleteNoteAction(id))}
                onDelete={(n) =>
                  setConfirm({
                    title: "Delete this note?",
                    body: "This note will be permanently deleted.",
                    label: "Delete note",
                    run: () => call(() => act.deleteNoteAction(n.id), () => setActiveNoteId(null)),
                  })
                }
              />
            )}
            </div>
          </>
        )}
      </section>

      <ResizeHandle side="right" label="Add Evidence" rootRef={rootRef} layout={layout} save={saveLayout} />
      {layout.rightCollapsed ? (
        <PanelRail side="right" label="Add Evidence" icon={<IconLayers size={18} />} onOpen={() => saveLayout({ ...layout, rightCollapsed: false })} />
      ) : (
        <EvidenceTray
          folder={selected}
          evidence={evidence}
          inFolder={new Set(items.map((i) => i.evidenceId))}
          thumbs={smallThumbs}
          onAdd={(id) => addToFolder(id)}
          onCollapse={() => saveLayout({ ...layout, rightCollapsed: true })}
        />
      )}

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

      <div className={`toast ${toast ? "is-on" : ""} ${toast ? `is-${toast.tone}` : ""}`} role="status" aria-live="polite">
        {toast?.tone === "success" && <IconCheckCircle size={18} aria-hidden />}
        {toast?.tone === "error" && <IconAlert size={18} aria-hidden />}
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
  onReorder,
  onNest,
  onDelete,
  showTip,
  onCollapse,
}: {
  onCollapse: () => void;
  folders: Folder[];
  selectedId: string | null;
  /** The drag-evidence tip only helps on the Evidence tab; it is hidden while notes are open or being written. */
  showTip: boolean;
  onCreate: (name: string) => void;
  onRename: (id: string, name: string) => void;
  onMove: (id: string, dir: "up" | "down") => void;
  onReorder: (parentId: string | null, orderedIds: string[]) => void;
  onNest: (id: string, parent: string | null) => void;
  onDelete: (f: Folder) => void;
}) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [query, setQuery] = useState("");
  const [renaming, setRenaming] = useState<string | null>(null);
  const [nesting, setNesting] = useState<Folder | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  // Drag-to-reorder with the grip handle. Pointer events (not HTML drag and drop) so it also works on touch.
  const [drag, setDrag] = useState<{ id: string; parentId: string | null; startY: number; dy: number; insertAt: number | null } | null>(null);
  const siblingsOf = (f: { id: string; parentId: string | null }) => folders.filter((x) => x.parentId === f.parentId && x.id !== f.id);
  const insertIndexAt = (y: number, d: { id: string; parentId: string | null }) => {
    let index = 0;
    for (const sib of siblingsOf(d)) {
      const row = listRef.current?.querySelector<HTMLElement>(`[data-folder-id="${sib.id}"]`);
      if (!row) continue;
      const r = row.getBoundingClientRect();
      if (y > r.top + r.height / 2) index++;
    }
    return index;
  };
  const finishDrag = () => {
    if (!drag) return;
    const others = siblingsOf(drag).map((f) => f.id);
    const before = folders.filter((x) => x.parentId === drag.parentId).map((f) => f.id);
    if (drag.insertAt !== null) {
      const next = [...others.slice(0, drag.insertAt), drag.id, ...others.slice(drag.insertAt)];
      if (next.join() !== before.join()) onReorder(drag.parentId, next);
    }
    setDrag(null);
  };
  const dropLine = (f: Folder) => {
    if (!drag || drag.insertAt === null || f.parentId !== drag.parentId || f.id === drag.id) return "";
    const others = siblingsOf(drag);
    const at = others.findIndex((o) => o.id === f.id);
    if (at === drag.insertAt) return "drop-before";
    if (at === others.length - 1 && drag.insertAt === others.length) return "drop-after";
    return "";
  };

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
    <aside className="panel ws-folders ws-side-left" aria-labelledby="folders-title">
      <div className="ws-col-head">
        <h2 id="folders-title" className="ws-col-title">Case Folders</h2>
        <span className="ws-col-actions">
          <button type="button" className="icon-btn" aria-label="Create folder" onClick={() => { setQuery(""); setCreating(true); }}>
            <IconPlus size={20} />
          </button>
          <CollapseButton side="left" label="Case Folders" onCollapse={onCollapse} />
        </span>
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
      {/* Creating a folder takes the search box's place: nobody searches and names a folder at once. */}
      {folders.length > 0 && !creating && (
        <div className="input-wrap" style={{ marginBottom: ".9rem" }}>
          <IconSearch size={18} />
          <input className="input" type="search" aria-label="Search folders" placeholder="Search folders…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      )}
      {folders.length === 0 && !creating ? (
        <div className="ws-empty-folders">
          <p>You have no folders yet.</p>
          <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
            <IconPlus size={18} /> Create a folder
          </button>
        </div>
      ) : (
        <ul className={`folder-list ${drag ? "is-reordering" : ""}`} ref={listRef}>
          {visible.map(({ folder: f, depth }) => (
            <li
              key={f.id}
              data-folder-id={f.id}
              className={`${dropLine(f)} ${drag?.id === f.id ? "is-dragging" : ""}`}
              style={{ paddingLeft: depth * 16, ...(drag?.id === f.id ? { translate: `0 ${drag.dy}px` } : null) }}
            >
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
                  {!query && (
                    <button
                      type="button"
                      className="folder-grip"
                      aria-label={`Reorder ${f.name}`}
                      title="Drag to reorder (or use the arrow keys)"
                      onPointerDown={(e) => {
                        if (e.button !== 0) return;
                        e.preventDefault();
                        e.currentTarget.setPointerCapture(e.pointerId);
                        setDrag({ id: f.id, parentId: f.parentId, startY: e.clientY, dy: 0, insertAt: null });
                      }}
                      onPointerMove={(e) => {
                        if (!drag || drag.id !== f.id) return;
                        setDrag({ ...drag, dy: e.clientY - drag.startY, insertAt: insertIndexAt(e.clientY, drag) });
                      }}
                      onPointerUp={finishDrag}
                      onPointerCancel={() => setDrag(null)}
                      onKeyDown={(e) => {
                        if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
                        e.preventDefault();
                        onMove(f.id, e.key === "ArrowUp" ? "up" : "down");
                      }}
                    >
                      <IconGrip size={16} />
                    </button>
                  )}
                  <Link href={`/investigation?folder=${f.id}`} scroll={false} aria-current={f.id === selectedId ? "page" : undefined}>
                    <IconFolder size={20} />
                    <span className="name">{f.name}</span>
                    <span className="count" aria-label={`${f.itemCount} items`}>{f.itemCount}</span>
                  </Link>
                  <Menu
                    label={`Actions for ${f.name}`}
                    items={[
                      { label: "Rename", onSelect: () => setRenaming(f.id) },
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
      {showTip && (
        <p className="ws-tip">
          <IconInfo size={18} />
          <span><strong>Tip:</strong> drag evidence from the right into a folder, or use its + button. A document can be in as many folders as you like.</span>
        </p>
      )}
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

function FolderHeader({ folder, itemCount, onRename, onDelete, onAddEvidence, onAddNote }: { folder: Folder; itemCount: number; onRename: (name: string) => void; onDelete: () => void; onAddEvidence: () => void; onAddNote: () => void }) {
  const [editing, setEditing] = useState(false);
  // The name gets its own full-width line; the item count and the actions share the line under it.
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
      </div>
      <p className="meta">{itemCount} {itemCount === 1 ? "item" : "items"}</p>
      <div className="actions">
        <Menu
          label={`Add to ${folder.name}`}
          icon={<IconPlus size={20} />}
          className="icon-btn is-gold"
          items={[
            { label: "Add Evidence…", hint: "Search and add from the archive", icon: <IconSearch size={18} />, onSelect: onAddEvidence },
            { label: "Add Note", hint: "Create a new note in this folder", icon: <IconNote size={18} />, onSelect: onAddNote },
          ]}
        />
        <button type="button" className="icon-btn" aria-label="Rename folder" onClick={() => setEditing(true)}><IconPencil size={18} /></button>
        <button type="button" className="icon-btn" aria-label="Delete folder" onClick={onDelete}><IconTrash size={18} /></button>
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
  notesFor,
  onOpenNote,
}: {
  folder: Folder;
  items: Item[];
  view: "grid" | "list";
  thumbs: Record<string, ReactNode>;
  smallThumbs: Record<string, ReactNode>;
  onDropEvidence: (evidenceId: string) => void;
  onReorder: (ids: string[]) => void;
  onRemove: (item: Item) => void;
  notesFor: (item: Item) => Note[];
  onOpenNote: (noteId: string) => void;
}) {
  const router = useRouter();
  const [over, setOver] = useState(false);
  const [dragItem, setDragItem] = useState<string | null>(null);
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setOver(false);
    const raw = e.dataTransfer.getData(EVIDENCE_MIME);
    if (raw) {
      const { evidenceId } = JSON.parse(raw) as { evidenceId: string };
      onDropEvidence(evidenceId);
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
            <span>{item.title}</span>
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
      {items.length > 0 ? (
        <ul className={view === "grid" ? "ws-grid" : "ws-list"}>{items.map(card)}</ul>
      ) : (
        <p className="ws-empty-drop"><span>{over ? "Drop to add it to this folder" : <>Drag evidence here from the right, or use the <IconPlus size={16} aria-hidden /> button above.</>}</span></p>
      )}
    </div>
  );
}

/**
 * Folder notes: a composer at the top (nothing is saved until something is written) and the notes as
 * cards below. Click a card to edit it in place; edits save as you type, and a note emptied out is deleted.
 */
function NotesPane({
  folderName,
  notes,
  items,
  editingId,
  setEditingId,
  composeTick,
  onCreate,
  onAutosave,
  onDiscard,
  onDelete,
}: {
  folderName: string;
  notes: Note[];
  items: Item[];
  editingId: string | null;
  setEditingId: (id: string | null) => void;
  composeTick: number;
  onCreate: (patch: NoteDraft) => void;
  onAutosave: (id: string, patch: NoteDraft) => void;
  onDiscard: (id: string) => void;
  onDelete: (n: Note) => void;
}) {
  const [query, setQuery] = useState("");
  const fmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const shown = query ? notes.filter((n) => `${n.title} ${n.body}`.toLowerCase().includes(query.toLowerCase())) : notes;
  const itemById = new Map(items.map((i) => [i.id, i]));

  // A note opened from an evidence card's badge scrolls into view.
  useEffect(() => {
    if (editingId) document.getElementById(`note-${editingId}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [editingId]);

  return (
    <div className="notes">
      <NoteComposer key={composeTick} folderName={folderName} items={items} autoFocus={composeTick > 0} onCreate={onCreate} />
      {notes.length > 3 && (
        <div className="input-wrap notes-search">
          <IconSearch size={18} />
          <input className="input" type="search" aria-label="Search notes" placeholder="Search notes…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      )}
      {notes.length === 0 ? (
        <p className="notes-empty">No notes yet. Anything you write above stays in this folder and is visible only to you.</p>
      ) : shown.length === 0 ? (
        <p className="notes-empty">No notes match “{query}”.</p>
      ) : (
        <ul className="note-cards">
          {shown.map((n) =>
            n.id === editingId ? (
              <li key={n.id} id={`note-${n.id}`} className="note-card is-editing">
                <NoteCardEditor note={n} items={items} onAutosave={onAutosave} onDiscard={onDiscard} onDelete={onDelete} onDone={() => setEditingId(null)} />
              </li>
            ) : (
              <li key={n.id} id={`note-${n.id}`} className="note-card">
                <button type="button" className="note-card-open" onClick={() => setEditingId(n.id)} aria-label={`Edit note: ${n.title === DEFAULT_NOTE_TITLE ? n.body.slice(0, 40) : n.title}`}>
                  {n.title !== DEFAULT_NOTE_TITLE && <strong>{n.title}</strong>}
                  {n.body && <span className="note-card-body">{n.body}</span>}
                  {n.linkedItemIds.length > 0 && (
                    <span className="note-card-links">
                      {n.linkedItemIds.map((id) => itemById.get(id)).filter(Boolean).map((i) => <span key={i!.id} className="tl-chip"><IconDoc size={13} /> {i!.code}</span>)}
                    </span>
                  )}
                  <small>{fmt.format(new Date(n.updatedAt))}</small>
                </button>
                <button type="button" className="icon-btn icon-btn-sm note-card-delete" aria-label="Delete note" onClick={() => onDelete(n)}><IconTrash size={15} /></button>
              </li>
            ),
          )}
        </ul>
      )}
    </div>
  );
}

/** Evidence in this folder as toggle chips: pressed = linked to the note. */
function LinkChips({ items, linked, setLinked }: { items: Item[]; linked: string[]; setLinked: (ids: string[]) => void }) {
  if (items.length === 0) return null;
  return (
    <div className="note-link-chips" role="group" aria-label="Link evidence">
      <span className="faint">Link evidence:</span>
      {items.map((i) => {
        const on = linked.includes(i.id);
        return (
          <button key={i.id} type="button" className="link-chip" aria-pressed={on} title={i.title} onClick={() => setLinked(on ? linked.filter((x) => x !== i.id) : [...linked, i.id])}>
            {on ? <IconCheck size={13} /> : <IconPlus size={13} />} {i.code}
          </button>
        );
      })}
    </div>
  );
}

function NoteComposer({ folderName, items, autoFocus, onCreate }: { folderName: string; items: Item[]; autoFocus: boolean; onCreate: (patch: NoteDraft) => void }) {
  const [open, setOpen] = useState(autoFocus);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [linked, setLinked] = useState<string[]>([]);
  const hasText = Boolean(title.trim() || body.trim());
  const reset = () => {
    setTitle("");
    setBody("");
    setLinked([]);
    setOpen(false);
  };
  const submit = () => {
    if (!hasText) return;
    onCreate({ title: title.trim() || DEFAULT_NOTE_TITLE, body: body.trim(), linkedItemIds: linked });
    reset();
  };
  return (
    <form
      className={`note-composer${open ? " is-open" : ""}`}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {open && <input className="input note-composer-title" aria-label="Note title (optional)" placeholder="Title (optional)" value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} />}
      <textarea
        className="textarea"
        aria-label="New note"
        placeholder={`Write a note in “${folderName}”…`}
        rows={open ? 4 : 1}
        value={body}
        maxLength={50000}
        autoFocus={autoFocus}
        onFocus={() => setOpen(true)}
        onChange={(e) => setBody(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            submit();
          }
          if (e.key === "Escape" && !hasText) reset();
        }}
      />
      {open && (
        <>
          <LinkChips items={items} linked={linked} setLinked={setLinked} />
          <div className="note-composer-foot">
            <span className="faint">Ctrl + Enter to add</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>Cancel</button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={!hasText}><IconPlus size={16} /> Add note</button>
          </div>
        </>
      )}
    </form>
  );
}

function NoteCardEditor({
  note,
  items,
  onAutosave,
  onDiscard,
  onDelete,
  onDone,
}: {
  note: Note;
  items: Item[];
  onAutosave: (id: string, patch: NoteDraft) => void;
  onDiscard: (id: string) => void;
  onDelete: (n: Note) => void;
  onDone: () => void;
}) {
  const shownTitle = (t: string) => (t === DEFAULT_NOTE_TITLE ? "" : t);
  const [title, setTitle] = useState(shownTitle(note.title));
  const [body, setBody] = useState(note.body);
  const [linked, setLinked] = useState<string[]>(note.linkedItemIds);
  const patch: NoteDraft = { title: title.trim() || DEFAULT_NOTE_TITLE, body, linkedItemIds: linked };
  const dirty = title !== shownTitle(note.title) || body !== note.body || linked.join() !== note.linkedItemIds.join();
  const empty = isEmptyNote(patch);

  // Save a moment after typing stops. On close (Done, another card, another tab or folder) save what is
  // pending, or delete the note if it was emptied. Nothing is pending on mount, so a remount is harmless.
  const latest = useRef({ patch, dirty, empty });
  useEffect(() => {
    latest.current = { patch, dirty, empty };
  });
  useEffect(() => {
    if (!dirty || empty) return;
    const t = setTimeout(() => onAutosave(note.id, patch), 800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-run on content changes only
  }, [title, body, linked.join()]);
  useEffect(
    () => () => {
      const { patch: p, dirty: d, empty: e } = latest.current;
      if (d && e) onDiscard(note.id);
      else if (d) onAutosave(note.id, p);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs on close only
    [],
  );

  return (
    <div className="note-edit" onKeyDown={(e) => e.key === "Escape" && onDone()}>
      <input className="input note-composer-title" aria-label="Note title (optional)" placeholder="Title (optional)" value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} />
      <textarea className="textarea" aria-label="Note" rows={6} value={body} maxLength={50000} autoFocus onChange={(e) => setBody(e.target.value)} placeholder="Write your observations…" />
      <LinkChips items={items} linked={linked} setLinked={setLinked} />
      <div className="note-composer-foot">
        <span className="faint">{empty ? "Empty notes are deleted" : dirty ? "Saving…" : "Saved"}</span>
        <button type="button" className="btn btn-ghost btn-sm note-delete" onClick={() => onDelete(note)}><IconTrash size={15} /> Delete</button>
        <button type="button" className="btn btn-primary btn-sm" onClick={onDone}>Done</button>
      </div>
    </div>
  );
}

/**
 * The released documents, filterable and draggable. In My Investigation it adds to the selected folder
 * (+ button or drag); on My Timeline (`onAdd` omitted) documents are dragged onto events.
 */
export function EvidenceTray({
  folder = null,
  evidence,
  inFolder = new Set(),
  thumbs,
  onAdd,
  title = "Add Evidence",
  target,
  onCollapse,
}: {
  /** My Investigation: a header button that collapses the tray to a rail. */
  onCollapse?: () => void;
  folder?: Folder | null;
  evidence: Evidence[];
  inFolder?: Set<string>;
  thumbs: Record<string, ReactNode>;
  onAdd?: (evidenceId: string) => void;
  title?: string;
  target?: ReactNode;
}) {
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
    <aside className="panel ws-tray ws-side-right" aria-labelledby="tray-title">
      <div className="ws-col-head">
        <h2 id="tray-title" className="ws-col-title"><IconLayers size={24} /> {title}</h2>
        {onCollapse && <CollapseButton side="right" label={title} onCollapse={onCollapse} />}
      </div>
      <p className="tray-target">{target ?? (folder ? <>Adding to <strong>{folder.name}</strong></> : "Select a folder to add evidence")}</p>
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
              {onAdd && <span className="tray-actions">
                {folder && inFolder.has(e.id) ? (
                  <span className="tray-in" title={`Already in ${folder.name}`}><IconCheck size={15} /> In folder</span>
                ) : (
                  <button type="button" className="icon-btn icon-btn-sm" aria-label={`Add ${e.title} to ${folder?.name ?? "folder"}`} disabled={!folder} onClick={() => onAdd(e.id)}>
                    <IconPlus size={18} />
                  </button>
                )}
              </span>}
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

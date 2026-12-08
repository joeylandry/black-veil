/**
 * My Investigation — the participant's private workspace. Every function here must run inside
 * withParticipant(): row level security restricts every row to its owner, and inserts that reference
 * evidence are rejected unless that evidence is released to the owner's office. Folder items are references
 * to the immutable archive record; nothing here copies or alters evidence.
 */
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Executor } from "@/lib/db/driver";
import {
  caseFolderItems,
  caseFolders,
  caseNoteEvidence,
  caseNotes,
  caseTimelineEvents,
  caseTimelineEvidence,
  evidenceBatches,
  evidenceItems,
  participantEvidenceClones,
} from "@/lib/db/schema";

export type FolderRow = { id: string; name: string; parentId: string | null; sortOrder: number; itemCount: number; noteCount: number };

export async function listFolders(tx: Executor, ownerId: string): Promise<FolderRow[]> {
  const rows = await tx
    .select({
      id: caseFolders.id,
      name: caseFolders.name,
      parentId: caseFolders.parentId,
      sortOrder: caseFolders.sortOrder,
      itemCount: sql<number>`(select count(*)::int from case_folder_items i where i.folder_id = "case_folders"."id")`,
      noteCount: sql<number>`(select count(*)::int from case_notes n where n.folder_id = "case_folders"."id")`,
    })
    .from(caseFolders)
    .where(eq(caseFolders.ownerId, ownerId))
    .orderBy(asc(caseFolders.sortOrder), asc(caseFolders.createdAt));
  return rows.map((r) => ({ ...r, itemCount: Number(r.itemCount), noteCount: Number(r.noteCount) }));
}

/** Every document reference in the owner's folders (code and title only), for the Add to Case File browser. */
export async function listFolderContents(tx: Executor, ownerId: string) {
  return tx
    .select({ folderId: caseFolderItems.folderId, evidenceId: caseFolderItems.evidenceId, code: evidenceItems.code, title: evidenceItems.title })
    .from(caseFolderItems)
    .innerJoin(evidenceItems, eq(evidenceItems.id, caseFolderItems.evidenceId))
    .where(eq(caseFolderItems.ownerId, ownerId))
    .orderBy(asc(caseFolderItems.sortOrder), asc(caseFolderItems.addedAt));
}

/** The owner's notes linked to a document, in any folder (newest first), for the document viewer. */
export async function notesLinkedToEvidence(tx: Executor, ownerId: string, evidenceId: string) {
  return tx
    .selectDistinct({
      id: caseNotes.id,
      title: caseNotes.title,
      body: caseNotes.body,
      updatedAt: caseNotes.updatedAt,
      folderId: caseFolders.id,
      folderName: caseFolders.name,
    })
    .from(caseNoteEvidence)
    .innerJoin(caseFolderItems, eq(caseFolderItems.id, caseNoteEvidence.folderItemId))
    .innerJoin(caseNotes, eq(caseNotes.id, caseNoteEvidence.noteId))
    .innerJoin(caseFolders, eq(caseFolders.id, caseNotes.folderId))
    .where(and(eq(caseNoteEvidence.ownerId, ownerId), eq(caseFolderItems.evidenceId, evidenceId)))
    .orderBy(desc(caseNotes.updatedAt));
}

/** True if the folder exists and belongs to the owner. */
export async function ownsFolder(tx: Executor, ownerId: string, folderId: string) {
  const rows = await tx.select({ id: caseFolders.id }).from(caseFolders).where(and(eq(caseFolders.id, folderId), eq(caseFolders.ownerId, ownerId)));
  return rows.length > 0;
}

export async function createFolder(tx: Executor, ownerId: string, name: string, parentId: string | null = null) {
  const [{ next }] = await tx
    .select({ next: sql<number>`coalesce(max(${caseFolders.sortOrder}), 0) + 1` })
    .from(caseFolders)
    .where(eq(caseFolders.ownerId, ownerId));
  const [row] = await tx.insert(caseFolders).values({ ownerId, name, parentId, sortOrder: Number(next) }).returning({ id: caseFolders.id });
  return row.id;
}

export async function renameFolder(tx: Executor, ownerId: string, folderId: string, name: string) {
  await tx
    .update(caseFolders)
    .set({ name, updatedAt: new Date() })
    .where(and(eq(caseFolders.id, folderId), eq(caseFolders.ownerId, ownerId)));
}

export async function deleteFolder(tx: Executor, ownerId: string, folderId: string) {
  await tx.delete(caseFolders).where(and(eq(caseFolders.id, folderId), eq(caseFolders.ownerId, ownerId)));
}

/** Moves a folder one place up or down among its siblings. */
export async function moveFolder(tx: Executor, ownerId: string, folderId: string, direction: "up" | "down") {
  const folders = await listFolders(tx, ownerId);
  const me = folders.find((f) => f.id === folderId);
  if (!me) return;
  const siblings = folders.filter((f) => f.parentId === me.parentId);
  const index = siblings.findIndex((f) => f.id === folderId);
  const other = siblings[direction === "up" ? index - 1 : index + 1];
  if (!other) return;
  // Renumber siblings so the swap is well defined even if sort orders were equal.
  const reordered = [...siblings];
  [reordered[index], reordered[siblings.indexOf(other)]] = [other, me];
  for (const [i, f] of reordered.entries()) {
    await tx.update(caseFolders).set({ sortOrder: i + 1 }).where(and(eq(caseFolders.id, f.id), eq(caseFolders.ownerId, ownerId)));
  }
}

/** Nests a folder inside another (or at the top level with null), refusing cycles. */
export async function setFolderParent(tx: Executor, ownerId: string, folderId: string, parentId: string | null) {
  if (parentId === folderId) throw new Error("A folder cannot contain itself.");
  if (parentId) {
    const folders = await listFolders(tx, ownerId);
    let cursor: string | null = parentId;
    while (cursor) {
      if (cursor === folderId) throw new Error("A folder cannot be moved inside one of its own subfolders.");
      cursor = folders.find((f) => f.id === cursor)?.parentId ?? null;
    }
  }
  await tx
    .update(caseFolders)
    .set({ parentId, updatedAt: new Date() })
    .where(and(eq(caseFolders.id, folderId), eq(caseFolders.ownerId, ownerId)));
}

export type FolderItemRow = {
  id: string;
  evidenceId: string;
  code: string;
  title: string;
  docType: string;
  renderer: string;
  content: Record<string, unknown>;
  classification: string | null;
  batchNumber: number;
  hasAsset: boolean;
  sortOrder: number;
  cloneId: string | null;
};

export async function listFolderItems(tx: Executor, ownerId: string, folderId: string): Promise<FolderItemRow[]> {
  const rows = await tx
    .select({
      id: caseFolderItems.id,
      evidenceId: caseFolderItems.evidenceId,
      cloneId: caseFolderItems.cloneId,
      sortOrder: caseFolderItems.sortOrder,
      code: evidenceItems.code,
      title: evidenceItems.title,
      docType: evidenceItems.docType,
      renderer: evidenceItems.renderer,
      content: evidenceItems.content,
      classification: evidenceItems.classification,
      batchNumber: evidenceBatches.number,
      hasAsset: sql<boolean>`exists (select 1 from evidence_assets a where a.evidence_id = "evidence_items"."id" and a.kind = 'original')`,
    })
    .from(caseFolderItems)
    // Inner join: if a batch were ever withheld again, RLS hides the evidence and the reference drops out of view.
    .innerJoin(evidenceItems, eq(evidenceItems.id, caseFolderItems.evidenceId))
    .innerJoin(evidenceBatches, eq(evidenceBatches.id, evidenceItems.batchId))
    .where(and(eq(caseFolderItems.folderId, folderId), eq(caseFolderItems.ownerId, ownerId)))
    .orderBy(asc(caseFolderItems.sortOrder), asc(caseFolderItems.addedAt));
  return rows;
}

/**
 * Saves a reference to an archive document in a folder. Returns "exists" if the folder already holds it
 * (one reference per document per folder, enforced by a unique constraint). When placing a clone, the clone
 * is marked placed and leaves My Clones.
 */
export async function addEvidenceToFolder(
  tx: Executor,
  ownerId: string,
  folderId: string,
  evidenceId: string,
  cloneId?: string | null,
): Promise<"added" | "exists"> {
  const [{ next }] = await tx
    .select({ next: sql<number>`coalesce(max(${caseFolderItems.sortOrder}), 0) + 1` })
    .from(caseFolderItems)
    .where(eq(caseFolderItems.folderId, folderId));
  let clone: { id: string; evidenceId: string } | undefined;
  if (cloneId) {
    [clone] = await tx
      .select({ id: participantEvidenceClones.id, evidenceId: participantEvidenceClones.evidenceId })
      .from(participantEvidenceClones)
      .where(and(eq(participantEvidenceClones.id, cloneId), eq(participantEvidenceClones.ownerId, ownerId), isNull(participantEvidenceClones.placedAt)));
    if (!clone || clone.evidenceId !== evidenceId) throw new Error("That clone is not available.");
  }
  const inserted = await tx
    .insert(caseFolderItems)
    .values({ ownerId, folderId, evidenceId, cloneId: clone?.id ?? null, sortOrder: Number(next) })
    .onConflictDoNothing()
    .returning({ id: caseFolderItems.id });
  if (!inserted.length) return "exists";
  if (clone) {
    await tx.update(participantEvidenceClones).set({ placedAt: new Date() }).where(eq(participantEvidenceClones.id, clone.id));
  }
  await tx.update(caseFolders).set({ updatedAt: new Date() }).where(eq(caseFolders.id, folderId));
  return "added";
}

/** Removes the reference from this folder. The archive document is untouched. */
export async function removeFolderItem(tx: Executor, ownerId: string, itemId: string) {
  await tx.delete(caseFolderItems).where(and(eq(caseFolderItems.id, itemId), eq(caseFolderItems.ownerId, ownerId)));
}

export async function reorderFolderItems(tx: Executor, ownerId: string, folderId: string, orderedIds: string[]) {
  for (const [i, id] of orderedIds.entries()) {
    await tx
      .update(caseFolderItems)
      .set({ sortOrder: i + 1 })
      .where(and(eq(caseFolderItems.id, id), eq(caseFolderItems.folderId, folderId), eq(caseFolderItems.ownerId, ownerId)));
  }
}

/* ───────────────────────────── Clones ───────────────────────────── */

/** A clone is a participant-owned, reusable reference to an archive document, waiting to be placed. */
export async function createClone(tx: Executor, ownerId: string, evidenceId: string) {
  const [row] = await tx.insert(participantEvidenceClones).values({ ownerId, evidenceId }).returning({ id: participantEvidenceClones.id });
  return row.id;
}

export async function deleteClone(tx: Executor, ownerId: string, cloneId: string) {
  await tx.delete(participantEvidenceClones).where(and(eq(participantEvidenceClones.id, cloneId), eq(participantEvidenceClones.ownerId, ownerId)));
}

export async function listUnplacedClones(tx: Executor, ownerId: string) {
  return tx
    .select({
      id: participantEvidenceClones.id,
      evidenceId: participantEvidenceClones.evidenceId,
      createdAt: participantEvidenceClones.createdAt,
      code: evidenceItems.code,
      title: evidenceItems.title,
    })
    .from(participantEvidenceClones)
    .innerJoin(evidenceItems, eq(evidenceItems.id, participantEvidenceClones.evidenceId))
    .where(and(eq(participantEvidenceClones.ownerId, ownerId), isNull(participantEvidenceClones.placedAt)))
    .orderBy(desc(participantEvidenceClones.createdAt));
}

/* ───────────────────────────── Notes (belong to one folder) ───────────────────────────── */

export async function listNotes(tx: Executor, ownerId: string, folderId: string) {
  const notes = await tx
    .select()
    .from(caseNotes)
    .where(and(eq(caseNotes.folderId, folderId), eq(caseNotes.ownerId, ownerId)))
    .orderBy(desc(caseNotes.updatedAt));
  const links = notes.length
    ? await tx.select().from(caseNoteEvidence).where(inArray(caseNoteEvidence.noteId, notes.map((n) => n.id)))
    : [];
  return notes.map((n) => ({
    id: n.id,
    title: n.title,
    body: n.body,
    updatedAt: n.updatedAt,
    linkedItemIds: links.filter((l) => l.noteId === n.id).map((l) => l.folderItemId),
  }));
}

export async function createNote(tx: Executor, ownerId: string, folderId: string, title = "Untitled note") {
  const [row] = await tx.insert(caseNotes).values({ ownerId, folderId, title }).returning({ id: caseNotes.id });
  return row.id;
}

export async function updateNote(
  tx: Executor,
  ownerId: string,
  noteId: string,
  patch: { title: string; body: string; linkedItemIds: string[] },
) {
  const [note] = await tx
    .update(caseNotes)
    .set({ title: patch.title, body: patch.body, updatedAt: new Date() })
    .where(and(eq(caseNotes.id, noteId), eq(caseNotes.ownerId, ownerId)))
    .returning({ id: caseNotes.id, folderId: caseNotes.folderId });
  if (!note) throw new Error("Note not found.");
  // Links may only point at evidence references in the note's own folder.
  const valid = patch.linkedItemIds.length
    ? (
        await tx
          .select({ id: caseFolderItems.id })
          .from(caseFolderItems)
          .where(and(inArray(caseFolderItems.id, patch.linkedItemIds), eq(caseFolderItems.folderId, note.folderId), eq(caseFolderItems.ownerId, ownerId)))
      ).map((r) => r.id)
    : [];
  await tx.delete(caseNoteEvidence).where(eq(caseNoteEvidence.noteId, noteId));
  if (valid.length) {
    await tx.insert(caseNoteEvidence).values(valid.map((folderItemId) => ({ noteId, folderItemId, ownerId })));
  }
}

export async function deleteNote(tx: Executor, ownerId: string, noteId: string) {
  await tx.delete(caseNotes).where(and(eq(caseNotes.id, noteId), eq(caseNotes.ownerId, ownerId)));
}

/* ───────────────────────────── My Timeline ───────────────────────────── */

export type TimelineEvent = { id: string; whenLabel: string; title: string; details: string; evidence: { id: string; code: string; title: string }[] };
export type TimelineInput = { whenLabel: string; title: string; details: string; evidenceIds: string[] };

/** The owner's timeline in their chosen order, each event with the released documents attached to it. */
export async function listTimeline(tx: Executor, ownerId: string): Promise<TimelineEvent[]> {
  const events = await tx
    .select()
    .from(caseTimelineEvents)
    .where(eq(caseTimelineEvents.ownerId, ownerId))
    .orderBy(asc(caseTimelineEvents.sortOrder), asc(caseTimelineEvents.createdAt));
  const links = events.length
    ? await tx
        .select({ eventId: caseTimelineEvidence.eventId, id: evidenceItems.id, code: evidenceItems.code, title: evidenceItems.title })
        .from(caseTimelineEvidence)
        // Inner join: evidence hidden by RLS drops out of view.
        .innerJoin(evidenceItems, eq(evidenceItems.id, caseTimelineEvidence.evidenceId))
        .where(inArray(caseTimelineEvidence.eventId, events.map((e) => e.id)))
        .orderBy(asc(evidenceItems.code))
    : [];
  return events.map((e) => ({
    id: e.id,
    whenLabel: e.whenLabel,
    title: e.title,
    details: e.details,
    evidence: links.filter((l) => l.eventId === e.id).map(({ id, code, title }) => ({ id, code, title })),
  }));
}

async function setTimelineEvidence(tx: Executor, ownerId: string, eventId: string, evidenceIds: string[]) {
  await tx.delete(caseTimelineEvidence).where(and(eq(caseTimelineEvidence.eventId, eventId), eq(caseTimelineEvidence.ownerId, ownerId)));
  const unique = [...new Set(evidenceIds)];
  if (unique.length) await tx.insert(caseTimelineEvidence).values(unique.map((evidenceId) => ({ eventId, evidenceId, ownerId })));
}

export async function createTimelineEvent(tx: Executor, ownerId: string, input: TimelineInput) {
  const [{ next }] = await tx
    .select({ next: sql<number>`coalesce(max(${caseTimelineEvents.sortOrder}), 0) + 1` })
    .from(caseTimelineEvents)
    .where(eq(caseTimelineEvents.ownerId, ownerId));
  const [row] = await tx
    .insert(caseTimelineEvents)
    .values({ ownerId, whenLabel: input.whenLabel, title: input.title, details: input.details, sortOrder: Number(next) })
    .returning({ id: caseTimelineEvents.id });
  await setTimelineEvidence(tx, ownerId, row.id, input.evidenceIds);
  return row.id;
}

export async function updateTimelineEvent(tx: Executor, ownerId: string, eventId: string, input: TimelineInput) {
  const [row] = await tx
    .update(caseTimelineEvents)
    .set({ whenLabel: input.whenLabel, title: input.title, details: input.details, updatedAt: new Date() })
    .where(and(eq(caseTimelineEvents.id, eventId), eq(caseTimelineEvents.ownerId, ownerId)))
    .returning({ id: caseTimelineEvents.id });
  if (!row) throw new Error("That event no longer exists.");
  await setTimelineEvidence(tx, ownerId, eventId, input.evidenceIds);
}

/** Attaches one document to an event (no-op if already attached). */
export async function attachTimelineEvidence(tx: Executor, ownerId: string, eventId: string, evidenceId: string) {
  const [event] = await tx.select({ id: caseTimelineEvents.id }).from(caseTimelineEvents).where(and(eq(caseTimelineEvents.id, eventId), eq(caseTimelineEvents.ownerId, ownerId)));
  if (!event) throw new Error("That event no longer exists.");
  const inserted = await tx.insert(caseTimelineEvidence).values({ eventId, evidenceId, ownerId }).onConflictDoNothing().returning({ eventId: caseTimelineEvidence.eventId });
  return inserted.length ? "added" : "exists";
}

export async function deleteTimelineEvent(tx: Executor, ownerId: string, eventId: string) {
  await tx.delete(caseTimelineEvents).where(and(eq(caseTimelineEvents.id, eventId), eq(caseTimelineEvents.ownerId, ownerId)));
}

/** Swaps an event with its neighbour. */
export async function moveTimelineEvent(tx: Executor, ownerId: string, eventId: string, direction: "up" | "down") {
  const events = await tx
    .select({ id: caseTimelineEvents.id })
    .from(caseTimelineEvents)
    .where(eq(caseTimelineEvents.ownerId, ownerId))
    .orderBy(asc(caseTimelineEvents.sortOrder), asc(caseTimelineEvents.createdAt));
  const i = events.findIndex((e) => e.id === eventId);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= events.length) return;
  [events[i], events[j]] = [events[j], events[i]];
  for (const [index, e] of events.entries()) {
    await tx.update(caseTimelineEvents).set({ sortOrder: index + 1 }).where(eq(caseTimelineEvents.id, e.id));
  }
}

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireParticipant } from "@/lib/auth/current-user";
import * as ws from "@/server/investigation";
import { asParticipant } from "@/server/participant";
import type { Executor } from "@/lib/db/driver";

export type ActionResult<T = undefined> = { ok: true; data?: T; message?: string } | { ok: false; error: string };

const id = z.string().uuid();
const folderName = z.string().trim().min(1, "Give the folder a name.").max(80, "Folder names are limited to 80 characters.");

async function run<T>(fn: (tx: Executor, ownerId: string) => Promise<T>): Promise<ActionResult<T>> {
  const user = await requireParticipant();
  try {
    const data = await asParticipant(user, (tx) => fn(tx, user.id));
    revalidatePath("/investigation");
    revalidatePath("/evidence/[code]", "page");
    return { ok: true, data };
  } catch (error) {
    if (error instanceof z.ZodError) return { ok: false, error: error.issues[0].message };
    console.error("[investigation]", error);
    const message = error instanceof Error && /row-level security|violates/i.test(error.message)
      ? "That item is not available."
      : error instanceof Error && error.message.length < 120 ? error.message : "Something went wrong. Please try again.";
    return { ok: false, error: message };
  }
}

export async function createFolderAction(name: string, parentId?: string | null) {
  return run((tx, owner) => ws.createFolder(tx, owner, folderName.parse(name), parentId ? id.parse(parentId) : null));
}
export async function renameFolderAction(folderId: string, name: string) {
  return run((tx, owner) => ws.renameFolder(tx, owner, id.parse(folderId), folderName.parse(name)));
}
export async function deleteFolderAction(folderId: string) {
  return run((tx, owner) => ws.deleteFolder(tx, owner, id.parse(folderId)));
}
export async function moveFolderAction(folderId: string, direction: "up" | "down") {
  return run((tx, owner) => ws.moveFolder(tx, owner, id.parse(folderId), z.enum(["up", "down"]).parse(direction)));
}
export async function nestFolderAction(folderId: string, parentId: string | null) {
  return run((tx, owner) => ws.setFolderParent(tx, owner, id.parse(folderId), parentId ? id.parse(parentId) : null));
}

export async function addEvidenceAction(folderId: string, evidenceId: string, cloneId?: string | null) {
  return run((tx, owner) => ws.addEvidenceToFolder(tx, owner, id.parse(folderId), id.parse(evidenceId), cloneId ? id.parse(cloneId) : null));
}
/** Add to Case File from the document viewer: into an existing folder, or a new one created on the spot. */
/** Saves a document to a folder, or to a new folder (optionally inside `parentId`) created on the spot. */
export async function addToCaseFileAction(evidenceId: string, target: { folderId?: string; newFolderName?: string; parentId?: string | null }) {
  return run(async (tx, owner) => {
    let folderId: string;
    if (target.folderId) {
      folderId = id.parse(target.folderId);
      if (!(await ws.ownsFolder(tx, owner, folderId))) throw new Error("That folder no longer exists.");
    } else {
      const parentId = target.parentId ? id.parse(target.parentId) : null;
      if (parentId && !(await ws.ownsFolder(tx, owner, parentId))) throw new Error("That folder no longer exists.");
      folderId = await ws.createFolder(tx, owner, folderName.parse(target.newFolderName ?? ""), parentId);
    }
    return { result: await ws.addEvidenceToFolder(tx, owner, folderId, id.parse(evidenceId)), folderId };
  });
}
export async function removeFolderItemAction(itemId: string) {
  return run((tx, owner) => ws.removeFolderItem(tx, owner, id.parse(itemId)));
}
export async function reorderFolderItemsAction(folderId: string, orderedIds: string[]) {
  return run((tx, owner) => ws.reorderFolderItems(tx, owner, id.parse(folderId), z.array(id).max(500).parse(orderedIds)));
}

export async function createCloneAction(evidenceId: string) {
  return run((tx, owner) => ws.createClone(tx, owner, id.parse(evidenceId)));
}
export async function deleteCloneAction(cloneId: string) {
  return run((tx, owner) => ws.deleteClone(tx, owner, id.parse(cloneId)));
}

const noteTitle = z.string().trim().min(1, "Give the note a title.").max(160);
export async function createNoteAction(folderId: string) {
  return run((tx, owner) => ws.createNote(tx, owner, id.parse(folderId)));
}
export async function updateNoteAction(noteId: string, patch: { title: string; body: string; linkedItemIds: string[] }) {
  return run((tx, owner) =>
    ws.updateNote(tx, owner, id.parse(noteId), {
      title: noteTitle.parse(patch.title),
      body: z.string().max(50000, "Notes are limited to 50,000 characters.").parse(patch.body),
      linkedItemIds: z.array(id).max(200).parse(patch.linkedItemIds),
    }),
  );
}
export async function deleteNoteAction(noteId: string) {
  return run((tx, owner) => ws.deleteNote(tx, owner, id.parse(noteId)));
}

const timelineInput = z.object({
  whenLabel: z.string().trim().max(80, "Keep the time short (80 characters)."),
  title: z.string().trim().min(1, "Give the event a title.").max(160),
  details: z.string().trim().max(5000),
  evidenceIds: z.array(id).max(50),
});
export async function createTimelineEventAction(input: { whenLabel: string; title: string; details: string; evidenceIds: string[] }) {
  return run((tx, owner) => ws.createTimelineEvent(tx, owner, timelineInput.parse(input)));
}
export async function updateTimelineEventAction(eventId: string, input: { whenLabel: string; title: string; details: string; evidenceIds: string[] }) {
  return run((tx, owner) => ws.updateTimelineEvent(tx, owner, id.parse(eventId), timelineInput.parse(input)));
}
export async function attachTimelineEvidenceAction(eventId: string, evidenceId: string) {
  return run((tx, owner) => ws.attachTimelineEvidence(tx, owner, id.parse(eventId), id.parse(evidenceId)));
}
export async function deleteTimelineEventAction(eventId: string) {
  return run((tx, owner) => ws.deleteTimelineEvent(tx, owner, id.parse(eventId)));
}
export async function moveTimelineEventAction(eventId: string, direction: "up" | "down") {
  return run((tx, owner) => ws.moveTimelineEvent(tx, owner, id.parse(eventId), z.enum(["up", "down"]).parse(direction)));
}

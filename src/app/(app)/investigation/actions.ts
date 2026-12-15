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
    revalidatePath("/timeline");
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
export async function reorderFoldersAction(parentId: string | null, orderedIds: string[]) {
  return run((tx, owner) => ws.reorderFolders(tx, owner, parentId ? id.parse(parentId) : null, z.array(id).max(500).parse(orderedIds)));
}
export async function nestFolderAction(folderId: string, parentId: string | null) {
  return run((tx, owner) => ws.setFolderParent(tx, owner, id.parse(folderId), parentId ? id.parse(parentId) : null));
}

export async function addEvidenceAction(folderId: string, evidenceId: string) {
  return run((tx, owner) => ws.addEvidenceToFolder(tx, owner, id.parse(folderId), id.parse(evidenceId)));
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

const noteTitle = z.string().trim().min(1, "Give the note a title.").max(160);
const noteBody = z.string().max(50000, "Notes are limited to 50,000 characters.");
/** With `patch` (the composer), the note is created with its content; nothing blank is ever stored. */
export async function createNoteAction(folderId: string, patch?: { title: string; body: string; linkedItemIds: string[] }) {
  return run((tx, owner) => {
    if (!patch) return ws.createNote(tx, owner, id.parse(folderId));
    const body = noteBody.parse(patch.body);
    const title = noteTitle.parse(patch.title);
    if (!body.trim() && title === "Untitled note") throw new Error("Write something first.");
    return ws.createNote(tx, owner, id.parse(folderId), title, { body, linkedItemIds: z.array(id).max(200).parse(patch.linkedItemIds) });
  });
}
export async function updateNoteAction(noteId: string, patch: { title: string; body: string; linkedItemIds: string[] }) {
  return run((tx, owner) =>
    ws.updateNote(tx, owner, id.parse(noteId), {
      title: noteTitle.parse(patch.title),
      body: noteBody.parse(patch.body),
      linkedItemIds: z.array(id).max(200).parse(patch.linkedItemIds),
    }),
  );
}
export async function deleteNoteAction(noteId: string) {
  return run((tx, owner) => ws.deleteNote(tx, owner, id.parse(noteId)));
}

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date.").refine((d) => !Number.isNaN(Date.parse(d)), "Choose a valid date.");
const timelineInput = z
  .object({
    datePrecision: z.enum(["day", "month", "year", "none"]),
    date: isoDate.nullable(),
    timeOfDay: z.enum(["morning", "afternoon", "evening", "night"]).nullable(),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Choose a valid time.").nullable(),
    title: z.string().trim().min(1, "Give the event a title.").max(160),
    details: z.string().trim().max(5000),
    evidenceIds: z.array(id).max(50),
  })
  .refine((v) => v.datePrecision === "none" || v.date !== null, { message: "Choose when it happened, or pick Unknown." });
type TimelineFields = z.input<typeof timelineInput>;

export async function createTimelineEventAction(input: TimelineFields) {
  return run((tx, owner) => ws.createTimelineEvent(tx, owner, timelineInput.parse(input)));
}
export async function updateTimelineEventAction(eventId: string, input: TimelineFields) {
  return run((tx, owner) => ws.updateTimelineEvent(tx, owner, id.parse(eventId), timelineInput.parse(input)));
}
export async function attachTimelineEvidenceAction(eventId: string, evidenceId: string) {
  return run((tx, owner) => ws.attachTimelineEvidence(tx, owner, id.parse(eventId), id.parse(evidenceId)));
}
export async function deleteTimelineEventAction(eventId: string) {
  return run((tx, owner) => ws.deleteTimelineEvent(tx, owner, id.parse(eventId)));
}

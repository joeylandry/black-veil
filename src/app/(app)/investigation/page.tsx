import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DocThumb } from "@/components/documents/doc-thumb";
import { EVENT } from "@/content/batch-01/documents";
import { applyCanonDeep } from "@/content/canon";
import { requireParticipant } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db/client";
import { getCanon, listReleasedEvidence } from "@/server/evidence";
import { listFolderItems, listFolders, listNotes, listTimeline } from "@/server/investigation";
import { asParticipant } from "@/server/participant";
import { Timeline } from "./timeline";
import { Workspace } from "./workspace";

export const metadata: Metadata = { title: "My Investigation" };

/** The night of the masquerade (from the Batch 01 content) as YYYY-MM-DD: the default day for new timeline events. */
function eventDateIso() {
  const d = new Date(`${EVENT.eventDate} 12:00 UTC`);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
}

export default async function InvestigationPage({ searchParams }: PageProps<"/investigation">) {
  const user = await requireParticipant();
  const params = await searchParams;
  const requested = typeof params.folder === "string" ? params.folder : undefined;
  const canon = await getCanon(await getDb());

  const data = await asParticipant(user, async (tx) => {
    const folders = await listFolders(tx, user.id);
    const selected = folders.find((f) => f.id === requested) ?? folders.find((f) => !f.parentId) ?? folders[0] ?? null;
    return {
      folders,
      selected,
      items: selected ? await listFolderItems(tx, user.id, selected.id) : [],
      notes: selected ? await listNotes(tx, user.id, selected.id) : [],
      evidence: await listReleasedEvidence(tx, { sort: "released" }),
      timeline: await listTimeline(tx, user.id),
    };
  });

  // Thumbnails are the real documents, rendered here on the server and handed to the client as markup.
  const large: Record<string, ReactNode> = {};
  const small: Record<string, ReactNode> = {};
  for (const e of data.evidence) {
    const doc = { ...e, content: applyCanonDeep(e.content, canon) };
    small[e.id] = <DocThumb width={58} doc={doc} />;
    large[e.id] = <DocThumb width={118} doc={doc} />;
  }

  return (
    <div className="content">
      <header className="banner">
        <div>
          <h1 className="page-title">My Investigation</h1>
          <p className="page-lede">Organize evidence, take notes, and develop your theory. Your workspace is private to you.</p>
        </div>
      </header>
      <Workspace
        folders={data.folders}
        selectedId={data.selected?.id ?? null}
        items={data.items.map((i) => ({ id: i.id, evidenceId: i.evidenceId, code: i.code, title: i.title, docType: i.docType, batchNumber: i.batchNumber }))}
        notes={data.notes.map((n) => ({ ...n, updatedAt: n.updatedAt.toISOString() }))}
        evidence={data.evidence.map((e) => ({ id: e.id, code: e.code, title: e.title, docType: e.docType, batchNumber: e.batchNumber }))}
        thumbs={large}
        smallThumbs={small}
        initialTab={params.tab === "notes" ? "notes" : "evidence"}
        initialNoteId={typeof params.note === "string" && data.notes.some((n) => n.id === params.note) ? params.note : null}
      />
      <Timeline
        events={data.timeline}
        evidence={data.evidence.map((e) => ({ id: e.id, code: e.code, title: e.title }))}
        defaultDate={data.evidence.length ? eventDateIso() : ""}
      />
    </div>
  );
}

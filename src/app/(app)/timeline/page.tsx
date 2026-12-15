import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DocThumb } from "@/components/documents/doc-thumb";
import { EVENT } from "@/content/batch-01/documents";
import { applyCanonDeep } from "@/content/canon";
import { requireParticipant } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db/client";
import { getCanon, listReleasedEvidence } from "@/server/evidence";
import { listTimeline } from "@/server/investigation";
import { asParticipant } from "@/server/participant";
import { Timeline } from "../investigation/timeline";
import { EvidenceTray } from "../investigation/workspace";

export const metadata: Metadata = { title: "My Timeline" };

/** The night of the masquerade (from the Batch 01 content) as YYYY-MM-DD: the default day for new timeline events. */
function eventDateIso() {
  const d = new Date(`${EVENT.eventDate} 12:00 UTC`);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
}

/** My Timeline: the participant's private sequence of events, beside the released documents to drag onto them. */
export default async function TimelinePage() {
  const user = await requireParticipant();
  const canon = await getCanon(await getDb());
  const data = await asParticipant(user, async (tx) => ({
    evidence: await listReleasedEvidence(tx, { sort: "released" }),
    timeline: await listTimeline(tx, user.id),
  }));

  const thumbs: Record<string, ReactNode> = {};
  for (const e of data.evidence) thumbs[e.id] = <DocThumb width={58} doc={{ ...e, content: applyCanonDeep(e.content, canon) }} />;

  return (
    <div className="content">
      <header className="banner">
        <div>
          <h1 className="page-title">My Timeline</h1>
          <p className="page-lede">Piece together what happened, in order. Your timeline is private to you.</p>
        </div>
      </header>
      <div className="timeline-layout">
        <Timeline
          events={data.timeline}
          evidence={data.evidence.map((e) => ({ id: e.id, code: e.code, title: e.title }))}
          defaultDate={data.evidence.length ? eventDateIso() : ""}
        />
        <EvidenceTray
          title="Evidence"
          target="Drag a document onto an event to attach it."
          evidence={data.evidence.map((e) => ({ id: e.id, code: e.code, title: e.title, docType: e.docType, batchNumber: e.batchNumber }))}
          thumbs={thumbs}
        />
      </div>
    </div>
  );
}

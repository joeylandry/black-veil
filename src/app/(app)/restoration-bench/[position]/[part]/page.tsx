import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SimulationResults } from "@/components/sim/results";
import type { SandboxMeta } from "@/components/sim/shared";
import { SimulationWorkspace } from "@/components/sim/workspace";
import { requireParticipant } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db/client";
import { trackLabel } from "@/lib/tracks";
import {
  activeBonusPct,
  activityIdForKey,
  criteriaWithReview,
  getAccess,
  getSubmission,
  getWorkspace,
  regionProgressForStage,
} from "@/server/simulations";
import { SANDBOXES } from "@/simulations/data/sandboxes";
import { stageContent } from "@/simulations/registry";
import type { ActivityContent, Answers } from "@/simulations/types";

function find(position: string, part: string) {
  const stage = stageContent(Number(position));
  return stage?.activities.find((a) => a.part === part) ?? null;
}

export async function generateMetadata({ params }: PageProps<"/restoration-bench/[position]/[part]">): Promise<Metadata> {
  const { position, part } = await params;
  return { title: find(position, part)?.title ?? "Restoration Bench" };
}

/** Table descriptions for the SQL sandboxes this activity uses (never the data or its loader). */
function sandboxMeta(content: ActivityContent): SandboxMeta {
  const ids = new Set<string>();
  for (const t of content.tasks) if (t.kind === "sql") ids.add(t.sandbox);
  for (const r of content.resources) if (r.kind === "schema") ids.add(r.sandbox);
  return Object.fromEntries([...ids].filter((id) => SANDBOXES[id]).map((id) => [id, { title: SANDBOXES[id].title, tables: SANDBOXES[id].tables }]));
}

export default async function SimulationPage({ params, searchParams }: PageProps<"/restoration-bench/[position]/[part]">) {
  const user = await requireParticipant();
  const { position, part } = await params;
  const { view } = await searchParams;
  const content = find(position, part);
  if (!content) notFound();
  const db = await getDb();
  const activityId = await activityIdForKey(db, content.key);
  if (!activityId) notFound();
  const access = await getAccess(db, user, activityId);
  const backHref = `/restoration-bench?stage=${content.stage}`;
  const base = `/restoration-bench/${position}/${part}`;

  if (access.state === "locked") {
    return (
      <div className="content">
        <section className="panel panel-pad sim-locked">
          <p className="eyebrow">Restoration {stageContent(content.stage)?.numeral}</p>
          <h1 className="page-title">{content.title}</h1>
          <p className="notice">{access.reason}</p>
          <Link className="btn btn-sm" href={backHref}>Back to the bench</Link>
        </section>
      </div>
    );
  }

  const submission = await getSubmission(db, user.id, activityId);
  if (submission && view !== "work") {
    const stage = stageContent(content.stage)!;
    let otherTrack: { href: string; label: string; locked: boolean } | null = null;
    if (access.role === "primary" && content.track && content.track === user.track) {
      const other = stage.activities.find((a) => a.track && a.track !== user.track && a.part !== "core");
      const otherId = other ? await activityIdForKey(db, other.key) : null;
      if (other && otherId) {
        const a = await getAccess(db, user, otherId);
        const done = await getSubmission(db, user.id, otherId);
        if (a.state === "open" && !done) otherTrack = { href: `/restoration-bench/${position}/${other.part}`, label: trackLabel(other.track) ?? other.part, locked: false };
      }
    }
    return (
      <div className="content">
        <SimulationResults
          content={content}
          role={submission.role}
          criteria={criteriaWithReview(submission)}
          autoPoints={Number(submission.autoPoints)}
          autoMax={Number(submission.autoMax)}
          reviewPoints={submission.reviewPoints === null ? null : Number(submission.reviewPoints)}
          reviewMax={Number(submission.reviewMax)}
          reviewStatus={submission.reviewStatus}
          reviewComment={submission.review?.comment ?? null}
          activityPoints={access.points}
          bonusPct={await activeBonusPct(db)}
          submittedAt={submission.submittedAt}
          progress={submission.role === "primary" ? await regionProgressForStage(db, access.stageId, user.regionId) : null}
          otherTrack={otherTrack}
          workHref={`${base}?view=work`}
          backHref={backHref}
        />
      </div>
    );
  }

  const workspace = submission ? null : await getWorkspace(db, user.id, activityId);
  const readOnly = !!submission || access.state !== "open";
  const saved = submission
    ? { answers: submission.answers as Answers, revision: 0 }
    : workspace
      ? { answers: workspace.state.answers, ui: workspace.state.ui, revision: workspace.revision }
      : null;

  return (
    <div className="content">
      <SimulationWorkspace
        activityId={activityId}
        content={content}
        role={access.role}
        trackLabel={content.track ? `${trackLabel(content.track)} track` : null}
        saved={saved}
        sandboxes={sandboxMeta(content)}
        readOnly={readOnly}
        readOnlyReason={submission ? "This is the work you submitted. It can no longer be changed." : access.reason}
        backHref={submission ? base : backHref}
        backLabel={submission ? "Back to your result" : undefined}
      />
    </div>
  );
}

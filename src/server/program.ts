import { and, asc, eq, sql } from "drizzle-orm";
import type { Executor } from "@/lib/db/driver";
import {
  evidenceBatches,
  programStages,
  regionalEvidenceReleases,
  restorationActivities,
  restorationCompletions,
} from "@/lib/db/schema";

export type ParticipantStageState = "complete" | "in_progress" | "not_started";
export type StageView = {
  id: string;
  position: number;
  title: string;
  description: string | null;
  status: "queued" | "active" | "closed";
  contentPending: boolean;
  activities: { id: string; title: string; description: string | null; launchUrl: string | null; isRequired: boolean; done: boolean }[];
  requiredCount: number;
  completedCount: number;
  /** Share of this stage's required activities the participant has completed; null when no activities are configured. */
  pct: number | null;
  mine: ParticipantStageState;
  /** Participant-facing state label, e.g. "In progress", "Up next", "Queued", "Restored". */
  label: string;
  isCurrent: boolean;
};

/** Must run inside withParticipant: selects only the columns granted to bv_participant. */
export async function getStagesForParticipant(tx: Executor, userId: string): Promise<StageView[]> {
  const stages = await tx
    .select({
      id: programStages.id,
      position: programStages.position,
      title: programStages.title,
      description: programStages.description,
      status: programStages.status,
      contentStatus: programStages.contentStatus,
    })
    .from(programStages)
    .orderBy(asc(programStages.position));
  const activities = await tx
    .select({
      id: restorationActivities.id,
      stageId: restorationActivities.stageId,
      title: restorationActivities.title,
      description: restorationActivities.description,
      launchUrl: restorationActivities.launchUrl,
      isRequired: restorationActivities.isRequired,
    })
    .from(restorationActivities)
    .orderBy(asc(restorationActivities.sortOrder), asc(restorationActivities.title));
  const done = new Set(
    (
      await tx
        .select({ activityId: restorationCompletions.activityId })
        .from(restorationCompletions)
        .where(eq(restorationCompletions.profileId, userId))
    ).map((r) => r.activityId),
  );

  const current = stages.find((s) => s.status === "active") ?? null;
  const nextQueued = stages.find((s) => s.status === "queued" && (!current || s.position > current.position));

  return stages.map((s) => {
    const acts = activities.filter((a) => a.stageId === s.id).map((a) => ({ ...a, done: done.has(a.id) }));
    const required = acts.filter((a) => a.isRequired);
    const completedCount = required.filter((a) => a.done).length;
    const pct = required.length ? Math.round((completedCount / required.length) * 100) : null;
    const mine: ParticipantStageState =
      required.length && completedCount === required.length ? "complete" : acts.some((a) => a.done) ? "in_progress" : "not_started";
    let label: string;
    if (s.status === "active") label = mine === "complete" ? "Complete" : mine === "in_progress" ? "In progress" : "Not started";
    else if (s.status === "closed") label = mine === "complete" ? "Restored" : "Closed";
    else label = s.id === nextQueued?.id ? "Up next" : "Queued";
    return {
      id: s.id,
      position: s.position,
      title: s.title,
      description: s.description,
      status: s.status,
      contentPending: s.contentStatus === "pending",
      // eslint-disable-next-line @typescript-eslint/no-unused-vars -- drop stageId from the view model
      activities: acts.map(({ stageId: _s, ...a }) => a),
      requiredCount: required.length,
      completedCount,
      pct,
      mine,
      label,
      isCurrent: s.id === current?.id,
    };
  });
}

/**
 * Archive Restoration (Home): evidence batches released to the participant's office out of all configured
 * batches. One definition, regional, backed only by release records.
 */
export async function getArchiveRestoration(tx: Executor) {
  const [{ total }] = await tx.select({ total: sql<number>`count(*)::int` }).from(evidenceBatches);
  const [{ released }] = await tx
    .select({ released: sql<number>`count(*)::int` })
    .from(regionalEvidenceReleases)
    .where(and(eq(regionalEvidenceReleases.status, "released"), eq(regionalEvidenceReleases.regionId, sql`app_user_region()`)));
  return { released: Number(released), total: Number(total), pct: total ? Math.round((Number(released) / Number(total)) * 100) : 0 };
}

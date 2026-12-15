import { asc, eq } from "drizzle-orm";
import { activityContent } from "@/simulations/registry";
import type { Executor } from "@/lib/db/driver";
import {
  programStages,
  restorationActivities,
  restorationCompletions,
  type Track,
} from "@/lib/db/schema";

export type ParticipantStageState = "complete" | "in_progress" | "not_started";
export type ActivityView = {
  id: string;
  title: string;
  description: string | null;
  launchUrl: string | null;
  isRequired: boolean;
  /** The track this activity is for; null means both tracks. */
  track: Track | null;
  done: boolean;
  /** Built-in simulation: where it opens on the Restoration Bench. Null for externally hosted activities. */
  href: string | null;
  minutes: number | null;
};
export type StageView = {
  id: string;
  position: number;
  title: string;
  description: string | null;
  status: "queued" | "active" | "closed";
  contentPending: boolean;
  /** Every activity in the stage, for both tracks. */
  activities: ActivityView[];
  /** Restorations IV–VII: a separate simulation per track, shown on two tabs. */
  trackSplit: boolean;
  /** The participant's own track (null for accounts without one). */
  myTrack: Track | null;
  requiredCount: number;
  completedCount: number;
  /** Share of the required activities that apply to the participant (shared + own track) they have completed; null when none are configured. */
  pct: number | null;
  mine: ParticipantStageState;
  /** Participant-facing state label, e.g. "In progress", "Up next", "Queued", "Complete". */
  label: string;
  isCurrent: boolean;
};

/** Must run inside withParticipant: selects only the columns granted to bv_participant. */
export async function getStagesForParticipant(tx: Executor, userId: string, myTrack: Track | null): Promise<StageView[]> {
  const stages = await tx
    .select({
      id: programStages.id,
      position: programStages.position,
      title: programStages.title,
      description: programStages.description,
      status: programStages.status,
      contentStatus: programStages.contentStatus,
      trackSplit: programStages.trackSplit,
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
      track: restorationActivities.track,
      simulationKey: restorationActivities.simulationKey,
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

  const lastOpen = stages.filter((s) => s.status === "active").at(-1) ?? null;
  const nextQueued = stages.find((s) => s.status === "queued" && (!lastOpen || s.position > lastOpen.position));

  const views = stages.map((s) => {
    const acts = activities
      .filter((a) => a.stageId === s.id)
      .map(({ simulationKey, ...a }) => {
        const sim = activityContent(simulationKey);
        return { ...a, done: done.has(a.id), href: sim ? `/restoration-bench/${s.position}/${sim.part}` : null, minutes: sim?.minutes ?? null };
      });
    // Progress counts the shared activities and the participant's own track; the other track's are extra.
    const required = acts.filter((a) => a.isRequired && (a.track === null || a.track === myTrack));
    const completedCount = required.filter((a) => a.done).length;
    const pct = required.length ? Math.round((completedCount / required.length) * 100) : null;
    const mine: ParticipantStageState =
      required.length && completedCount === required.length ? "complete" : acts.some((a) => a.done) ? "in_progress" : "not_started";
    let label: string;
    if (s.status === "active") label = mine === "complete" ? "Complete" : mine === "in_progress" ? "In progress" : "Not started";
    else if (s.status === "closed") label = "Complete"; // the week is over: a closed restoration reads Complete
    else label = s.id === nextQueued?.id ? "Up next" : "Queued";
    return {
      id: s.id,
      position: s.position,
      title: s.title,
      description: s.description,
      status: s.status,
      contentPending: s.contentStatus === "pending",
      trackSplit: s.trackSplit,
      myTrack,
      // eslint-disable-next-line @typescript-eslint/no-unused-vars -- drop stageId from the view model
      activities: acts.map(({ stageId: _s, ...a }) => a),
      requiredCount: required.length,
      completedCount,
      pct,
      mine,
      label,
      isCurrent: false,
    };
  });
  // More than one stage can be open at once: the current one is the first open stage this participant has not
  // finished, or the first open stage when they have finished them all.
  const open = views.filter((v) => v.status === "active");
  const current = open.find((v) => v.mine !== "complete") ?? open[0];
  if (current) current.isCurrent = true;
  return views;
}

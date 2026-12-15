import { STAGE_1 } from "./content/s1-archive-access";
import { STAGE_2 } from "./content/s2-trading-data";
import { STAGE_3 } from "./content/s3-trading-workflow";
import { STAGE_4 } from "./content/s4-architecture";
import { STAGE_5 } from "./content/s5-trade-experience";
import { STAGE_6 } from "./content/s6-identity-integration";
import { STAGE_7 } from "./content/s7-pattern";
import { STAGE_8 } from "./content/s8-event-quality";
import type { ActivityContent, StageContent } from "./types";

/** The eight Restoration Bench simulations, in program order (Restoration I–VIII). */
export const STAGES: StageContent[] = [STAGE_1, STAGE_2, STAGE_3, STAGE_4, STAGE_5, STAGE_6, STAGE_7, STAGE_8];

export const ACTIVITIES: Record<string, ActivityContent> = Object.fromEntries(STAGES.flatMap((s) => s.activities.map((a) => [a.key, a])));

export function stageContent(position: number): StageContent | undefined {
  return STAGES.find((s) => s.position === position);
}

export function activityContent(key: string | null | undefined): ActivityContent | undefined {
  return key ? ACTIVITIES[key] : undefined;
}

/** Total review (rubric) points available in an activity. */
export function reviewMax(a: ActivityContent) {
  return a.tasks.reduce((s, t) => s + (t.review?.max ?? 0), 0);
}

/** Total automatically assessed points in an activity. */
export function autoMax(a: ActivityContent) {
  return a.tasks.reduce((s, t) => s + t.points, 0);
}

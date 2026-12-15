import "server-only";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import type { Executor } from "@/lib/db/driver";
import { rowsOf } from "@/lib/db/driver";
import {
  profiles,
  programStages,
  regions,
  restorationActivities,
  restorationAttempts,
  simulationSubmissions,
  type Track,
} from "@/lib/db/schema";
import { activityContent } from "@/simulations/registry";

/**
 * Game Master views of the simulations. Everything here runs as bv_game_master: submissions (final work) are
 * readable, in-progress drafts are not (column grants hide workspace state).
 */

export type ActivityRow = {
  id: string;
  key: string;
  stagePosition: number;
  stageTitle: string;
  stageStatus: string;
  title: string;
  track: Track | null;
  points: number | null;
  minutes: number | null;
};

export async function simulationActivities(tx: Executor): Promise<ActivityRow[]> {
  const rows = await tx
    .select({
      id: restorationActivities.id,
      key: restorationActivities.simulationKey,
      stagePosition: programStages.position,
      stageTitle: programStages.title,
      stageStatus: programStages.status,
      title: restorationActivities.title,
      track: restorationActivities.track,
      points: restorationActivities.points,
    })
    .from(restorationActivities)
    .innerJoin(programStages, eq(programStages.id, restorationActivities.stageId))
    .where(sql`${restorationActivities.simulationKey} is not null`)
    .orderBy(asc(programStages.position), asc(restorationActivities.sortOrder));
  return rows.map((r) => ({ ...r, key: r.key!, points: r.points === null ? null : Number(r.points), minutes: activityContent(r.key)?.minutes ?? null }));
}

export type CompletionCell = { primary: number; secondary: number; eligible: number };

/**
 * Submissions per activity and office, split by primary work and optional secondary (bonus) work.
 * `eligible` counts active participants in the office who have the activity as primary work.
 */
export async function simulationProgress(tx: Executor) {
  const activityRows = await simulationActivities(tx);
  const regionRows = await tx.select({ id: regions.id, label: regions.label }).from(regions).orderBy(asc(regions.sortOrder));
  const counts = rowsOf<{ activity_id: string; region_id: string; role: "primary" | "secondary"; n: number; avg: number | null; pending: number }>(
    await tx.execute(sql`
      select s.activity_id, p.region_id, s.role, count(*)::int as n,
             avg(case when s.auto_max + s.review_max > 0
                      then (s.auto_points + coalesce(s.review_points, 0)) / (s.auto_max + s.review_max) end)::float as avg,
             count(*) filter (where s.review_status = 'pending')::int as pending
      from simulation_submissions s
      join profiles p on p.id = s.profile_id
      where p.region_id is not null
      group by s.activity_id, p.region_id, s.role`),
  );
  const roster = rowsOf<{ region_id: string; track: Track | null; n: number }>(
    await tx.execute(sql`
      select p.region_id, p.track, count(*)::int as n
      from profiles p
      where p.status = 'active' and p.region_id is not null
        and not exists (select 1 from user_roles r where r.profile_id = p.id)
      group by p.region_id, p.track`),
  );
  const eligible = (regionId: string, track: Track | null) =>
    roster.filter((r) => r.region_id === regionId && (track === null || r.track === track)).reduce((n, r) => n + Number(r.n), 0);

  const cells: Record<string, Record<string, CompletionCell>> = {};
  const totals: Record<string, { primary: number; secondary: number; eligible: number; avg: number | null; pending: number }> = {};
  for (const a of activityRows) {
    cells[a.id] = {};
    let sum = 0;
    let n = 0;
    let pending = 0;
    let p = 0;
    let s = 0;
    let e = 0;
    for (const r of regionRows) {
      const prim = counts.find((c) => c.activity_id === a.id && c.region_id === r.id && c.role === "primary");
      const sec = counts.find((c) => c.activity_id === a.id && c.region_id === r.id && c.role === "secondary");
      const cell = { primary: Number(prim?.n ?? 0), secondary: Number(sec?.n ?? 0), eligible: eligible(r.id, a.track) };
      cells[a.id][r.id] = cell;
      p += cell.primary;
      s += cell.secondary;
      e += cell.eligible;
      for (const c of [prim, sec]) {
        if (!c) continue;
        if (c.avg !== null) {
          sum += Number(c.avg) * Number(c.n);
          n += Number(c.n);
        }
        pending += Number(c.pending);
      }
    }
    totals[a.id] = { primary: p, secondary: s, eligible: e, avg: n ? sum / n : null, pending };
  }
  return { activities: activityRows, regions: regionRows, cells, totals };
}

export type QueueRow = {
  activityId: string;
  profileId: string;
  activityTitle: string;
  stagePosition: number;
  track: Track | null;
  participant: string;
  email: string;
  regionId: string | null;
  role: "primary" | "secondary";
  reviewStatus: "not_required" | "pending" | "reviewed";
  autoPoints: number;
  autoMax: number;
  reviewPoints: number | null;
  reviewMax: number;
  submittedAt: Date;
};

export async function listSubmissions(tx: Executor, filter: { status?: string; activityId?: string; regionId?: string; limit?: number }) {
  const conds = [];
  if (filter.status === "pending" || filter.status === "reviewed" || filter.status === "not_required") conds.push(eq(simulationSubmissions.reviewStatus, filter.status));
  if (filter.activityId) conds.push(eq(simulationSubmissions.activityId, filter.activityId));
  if (filter.regionId) conds.push(eq(profiles.regionId, filter.regionId));
  const rows = await tx
    .select({
      activityId: simulationSubmissions.activityId,
      profileId: simulationSubmissions.profileId,
      activityTitle: restorationActivities.title,
      stagePosition: programStages.position,
      track: restorationActivities.track,
      participant: profiles.fullName,
      email: profiles.email,
      regionId: profiles.regionId,
      role: simulationSubmissions.role,
      reviewStatus: simulationSubmissions.reviewStatus,
      autoPoints: simulationSubmissions.autoPoints,
      autoMax: simulationSubmissions.autoMax,
      reviewPoints: simulationSubmissions.reviewPoints,
      reviewMax: simulationSubmissions.reviewMax,
      submittedAt: simulationSubmissions.submittedAt,
    })
    .from(simulationSubmissions)
    .innerJoin(profiles, eq(profiles.id, simulationSubmissions.profileId))
    .innerJoin(restorationActivities, eq(restorationActivities.id, simulationSubmissions.activityId))
    .innerJoin(programStages, eq(programStages.id, restorationActivities.stageId))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(filter.status === "pending" ? asc(simulationSubmissions.submittedAt) : desc(simulationSubmissions.submittedAt))
    .limit(filter.limit ?? 200);
  return rows.map((r) => ({
    ...r,
    autoPoints: Number(r.autoPoints),
    autoMax: Number(r.autoMax),
    reviewPoints: r.reviewPoints === null ? null : Number(r.reviewPoints),
    reviewMax: Number(r.reviewMax),
  })) as QueueRow[];
}

export async function submissionDetail(tx: Executor, activityId: string, profileId: string) {
  const [row] = await tx
    .select({ s: simulationSubmissions, key: restorationActivities.simulationKey, activityTitle: restorationActivities.title, points: restorationActivities.points, participant: profiles.fullName, email: profiles.email, regionId: profiles.regionId, track: profiles.track })
    .from(simulationSubmissions)
    .innerJoin(profiles, eq(profiles.id, simulationSubmissions.profileId))
    .innerJoin(restorationActivities, eq(restorationActivities.id, simulationSubmissions.activityId))
    .where(and(eq(simulationSubmissions.activityId, activityId), eq(simulationSubmissions.profileId, profileId)));
  if (!row) return null;
  const attempts = await tx
    .select({ status: restorationAttempts.status, score: restorationAttempts.score, details: restorationAttempts.details, createdAt: restorationAttempts.createdAt })
    .from(restorationAttempts)
    .where(and(eq(restorationAttempts.activityId, activityId), eq(restorationAttempts.profileId, profileId)))
    .orderBy(desc(restorationAttempts.createdAt));
  return { ...row, content: activityContent(row.key), attempts };
}

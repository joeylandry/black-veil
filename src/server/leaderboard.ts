import { and, asc, eq, isNull, ne, sql } from "drizzle-orm";
import type { AppDb } from "@/lib/db/driver";
import { individualScoreSummaries, profiles, regionalScoreSummaries, regions, scoreConfigurations, userRoles } from "@/lib/db/schema";

/**
 * Leaderboards are derived entirely from the single active scoring configuration. Nothing here assigns
 * points: score events are recorded by Game Masters (or by completions, once a configuration gives
 * activities point values). With no active configuration every caller gets `pending: true` and the UI
 * shows "Scoring configuration pending" instead of any number.
 *
 * Ranking: standard competition ranking on points (equal points share a rank). No tie-break is applied
 * because none has been approved; within a tie, rows are listed alphabetically for display only.
 */

export type RegionStanding = { regionId: string; label: string; participants: number; value: number; rank: number };
export type LeaderRow = { profileId: string; displayName: string; regionId: string; regionLabel: string; points: number; bonusPoints: number; rank: number; isMe: boolean };

export type Leaderboards =
  | { pending: true; regions: { regionId: string; label: string; participants: number }[] }
  | {
      pending: false;
      configName: string;
      metric: "total_points" | "average_points";
      standings: RegionStanding[];
      leader: { kind: "single"; standing: RegionStanding; leadOverSecond: number | null } | { kind: "tied"; standings: RegionStanding[] } | { kind: "none" };
    };

/** "Joey T. Landry" → "J. Landry". Only this short form is shown to other participants. */
export function displayName(fullName: string) {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Investigator";
  if (parts.length === 1) return parts[0];
  return `${parts[0][0].toUpperCase()}. ${parts[parts.length - 1]}`;
}

function rankBy<T>(rows: T[], value: (r: T) => number, name: (r: T) => string): (T & { rank: number })[] {
  const sorted = [...rows].sort((a, b) => value(b) - value(a) || name(a).localeCompare(name(b)));
  let rank = 0;
  let prev: number | null = null;
  return sorted.map((r, i) => {
    if (prev === null || value(r) !== prev) rank = i + 1;
    prev = value(r);
    return { ...r, rank };
  });
}

async function activeConfig(db: AppDb) {
  const [config] = await db.select().from(scoreConfigurations).where(eq(scoreConfigurations.status, "active")).limit(1);
  return config ?? null;
}

export async function getRegionalStandings(db: AppDb): Promise<Leaderboards> {
  const config = await activeConfig(db);
  if (!config) {
    const rows = await db
      .select({
        regionId: regions.id,
        label: regions.label,
        participants: sql<number>`(select count(*)::int from profiles p where p.region_id = "regions"."id" and p.status = 'active'
          and not exists (select 1 from user_roles ur where ur.profile_id = p.id))`,
      })
      .from(regions)
      .orderBy(asc(regions.sortOrder));
    return { pending: true, regions: rows.map((r) => ({ ...r, participants: Number(r.participants) })) };
  }

  const rows = await db
    .select({
      regionId: regions.id,
      label: regions.label,
      participants: regionalScoreSummaries.participants,
      totalPoints: regionalScoreSummaries.totalPoints,
      averagePoints: regionalScoreSummaries.averagePoints,
    })
    .from(regionalScoreSummaries)
    .innerJoin(regions, eq(regions.id, regionalScoreSummaries.regionId));

  const metric = config.regionalMetric;
  const standings = rankBy(
    rows.map((r) => ({
      regionId: r.regionId,
      label: r.label,
      participants: Number(r.participants),
      value: Number(metric === "average_points" ? r.averagePoints : r.totalPoints),
    })),
    (r) => r.value,
    (r) => r.label,
  );

  const top = standings.filter((s) => s.rank === 1);
  let leader: Extract<Leaderboards, { pending: false }>["leader"];
  if (!standings.length || standings[0].value <= 0) leader = { kind: "none" };
  else if (top.length > 1) leader = { kind: "tied", standings: top };
  else leader = { kind: "single", standing: top[0], leadOverSecond: standings[1] ? standings[0].value - standings[1].value : null };

  return { pending: false, configName: config.name, metric, standings, leader };
}

export async function getIndividualLeaderboard(db: AppDb, opts: { meId: string; regionId: string | null; scope: "region" | "global" }) {
  const config = await activeConfig(db);
  if (!config) return { pending: true as const, rows: [] as LeaderRow[] };

  const rows = await db
    .select({
      profileId: individualScoreSummaries.profileId,
      fullName: profiles.fullName,
      regionId: individualScoreSummaries.regionId,
      regionLabel: regions.label,
      points: individualScoreSummaries.points,
      bonusPoints: individualScoreSummaries.bonusPoints,
    })
    .from(individualScoreSummaries)
    .innerJoin(profiles, eq(profiles.id, individualScoreSummaries.profileId))
    .innerJoin(regions, eq(regions.id, individualScoreSummaries.regionId))
    .where(opts.scope === "region" && opts.regionId ? eq(individualScoreSummaries.regionId, opts.regionId) : undefined);

  const ranked = rankBy(
    rows.map((r) => ({
      profileId: r.profileId,
      displayName: displayName(r.fullName),
      regionId: r.regionId,
      regionLabel: r.regionLabel,
      points: Number(r.points),
      bonusPoints: Number(r.bonusPoints),
      isMe: r.profileId === opts.meId,
    })),
    (r) => r.points,
    (r) => r.displayName,
  );
  return { pending: false as const, rows: ranked };
}

/** Participants (non-GM, active) — used by the admin overview. */
export async function countActiveParticipants(db: AppDb) {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(profiles)
    .leftJoin(userRoles, eq(userRoles.profileId, profiles.id))
    .where(and(eq(profiles.status, "active"), isNull(userRoles.profileId), ne(sql`coalesce(${profiles.regionId}, '')`, "")));
  return Number(row?.n ?? 0);
}

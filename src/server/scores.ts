import { sql } from "drizzle-orm";
import type { Executor } from "@/lib/db/driver";

/**
 * Rebuilds activity and bonus score events for every draft or active scoring configuration, optionally only for
 * one participant and/or one activity. Points = activity points × earned fraction; secondary (other-track)
 * activities give bonus events scaled by the configuration's secondary_bonus_pct. Completions recorded outside
 * simulations (Game Master, import) keep full points. Speed never counts.
 *
 * Unless filtered to one activity, the Final Investigation's points are rebuilt too (one 'finale' event per
 * participant per configuration, from finale_submissions.points) — only once the finale is revealed, so that
 * points cannot hint at answers beforehand.
 */
export async function syncScoreEvents(tx: Executor, filter: { profileId?: string; activityId?: string; configId?: string; actorId?: string | null } = {}) {
  const prof = filter.profileId ? sql`and c.profile_id = ${filter.profileId}` : sql``;
  const act = filter.activityId ? sql`and c.activity_id = ${filter.activityId}` : sql``;
  const cfgWhere = filter.configId ? sql`cfg.id = ${filter.configId}` : sql`cfg.status <> 'retired'`;
  const delProf = filter.profileId ? sql`and e.profile_id = ${filter.profileId}` : sql``;
  const delAct = filter.activityId ? sql`and e.activity_id = ${filter.activityId}` : sql``;
  const delCfg = filter.configId ? sql`and e.configuration_id = ${filter.configId}` : sql`and e.configuration_id in (select id from score_configurations where status <> 'retired')`;
  await tx.execute(sql`delete from score_events e where e.source in ('activity', 'bonus') ${delCfg} ${delProf} ${delAct}`);
  await tx.execute(sql`
    insert into score_events (configuration_id, profile_id, source, activity_id, points, created_by)
    select cfg.id, c.profile_id,
           case when s.role = 'secondary' then 'bonus' else 'activity' end,
           c.activity_id,
           round(a.points
                 * coalesce((s.auto_points + coalesce(s.review_points, 0)) / nullif(s.auto_max + s.review_max, 0), 1)
                 * case when s.role = 'secondary' then cfg.secondary_bonus_pct / 100 else 1 end, 2),
           ${filter.actorId ?? null}
    from restoration_completions c
    join restoration_activities a on a.id = c.activity_id
    left join simulation_submissions s on s.activity_id = c.activity_id and s.profile_id = c.profile_id
    cross join score_configurations cfg
    where ${cfgWhere} and a.points is not null ${prof} ${act}`);
  if (filter.activityId) return;
  const fProf = filter.profileId ? sql`and f.profile_id = ${filter.profileId}` : sql``;
  await tx.execute(sql`delete from score_events e where e.source = 'finale' ${delCfg} ${delProf}`);
  await tx.execute(sql`
    insert into score_events (configuration_id, profile_id, source, points, reason, created_by)
    select cfg.id, f.profile_id, 'finale', f.points, 'Final Investigation', ${filter.actorId ?? null}
    from finale_submissions f
    cross join score_configurations cfg
    where ${cfgWhere} and f.points > 0 ${fProf}
      and exists (select 1 from finale_configuration fc where fc.status = 'revealed')`);
}

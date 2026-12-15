-- The Black Veil — 0006: built-in technical simulations.
--
-- A restoration activity can now be a simulation that runs inside the website (simulation_key names its content
-- in src/simulations). Participants work in a private, autosaved workspace and make exactly one scored submission
-- per activity. Submitting records the activity's completion (source 'simulation'), which feeds the existing
-- regional release rules unchanged.
--
-- Tracks and points
--   * An activity for both tracks (track null) or for the participant's own track is PRIMARY: it counts towards
--     their stage progress and the regional release threshold, and earns normal points (score_events 'activity').
--   * An activity for the other track is SECONDARY: optional, opens only after the participant has completed every
--     required primary activity of the stage, never counts towards progress or releases, and earns bonus points
--     (score_events 'bonus'), scaled by score_configurations.secondary_bonus_pct.
--   * Points = activity points × (auto points + reviewed points) ÷ (auto max + review max). Speed never counts.
--
-- Grading is performed on the server with answer keys that never leave it. Participants can read their own
-- workspaces and submissions; they can write only their own in-progress drafts. Game Masters can read
-- submissions and record rubric reviews, and can see workspace status (not draft contents).

alter table restoration_activities add column simulation_key text;
create unique index restoration_activities_simulation_key on restoration_activities (simulation_key) where simulation_key is not null;
grant select (simulation_key) on restoration_activities to bv_participant;

alter table restoration_completions drop constraint if exists restoration_completions_source_check;
alter table restoration_completions add constraint restoration_completions_source_check
  check (source in ('game_master', 'import', 'integration', 'simulation'));

alter table score_events drop constraint if exists score_events_source_check;
alter table score_events add constraint score_events_source_check
  check (source in ('activity', 'bonus', 'adjustment', 'finale'));
create unique index score_events_bonus_once on score_events (configuration_id, profile_id, activity_id) where source = 'bonus';
create unique index score_events_finale_once on score_events (configuration_id, profile_id) where source = 'finale';

alter table score_configurations add column secondary_bonus_pct numeric(5,2) not null default 50
  check (secondary_bonus_pct >= 0 and secondary_bonus_pct <= 100);

-- ───────────────────────────── Workspaces (autosaved drafts) ─────────────────────────────

create table simulation_workspaces (
  activity_id uuid not null references restoration_activities(id) on delete cascade,
  profile_id uuid not null references profiles(id) on delete cascade,
  status text not null default 'in_progress' check (status in ('in_progress', 'submitted')),
  state jsonb not null default '{}'::jsonb check (octet_length(state::text) <= 400000),
  revision int not null default 0,
  content_version int not null default 1,
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  submitted_at timestamptz,
  primary key (activity_id, profile_id)
);
create index simulation_workspaces_profile_idx on simulation_workspaces (profile_id);

-- ───────────────────────────── Submissions (one per activity) ─────────────────────────────

create table simulation_submissions (
  activity_id uuid not null references restoration_activities(id) on delete cascade,
  profile_id uuid not null references profiles(id) on delete cascade,
  -- 'primary' (shared or own track) or 'secondary' (the other track, bonus only), fixed at submission time.
  role text not null check (role in ('primary', 'secondary')),
  answers jsonb not null,
  content_version int not null default 1,
  auto_points numeric(8,2) not null,
  auto_max numeric(8,2) not null,
  review_max numeric(8,2) not null default 0,
  review_points numeric(8,2),                -- null until a Game Master reviews (only when review_max > 0)
  review_status text not null check (review_status in ('not_required', 'pending', 'reviewed')),
  criteria jsonb not null default '[]'::jsonb, -- per-criterion results shown to the participant
  review jsonb not null default '{}'::jsonb,   -- rubric ratings and comment from the reviewing Game Master
  reviewed_by uuid references profiles(id),
  reviewed_at timestamptz,
  submitted_at timestamptz not null default now(),
  primary key (activity_id, profile_id),
  check (review_points is null or (review_points >= 0 and review_points <= review_max))
);
create index simulation_submissions_review_idx on simulation_submissions (review_status, submitted_at);

-- ───────────────────────────── Finale (Week 10 — no technical work) ─────────────────────────────
-- finale_configuration.settings holds the Game-Master-authored finale (introduction, questions, answer key and
-- reveal). Participants never read that table: the server returns only what the current status allows.

alter table finale_configuration drop constraint if exists finale_configuration_status_check;
alter table finale_configuration add constraint finale_configuration_status_check
  check (status in ('not_configured', 'draft', 'open', 'closed', 'revealed'));

create table finale_submissions (
  profile_id uuid primary key references profiles(id) on delete cascade,
  answers jsonb not null,
  -- Per-question marks: question id -> points, or null while a Game Master has not marked it.
  marks jsonb not null default '{}',
  points numeric(10,2) not null default 0,
  marked_by uuid references profiles(id) on delete set null,
  marked_at timestamptz,
  submitted_at timestamptz not null default now()
);

-- ───────────────────────────── Row level security ─────────────────────────────

alter table simulation_workspaces enable row level security;
alter table simulation_submissions enable row level security;
alter table finale_submissions enable row level security;

grant select, insert, update on simulation_workspaces to bv_participant;
create policy owner_read on simulation_workspaces for select to bv_participant using (profile_id = app_user_id());
create policy owner_insert on simulation_workspaces for insert to bv_participant
  with check (profile_id = app_user_id() and status = 'in_progress');
create policy owner_update on simulation_workspaces for update to bv_participant
  using (profile_id = app_user_id() and status = 'in_progress')
  with check (profile_id = app_user_id() and status = 'in_progress');

grant select on simulation_submissions to bv_participant;
create policy owner_read on simulation_submissions for select to bv_participant using (profile_id = app_user_id());

grant select on finale_submissions to bv_participant;
create policy owner_read on finale_submissions for select to bv_participant using (profile_id = app_user_id());

-- Game Masters: workspace status only (no draft contents); submissions readable, reviews writable.
grant select (activity_id, profile_id, status, revision, started_at, updated_at, submitted_at) on simulation_workspaces to bv_game_master;
create policy gm_read on simulation_workspaces for select to bv_game_master using (app_is_game_master());
grant select, delete on simulation_submissions to bv_game_master;
grant update (review_points, review_status, review, reviewed_by, reviewed_at) on simulation_submissions to bv_game_master;
create policy gm_all on simulation_submissions for all to bv_game_master using (app_is_game_master()) with check (app_is_game_master());
grant delete on simulation_workspaces to bv_game_master;
create policy gm_delete on simulation_workspaces for delete to bv_game_master using (app_is_game_master());
grant select, delete on finale_submissions to bv_game_master;
grant update (marks, points, marked_by, marked_at) on finale_submissions to bv_game_master;
create policy gm_all on finale_submissions for all to bv_game_master using (app_is_game_master()) with check (app_is_game_master());

-- ───────────────────────────── Score summaries with bonus ─────────────────────────────
-- Same definitions as 0001, with the bonus share broken out so leaderboards can show it.

drop view regional_score_summaries;
drop view individual_score_summaries;

create view individual_score_summaries as
select p.id as profile_id, p.region_id,
       coalesce(sum(e.points), 0)::numeric(12,2) as points,
       coalesce(sum(e.points) filter (where e.source = 'bonus'), 0)::numeric(12,2) as bonus_points
from profiles p
join score_configurations c on c.status = 'active'
left join score_events e on e.profile_id = p.id and e.configuration_id = c.id
where p.status = 'active' and p.region_id is not null
  and not exists (select 1 from user_roles r where r.profile_id = p.id)
group by p.id, p.region_id;

create view regional_score_summaries as
select r.id as region_id,
       c.regional_metric,
       count(s.profile_id)::int as participants,
       coalesce(sum(s.points), 0)::numeric(12,2) as total_points,
       case when count(s.profile_id) = 0 then 0
            else round(coalesce(sum(s.points), 0) / count(s.profile_id), 2) end::numeric(12,2) as average_points
from regions r
join score_configurations c on c.status = 'active'
left join individual_score_summaries s on s.region_id = r.id
group by r.id, c.regional_metric;

grant select on individual_score_summaries, regional_score_summaries to bv_game_master;

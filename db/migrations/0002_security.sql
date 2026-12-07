-- The Black Veil — 0002: database roles, row level security, and grants.
--
-- The application connects with one database login (the "system" connection, which owns the tables).
-- Every participant request runs inside a transaction that does
--     select set_config('app.user_id', '<profile uuid>', true);  set local role bv_participant;
-- and every Game Master request does the same with bv_game_master. Those two roles are not table owners,
-- so the policies below are enforced by Postgres itself, not by application code.
--
--   bv_participant   — own profile; released evidence for own office only; own private workspace.
--   bv_game_master   — program, evidence, release, scoring and audit data. No grant at all on the
--                      private workspace tables (case_folders, case_folder_items, case_notes,
--                      case_note_evidence, participant_evidence_clones), so a GM query cannot read them.
--
-- The system connection (table owner) is used only for sign-in/registration, release evaluation,
-- leaderboard aggregates, and migrations.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'bv_participant') then
    create role bv_participant nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'bv_game_master') then
    create role bv_game_master nologin;
  end if;
end $$;

-- The connecting login must be able to SET ROLE to both.
grant bv_participant to current_user;
grant bv_game_master to current_user;

grant usage on schema public to bv_participant, bv_game_master;

-- ───────────────────────────── Request identity helpers ─────────────────────────────

create or replace function app_user_id() returns uuid
language sql stable as $$
  select nullif(current_setting('app.user_id', true), '')::uuid
$$;

create or replace function app_user_region() returns text
language sql stable security definer set search_path = public as $$
  select region_id from profiles where id = app_user_id() and status = 'active'
$$;

create or replace function app_is_game_master() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from user_roles r join profiles p on p.id = r.profile_id
    where r.profile_id = app_user_id() and r.role = 'game_master' and p.status = 'active'
  )
$$;

-- True when the evidence item is ready and its batch has been released to the caller's office.
create or replace function evidence_released_to_me(item uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from evidence_items i
    join regional_evidence_releases r on r.batch_id = i.batch_id
    where i.id = item and i.is_ready
      and r.region_id = app_user_region() and r.status = 'released'
  )
$$;

create or replace function folder_is_mine(folder uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from case_folders f where f.id = folder and f.owner_id = app_user_id())
$$;

revoke all on function app_user_region(), app_is_game_master(), evidence_released_to_me(uuid), folder_is_mine(uuid) from public;
grant execute on function app_user_id(), app_user_region(), app_is_game_master(), evidence_released_to_me(uuid), folder_is_mine(uuid)
  to bv_participant, bv_game_master;

-- ─────────────────────────────── Enable RLS everywhere ───────────────────────────────
-- Enabled on every table, including ones neither role is granted, so nothing is readable through
-- any other API role a hosting provider may expose (for example Supabase's anon/authenticated).

alter table regions enable row level security;
alter table profiles enable row level security;
alter table user_roles enable row level security;
alter table regional_access_codes enable row level security;
alter table auth_tokens enable row level security;
alter table rate_limits enable row level security;
alter table program_settings enable row level security;
alter table program_stages enable row level security;
alter table restoration_activities enable row level security;
alter table restoration_attempts enable row level security;
alter table restoration_completions enable row level security;
alter table evidence_batches enable row level security;
alter table evidence_items enable row level security;
alter table evidence_assets enable row level security;
alter table regional_evidence_releases enable row level security;
alter table case_folders enable row level security;
alter table participant_evidence_clones enable row level security;
alter table case_folder_items enable row level security;
alter table case_notes enable row level security;
alter table case_note_evidence enable row level security;
alter table score_configurations enable row level security;
alter table score_events enable row level security;
alter table finale_configuration enable row level security;
alter table admin_audit_log enable row level security;

-- ───────────────────────────────────── Participant ─────────────────────────────────────

grant select on regions to bv_participant;
create policy participant_read on regions for select to bv_participant using (true);

grant select (id, email, full_name, region_id, status, created_at) on profiles to bv_participant;
create policy participant_own_profile on profiles for select to bv_participant using (id = app_user_id());

-- Stage and activity shells. internal_label (admin schedule notes) and points are not granted.
grant select (id, position, title, description, status, content_status) on program_stages to bv_participant;
create policy participant_read on program_stages for select to bv_participant using (true);

grant select (id, stage_id, title, description, launch_url, is_required, sort_order, content_status)
  on restoration_activities to bv_participant;
create policy participant_read on restoration_activities for select to bv_participant using (true);

grant select on restoration_attempts, restoration_completions to bv_participant;
create policy participant_own on restoration_attempts for select to bv_participant using (profile_id = app_user_id());
create policy participant_own on restoration_completions for select to bv_participant using (profile_id = app_user_id());

-- Batch numbers only: internal titles, linked stages and thresholds stay with Game Masters.
grant select (id, number) on evidence_batches to bv_participant;
create policy participant_read on evidence_batches for select to bv_participant using (true);

grant select (batch_id, region_id, status, released_at) on regional_evidence_releases to bv_participant;
create policy participant_own_region on regional_evidence_releases for select to bv_participant
  using (region_id = app_user_region());

-- Evidence is readable only once released to the caller's office. Unreleased rows do not exist for them.
grant select (id, code, title, doc_type, batch_id, renderer, content, prepared_date, classification, provenance, sort_order)
  on evidence_items to bv_participant;
create policy participant_released on evidence_items for select to bv_participant
  using (evidence_released_to_me(id));

grant select on evidence_assets to bv_participant;
create policy participant_released on evidence_assets for select to bv_participant
  using (evidence_released_to_me(evidence_id));

-- Private workspace: owner only, and evidence references only to evidence released to the owner.
grant select, insert, update, delete on case_folders, case_folder_items, case_notes, case_note_evidence,
  participant_evidence_clones to bv_participant;

create policy owner_all on case_folders for all to bv_participant
  using (owner_id = app_user_id())
  with check (owner_id = app_user_id() and (parent_id is null or folder_is_mine(parent_id)));

create policy owner_all on case_folder_items for all to bv_participant
  using (owner_id = app_user_id())
  with check (owner_id = app_user_id() and folder_is_mine(folder_id) and evidence_released_to_me(evidence_id));

create policy owner_all on participant_evidence_clones for all to bv_participant
  using (owner_id = app_user_id())
  with check (owner_id = app_user_id() and evidence_released_to_me(evidence_id));

create policy owner_all on case_notes for all to bv_participant
  using (owner_id = app_user_id())
  with check (owner_id = app_user_id() and folder_is_mine(folder_id));

create policy owner_all on case_note_evidence for all to bv_participant
  using (owner_id = app_user_id())
  with check (owner_id = app_user_id());

-- ───────────────────────────────────── Game Master ─────────────────────────────────────
-- Every GM policy also requires the caller to actually hold the game_master role.

grant select, update on profiles to bv_game_master;
grant select, insert, delete on user_roles to bv_game_master;
grant select, insert, update on regional_access_codes to bv_game_master;
grant select, insert, update on program_settings, finale_configuration to bv_game_master;
grant select, update on regions to bv_game_master;
grant select, insert, update, delete on program_stages, restoration_activities to bv_game_master;
grant select, insert, update, delete on restoration_attempts, restoration_completions to bv_game_master;
grant select, insert, update, delete on evidence_batches, evidence_items, evidence_assets to bv_game_master;
grant select, insert, update on regional_evidence_releases to bv_game_master;
grant select, insert, update, delete on score_configurations, score_events to bv_game_master;
grant select on individual_score_summaries, regional_score_summaries to bv_game_master;
grant select, insert on admin_audit_log to bv_game_master;

create policy gm_all on profiles for all to bv_game_master using (app_is_game_master()) with check (app_is_game_master());
create policy gm_all on user_roles for all to bv_game_master using (app_is_game_master()) with check (app_is_game_master());
create policy gm_all on regional_access_codes for all to bv_game_master using (app_is_game_master()) with check (app_is_game_master());
create policy gm_all on program_settings for all to bv_game_master using (app_is_game_master()) with check (app_is_game_master());
create policy gm_all on finale_configuration for all to bv_game_master using (app_is_game_master()) with check (app_is_game_master());
create policy gm_all on regions for all to bv_game_master using (app_is_game_master()) with check (app_is_game_master());
create policy gm_all on program_stages for all to bv_game_master using (app_is_game_master()) with check (app_is_game_master());
create policy gm_all on restoration_activities for all to bv_game_master using (app_is_game_master()) with check (app_is_game_master());
create policy gm_all on restoration_attempts for all to bv_game_master using (app_is_game_master()) with check (app_is_game_master());
create policy gm_all on restoration_completions for all to bv_game_master using (app_is_game_master()) with check (app_is_game_master());
create policy gm_all on evidence_batches for all to bv_game_master using (app_is_game_master()) with check (app_is_game_master());
create policy gm_all on evidence_items for all to bv_game_master using (app_is_game_master()) with check (app_is_game_master());
create policy gm_all on evidence_assets for all to bv_game_master using (app_is_game_master()) with check (app_is_game_master());
create policy gm_all on regional_evidence_releases for all to bv_game_master using (app_is_game_master()) with check (app_is_game_master());
create policy gm_all on score_configurations for all to bv_game_master using (app_is_game_master()) with check (app_is_game_master());
create policy gm_all on score_events for all to bv_game_master using (app_is_game_master()) with check (app_is_game_master());
-- The audit log is append-only for Game Masters, and entries must name the acting GM.
create policy gm_read on admin_audit_log for select to bv_game_master using (app_is_game_master());
create policy gm_append on admin_audit_log for insert to bv_game_master
  with check (app_is_game_master() and actor_id = app_user_id());

-- ───────────────────── Hosted-Postgres API roles (Supabase and similar) ─────────────────────
-- This application never uses Supabase's REST/anon keys. Remove any default grants those roles get.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on all tables in schema public from anon';
    execute 'revoke all on all functions in schema public from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on all tables in schema public from authenticated';
    execute 'revoke all on all functions in schema public from authenticated';
  end if;
end $$;

-- The Black Veil — Fidelity LEAP Investigative Initiative
-- 0001: core relational schema.
--
-- Conventions
--   * uuid primary keys (gen_random_uuid is built into Postgres 13+).
--   * Every timestamp is timestamptz.
--   * Participant-facing labels never carry week numbers; program_stages.internal_label
--     holds any admin-only schedule note ("Week of Jan 11") and is never selected for participants.

-- ───────────────────────────── Identity and program ─────────────────────────────

create table regions (
  id text primary key,                       -- 'merrimack' | 'westlake' | 'raleigh' | 'ireland'
  name text not null,                        -- 'Merrimack'
  label text not null,                       -- 'Merrimack, NH' (header label)
  sort_order int not null default 0,
  expected_participants int check (expected_participants is null or expected_participants > 0)
);

create table profiles (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  full_name text not null check (char_length(full_name) between 1 and 120),
  region_id text references regions(id),     -- null only for Game Master accounts without an office
  status text not null default 'pending' check (status in ('pending', 'active', 'disabled')),
  access_code_id uuid,                       -- the code used at registration (fk added below)
  verified_at timestamptz,
  last_sign_in_at timestamptz,
  session_epoch int not null default 0,      -- bump to invalidate every session for this profile
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index profiles_email_key on profiles (lower(email));
create index profiles_region_status_idx on profiles (region_id, status);

create table user_roles (
  profile_id uuid not null references profiles(id) on delete cascade,
  role text not null check (role in ('game_master')),
  granted_at timestamptz not null default now(),
  granted_by uuid references profiles(id),
  primary key (profile_id, role)
);

create table regional_access_codes (
  id uuid primary key default gen_random_uuid(),
  region_id text not null references regions(id),
  code_hash text not null,                   -- HMAC-SHA256 of the normalised code; plaintext is never stored
  code_hint text not null,                   -- last two characters, so GMs can tell codes apart
  label text,
  status text not null default 'active' check (status in ('active', 'inactive', 'revoked')),
  replaced_by uuid references regional_access_codes(id),
  created_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  status_changed_at timestamptz
);
create unique index regional_access_codes_hash_key on regional_access_codes (code_hash);
create index regional_access_codes_region_idx on regional_access_codes (region_id, status);

alter table profiles
  add constraint profiles_access_code_fk foreign key (access_code_id) references regional_access_codes(id);

create table auth_tokens (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  token_hash text not null unique,
  purpose text not null check (purpose in ('register', 'sign_in')),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create index auth_tokens_profile_idx on auth_tokens (profile_id);

create table rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (bucket, window_start)
);

create table program_settings (
  id boolean primary key default true check (id),           -- singleton row
  program_name text not null default 'Fidelity LEAP Investigative Initiative',
  program_start_date date,
  default_release_threshold_pct numeric(5,2) not null default 80
    check (default_release_threshold_pct > 0 and default_release_threshold_pct <= 100),
  -- How the release threshold's denominator is counted for a region:
  --   'active_registered'  — active (verified) participants in the region when the rule is evaluated
  --   'expected_roster'    — regions.expected_participants, configured by a Game Master
  release_denominator text not null default 'active_registered'
    check (release_denominator in ('active_registered', 'expected_roster')),
  story_canon jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references profiles(id)
);

create table program_stages (
  id uuid primary key default gen_random_uuid(),
  position int not null unique check (position between 1 and 50),
  title text not null,
  description text,
  internal_label text,                      -- admin-only schedule note; never shown to participants
  scheduled_start date,
  scheduled_end date,
  status text not null default 'queued' check (status in ('queued', 'active', 'closed')),
  content_status text not null default 'pending' check (content_status in ('pending', 'ready')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table restoration_activities (
  id uuid primary key default gen_random_uuid(),
  stage_id uuid not null references program_stages(id) on delete cascade,
  title text not null,
  description text,
  launch_url text,                          -- where the technical challenge lives (Neueda/Fidelity platform)
  is_required boolean not null default true,
  points numeric(10,2),                     -- null until a scoring configuration is approved
  sort_order int not null default 0,
  content_status text not null default 'pending' check (content_status in ('pending', 'ready')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index restoration_activities_stage_idx on restoration_activities (stage_id, sort_order);

create table restoration_attempts (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references restoration_activities(id) on delete cascade,
  profile_id uuid not null references profiles(id) on delete cascade,
  status text not null check (status in ('submitted', 'passed', 'failed')),
  score numeric(10,2),
  details jsonb not null default '{}'::jsonb,
  recorded_by uuid references profiles(id),
  created_at timestamptz not null default now()
);
create index restoration_attempts_profile_idx on restoration_attempts (profile_id, activity_id);

create table restoration_completions (
  activity_id uuid not null references restoration_activities(id) on delete cascade,
  profile_id uuid not null references profiles(id) on delete cascade,
  completed_at timestamptz not null default now(),
  source text not null default 'game_master' check (source in ('game_master', 'import', 'integration')),
  recorded_by uuid references profiles(id),
  primary key (activity_id, profile_id)
);
create index restoration_completions_profile_idx on restoration_completions (profile_id);

-- ───────────────────────────────────── Evidence ─────────────────────────────────────

create table evidence_batches (
  id uuid primary key default gen_random_uuid(),
  number int not null unique check (number between 1 and 99),
  internal_title text,                      -- GM-facing collection name; participants see "Batch 01"
  release_stage_id uuid references program_stages(id) on delete set null,
  release_threshold_pct numeric(5,2) check (release_threshold_pct is null or (release_threshold_pct > 0 and release_threshold_pct <= 100)),
  auto_release boolean not null default true,
  scheduled_release_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table evidence_items (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z]{2,4}-[0-9]{3}$'),   -- 'BV-001'
  title text not null,
  doc_type text not null,                   -- 'Report', 'Programme', 'Registry', 'Plan', 'Record', 'Orders', 'Photograph', …
  batch_id uuid not null references evidence_batches(id),
  renderer text not null default 'asset',   -- built-in document renderer key, or 'asset' for an uploaded file
  content jsonb not null default '{}'::jsonb,
  prepared_date date,
  classification text check (classification is null or classification in
    ('BLACK VEIL INTERNAL', 'BLACK VEIL CONFIDENTIAL', 'BLACK VEIL HIGHLY CONFIDENTIAL')),
  provenance text,
  sort_order int not null default 0,
  is_ready boolean not null default false,  -- GM marks an item ready; unready items never release
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index evidence_items_batch_idx on evidence_items (batch_id, sort_order);

create table evidence_assets (
  id uuid primary key default gen_random_uuid(),
  evidence_id uuid not null references evidence_items(id) on delete cascade,
  kind text not null check (kind in ('original', 'thumbnail')),
  mime_type text not null check (mime_type in ('image/png', 'image/jpeg', 'image/webp', 'application/pdf')),
  byte_size int not null check (byte_size > 0 and byte_size <= 8388608),
  data bytea not null,
  created_at timestamptz not null default now(),
  unique (evidence_id, kind)
);

create table regional_evidence_releases (
  batch_id uuid not null references evidence_batches(id) on delete cascade,
  region_id text not null references regions(id),
  status text not null default 'withheld' check (status in ('withheld', 'released')),
  held boolean not null default false,      -- GM hold: automatic rules will not release while set
  source text check (source in ('threshold', 'schedule', 'manual')),
  released_at timestamptz,
  updated_at timestamptz not null default now(),
  updated_by uuid references profiles(id),
  primary key (batch_id, region_id)
);

-- ───────────────────────────── Private investigation ─────────────────────────────

create table case_folders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  parent_id uuid references case_folders(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index case_folders_owner_idx on case_folders (owner_id, sort_order);

create table participant_evidence_clones (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  evidence_id uuid not null references evidence_items(id) on delete cascade,
  created_at timestamptz not null default now(),
  placed_at timestamptz                      -- null while the clone waits in My Clones
);
create index participant_evidence_clones_owner_idx on participant_evidence_clones (owner_id, placed_at);

create table case_folder_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  folder_id uuid not null references case_folders(id) on delete cascade,
  evidence_id uuid not null references evidence_items(id) on delete cascade,
  clone_id uuid references participant_evidence_clones(id) on delete set null,
  sort_order int not null default 0,
  added_at timestamptz not null default now(),
  -- One reference to a document per folder: the same document can live in many folders, never twice in one.
  unique (folder_id, evidence_id)
);
create index case_folder_items_owner_idx on case_folder_items (owner_id);

create table case_notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  folder_id uuid not null references case_folders(id) on delete cascade,
  title text not null default 'Untitled note' check (char_length(title) <= 160),
  body text not null default '' check (char_length(body) <= 50000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index case_notes_folder_idx on case_notes (owner_id, folder_id, updated_at desc);

create table case_note_evidence (
  note_id uuid not null references case_notes(id) on delete cascade,
  folder_item_id uuid not null references case_folder_items(id) on delete cascade,
  owner_id uuid not null references profiles(id) on delete cascade,
  primary key (note_id, folder_item_id)
);

-- ─────────────────────────────────── Competition ───────────────────────────────────

create table score_configurations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  status text not null default 'draft' check (status in ('draft', 'active', 'retired')),
  -- How a region's standing is measured. Chosen explicitly by a Game Master when the configuration is created.
  regional_metric text not null check (regional_metric in ('total_points', 'average_points')),
  notes text,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  activated_at timestamptz
);
create unique index score_configurations_one_active on score_configurations ((true)) where status = 'active';

create table score_events (
  id uuid primary key default gen_random_uuid(),
  configuration_id uuid not null references score_configurations(id) on delete cascade,
  profile_id uuid not null references profiles(id) on delete cascade,
  source text not null check (source in ('activity', 'adjustment', 'finale')),
  activity_id uuid references restoration_activities(id) on delete cascade,
  points numeric(10,2) not null,
  reason text,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);
create unique index score_events_activity_once on score_events (configuration_id, profile_id, activity_id) where source = 'activity';
create index score_events_profile_idx on score_events (configuration_id, profile_id);

create table finale_configuration (
  id boolean primary key default true check (id),
  status text not null default 'not_configured' check (status in ('not_configured', 'draft')),
  notes text,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references profiles(id)
);

-- ────────────────────────────────── Administration ──────────────────────────────────

create table admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references profiles(id),     -- null for automatic (system) actions
  action text not null,
  target_type text,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index admin_audit_log_created_idx on admin_audit_log (created_at desc);

-- ─────────────────────────────── Derived score summaries ───────────────────────────────
-- Both views read only the single active configuration. With no active configuration they are empty,
-- and the UI shows "Scoring configuration pending" rather than any number.

create view individual_score_summaries as
select p.id as profile_id, p.region_id, coalesce(sum(e.points), 0)::numeric(12,2) as points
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

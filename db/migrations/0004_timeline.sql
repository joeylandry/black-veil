-- My Timeline: a participant's own private timeline of events, each optionally linked to released evidence.
-- Same rules as the rest of the private workspace: owner only, and evidence links only to evidence released
-- to the owner's office. Game Masters have no grants on these tables.

create table case_timeline_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  -- When it happened, as precisely as the participant knows. Events are shown in this order; undated ones last.
  date_precision text not null default 'none' check (date_precision in ('day', 'month', 'year', 'none')),
  event_date date,                         -- the day; the 1st of the month / January 1st for month / year precision
  time_of_day text check (time_of_day in ('morning', 'afternoon', 'evening', 'night')),
  event_time time,                         -- an exact time, for day precision only
  title text not null check (char_length(title) between 1 and 160),
  details text not null default '' check (char_length(details) <= 5000),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((date_precision = 'none') = (event_date is null)),
  check (date_precision = 'day' or (time_of_day is null and event_time is null)),
  check (time_of_day is null or event_time is null)
);
create index case_timeline_events_owner_idx on case_timeline_events (owner_id, sort_order);

create table case_timeline_evidence (
  event_id uuid not null references case_timeline_events(id) on delete cascade,
  evidence_id uuid not null references evidence_items(id) on delete cascade,
  owner_id uuid not null references profiles(id) on delete cascade,
  primary key (event_id, evidence_id)
);

alter table case_timeline_events enable row level security;
alter table case_timeline_evidence enable row level security;

grant select, insert, update, delete on case_timeline_events, case_timeline_evidence to bv_participant;

create policy owner_all on case_timeline_events for all to bv_participant
  using (owner_id = app_user_id())
  with check (owner_id = app_user_id());

create policy owner_all on case_timeline_evidence for all to bv_participant
  using (owner_id = app_user_id())
  with check (
    owner_id = app_user_id()
    and evidence_released_to_me(evidence_id)
    and exists (select 1 from case_timeline_events e where e.id = event_id and e.owner_id = app_user_id())
  );

-- Tracks: every participant chooses Software Engineer ('swe') or Systems Analyst ('sa') when they register.
-- Most restorations have one simulation shared by both tracks. A stage marked track_split has a separate
-- simulation per track (Restorations IV–VII); its activities say which track they belong to. An activity
-- with no track belongs to both. A participant's progress and the release thresholds count only the
-- required activities for their own track; they may still complete the other track's simulation.

alter table profiles add column track text check (track in ('swe', 'sa'));
alter table program_stages add column track_split boolean not null default false;
alter table restoration_activities add column track text check (track in ('swe', 'sa'));

update program_stages set track_split = true where position between 4 and 7;

grant select (track) on profiles to bv_participant;
grant select (track_split) on program_stages to bv_participant;
grant select (track) on restoration_activities to bv_participant;

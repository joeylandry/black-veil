/**
 * Typed table definitions for Drizzle queries. The source of truth for the database is the checked-in
 * SQL in db/migrations (which also carries roles, RLS policies and grants); keep this file in step with it.
 * The test suite runs every query path against a database built from those migrations, so drift fails tests.
 */
import {
  boolean,
  customType,
  date,
  integer,
  jsonb,
  numeric,
  pgTable,
  pgView,
  primaryKey,
  text,
  time,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

const bytea = customType<{ data: Buffer; driverData: Buffer | Uint8Array }>({
  dataType: () => "bytea",
  fromDriver: (value) => (Buffer.isBuffer(value) ? value : Buffer.from(value)),
});

export const regions = pgTable("regions", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  label: text("label").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  expectedParticipants: integer("expected_participants"),
});

export const profiles = pgTable("profiles", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(),
  fullName: text("full_name").notNull(),
  regionId: text("region_id"),
  track: text("track").$type<Track>(),
  status: text("status").$type<"pending" | "active" | "disabled">().notNull().default("pending"),
  accessCodeId: uuid("access_code_id"),
  verifiedAt: ts("verified_at"),
  lastSignInAt: ts("last_sign_in_at"),
  sessionEpoch: integer("session_epoch").notNull().default(0),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const userRoles = pgTable(
  "user_roles",
  {
    profileId: uuid("profile_id").notNull(),
    role: text("role").$type<"game_master">().notNull(),
    grantedAt: ts("granted_at").notNull().defaultNow(),
    grantedBy: uuid("granted_by"),
  },
  (t) => [primaryKey({ columns: [t.profileId, t.role] })],
);

export const regionalAccessCodes = pgTable("regional_access_codes", {
  id: uuid("id").primaryKey().defaultRandom(),
  regionId: text("region_id").notNull(),
  codeHash: text("code_hash").notNull(),
  codeHint: text("code_hint").notNull(),
  label: text("label"),
  status: text("status").$type<"active" | "inactive" | "revoked">().notNull().default("active"),
  replacedBy: uuid("replaced_by"),
  createdBy: uuid("created_by"),
  createdAt: ts("created_at").notNull().defaultNow(),
  statusChangedAt: ts("status_changed_at"),
});

export const authTokens = pgTable("auth_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  profileId: uuid("profile_id").notNull(),
  tokenHash: text("token_hash").notNull(),
  purpose: text("purpose").$type<"register" | "sign_in">().notNull(),
  expiresAt: ts("expires_at").notNull(),
  consumedAt: ts("consumed_at"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const rateLimits = pgTable(
  "rate_limits",
  {
    bucket: text("bucket").notNull(),
    windowStart: ts("window_start").notNull(),
    hits: integer("hits").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.bucket, t.windowStart] })],
);

export type StoryCanon = {
  victimFirstName: string;
  familySurname: string;
  wifeFirstName: string;
  surnameApproved: boolean;
  /** The Industrialist's full name ("Mr." is not included). Placeholder until the owner chooses one. */
  industrialistName?: string;
  reviewNotes?: string;
};

export const programSettings = pgTable("program_settings", {
  id: boolean("id").primaryKey().default(true),
  programName: text("program_name").notNull(),
  programStartDate: date("program_start_date"),
  defaultReleaseThresholdPct: numeric("default_release_threshold_pct", { mode: "number" }).notNull(),
  releaseDenominator: text("release_denominator").$type<"active_registered" | "expected_roster">().notNull(),
  storyCanon: jsonb("story_canon").$type<Partial<StoryCanon>>().notNull(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
  updatedBy: uuid("updated_by"),
});

export type StageStatus = "queued" | "active" | "closed";
/** Participant track: Software Engineer or Systems Analyst. */
export type Track = "swe" | "sa";
export type ContentStatus = "pending" | "ready";

export const programStages = pgTable("program_stages", {
  id: uuid("id").primaryKey().defaultRandom(),
  position: integer("position").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  internalLabel: text("internal_label"),
  scheduledStart: date("scheduled_start"),
  scheduledEnd: date("scheduled_end"),
  status: text("status").$type<StageStatus>().notNull().default("queued"),
  contentStatus: text("content_status").$type<ContentStatus>().notNull().default("pending"),
  /** A separate simulation per track (Restorations IV–VII) instead of one shared simulation. */
  trackSplit: boolean("track_split").notNull().default(false),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const restorationActivities = pgTable("restoration_activities", {
  id: uuid("id").primaryKey().defaultRandom(),
  stageId: uuid("stage_id").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  launchUrl: text("launch_url"),
  /** The track this activity is for; null means both tracks. */
  track: text("track").$type<Track>(),
  isRequired: boolean("is_required").notNull().default(true),
  points: numeric("points", { mode: "number" }),
  sortOrder: integer("sort_order").notNull().default(0),
  contentStatus: text("content_status").$type<ContentStatus>().notNull().default("pending"),
  /** Built-in simulation content (src/simulations) this activity runs; null for an externally hosted activity. */
  simulationKey: text("simulation_key"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const restorationAttempts = pgTable("restoration_attempts", {
  id: uuid("id").primaryKey().defaultRandom(),
  activityId: uuid("activity_id").notNull(),
  profileId: uuid("profile_id").notNull(),
  status: text("status").$type<"submitted" | "passed" | "failed">().notNull(),
  score: numeric("score", { mode: "number" }),
  details: jsonb("details").$type<Record<string, unknown>>().notNull().default({}),
  recordedBy: uuid("recorded_by"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const restorationCompletions = pgTable(
  "restoration_completions",
  {
    activityId: uuid("activity_id").notNull(),
    profileId: uuid("profile_id").notNull(),
    completedAt: ts("completed_at").notNull().defaultNow(),
    source: text("source").$type<"game_master" | "import" | "integration" | "simulation">().notNull().default("game_master"),
    recordedBy: uuid("recorded_by"),
  },
  (t) => [primaryKey({ columns: [t.activityId, t.profileId] })],
);

export const evidenceBatches = pgTable("evidence_batches", {
  id: uuid("id").primaryKey().defaultRandom(),
  number: integer("number").notNull(),
  internalTitle: text("internal_title"),
  releaseStageId: uuid("release_stage_id"),
  releaseThresholdPct: numeric("release_threshold_pct", { mode: "number" }),
  autoRelease: boolean("auto_release").notNull().default(true),
  scheduledReleaseAt: ts("scheduled_release_at"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const CLASSIFICATIONS = ["BLACK VEIL INTERNAL", "BLACK VEIL CONFIDENTIAL", "BLACK VEIL HIGHLY CONFIDENTIAL"] as const;
export type Classification = (typeof CLASSIFICATIONS)[number];

export const evidenceItems = pgTable("evidence_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull(),
  title: text("title").notNull(),
  docType: text("doc_type").notNull(),
  /** Null: held in the evidence reserve — in no batch, so never released (db/migrations/0007). */
  batchId: uuid("batch_id"),
  renderer: text("renderer").notNull().default("asset"),
  content: jsonb("content").$type<Record<string, unknown>>().notNull().default({}),
  preparedDate: date("prepared_date"),
  classification: text("classification").$type<Classification | null>(),
  sortOrder: integer("sort_order").notNull().default(0),
  isReady: boolean("is_ready").notNull().default(false),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const evidenceAssets = pgTable("evidence_assets", {
  id: uuid("id").primaryKey().defaultRandom(),
  evidenceId: uuid("evidence_id").notNull(),
  kind: text("kind").$type<"original" | "thumbnail">().notNull(),
  mimeType: text("mime_type").notNull(),
  byteSize: integer("byte_size").notNull(),
  data: bytea("data").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const regionalEvidenceReleases = pgTable(
  "regional_evidence_releases",
  {
    batchId: uuid("batch_id").notNull(),
    regionId: text("region_id").notNull(),
    status: text("status").$type<"withheld" | "released">().notNull().default("withheld"),
    held: boolean("held").notNull().default(false),
    source: text("source").$type<"threshold" | "schedule" | "manual" | null>(),
    releasedAt: ts("released_at"),
    updatedAt: ts("updated_at").notNull().defaultNow(),
    updatedBy: uuid("updated_by"),
  },
  (t) => [primaryKey({ columns: [t.batchId, t.regionId] })],
);

export const caseFolders = pgTable("case_folders", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").notNull(),
  parentId: uuid("parent_id"),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const participantEvidenceClones = pgTable("participant_evidence_clones", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").notNull(),
  evidenceId: uuid("evidence_id").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
  placedAt: ts("placed_at"),
});

export const caseFolderItems = pgTable("case_folder_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").notNull(),
  folderId: uuid("folder_id").notNull(),
  evidenceId: uuid("evidence_id").notNull(),
  cloneId: uuid("clone_id"),
  sortOrder: integer("sort_order").notNull().default(0),
  addedAt: ts("added_at").notNull().defaultNow(),
});

export const caseNotes = pgTable("case_notes", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").notNull(),
  folderId: uuid("folder_id").notNull(),
  title: text("title").notNull().default("Untitled note"),
  body: text("body").notNull().default(""),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const caseNoteEvidence = pgTable(
  "case_note_evidence",
  {
    noteId: uuid("note_id").notNull(),
    folderItemId: uuid("folder_item_id").notNull(),
    ownerId: uuid("owner_id").notNull(),
  },
  (t) => [primaryKey({ columns: [t.noteId, t.folderItemId] })],
);

export const caseTimelineEvents = pgTable("case_timeline_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").notNull(),
  datePrecision: text("date_precision").$type<"day" | "month" | "year" | "none">().notNull().default("none"),
  eventDate: date("event_date", { mode: "string" }),
  timeOfDay: text("time_of_day").$type<"morning" | "afternoon" | "evening" | "night">(),
  eventTime: time("event_time"),
  title: text("title").notNull(),
  details: text("details").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const caseTimelineEvidence = pgTable(
  "case_timeline_evidence",
  {
    eventId: uuid("event_id").notNull(),
    evidenceId: uuid("evidence_id").notNull(),
    ownerId: uuid("owner_id").notNull(),
  },
  (t) => [primaryKey({ columns: [t.eventId, t.evidenceId] })],
);

export const scoreConfigurations = pgTable("score_configurations", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  status: text("status").$type<"draft" | "active" | "retired">().notNull().default("draft"),
  regionalMetric: text("regional_metric").$type<"total_points" | "average_points">().notNull(),
  /** Bonus points for the other track's (optional) simulation, as a percentage of its normal value. */
  secondaryBonusPct: numeric("secondary_bonus_pct", { mode: "number" }).notNull().default(50),
  notes: text("notes"),
  createdBy: uuid("created_by"),
  createdAt: ts("created_at").notNull().defaultNow(),
  activatedAt: ts("activated_at"),
});

export const scoreEvents = pgTable("score_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  configurationId: uuid("configuration_id").notNull(),
  profileId: uuid("profile_id").notNull(),
  source: text("source").$type<"activity" | "bonus" | "adjustment" | "finale">().notNull(),
  activityId: uuid("activity_id"),
  points: numeric("points", { mode: "number" }).notNull(),
  reason: text("reason"),
  createdBy: uuid("created_by"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export type FinaleStatus = "not_configured" | "draft" | "open" | "closed" | "revealed";

export const finaleConfiguration = pgTable("finale_configuration", {
  id: boolean("id").primaryKey().default(true),
  status: text("status").$type<FinaleStatus>().notNull().default("not_configured"),
  notes: text("notes"),
  settings: jsonb("settings").$type<Record<string, unknown>>().notNull().default({}),
  updatedAt: ts("updated_at").notNull().defaultNow(),
  updatedBy: uuid("updated_by"),
});

export const adminAuditLog = pgTable("admin_audit_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  actorId: uuid("actor_id"),
  action: text("action").notNull(),
  targetType: text("target_type"),
  targetId: text("target_id"),
  details: jsonb("details").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const individualScoreSummaries = pgView("individual_score_summaries", {
  profileId: uuid("profile_id").notNull(),
  regionId: text("region_id").notNull(),
  points: numeric("points", { mode: "number" }).notNull(),
  bonusPoints: numeric("bonus_points", { mode: "number" }).notNull(),
}).existing();

export const regionalScoreSummaries = pgView("regional_score_summaries", {
  regionId: text("region_id").notNull(),
  regionalMetric: text("regional_metric").$type<"total_points" | "average_points">().notNull(),
  participants: integer("participants").notNull(),
  totalPoints: numeric("total_points", { mode: "number" }).notNull(),
  averagePoints: numeric("average_points", { mode: "number" }).notNull(),
}).existing();

export type WorkspaceStatus = "in_progress" | "submitted";

export const simulationWorkspaces = pgTable(
  "simulation_workspaces",
  {
    activityId: uuid("activity_id").notNull(),
    profileId: uuid("profile_id").notNull(),
    status: text("status").$type<WorkspaceStatus>().notNull().default("in_progress"),
    state: jsonb("state").$type<Record<string, unknown>>().notNull().default({}),
    revision: integer("revision").notNull().default(0),
    contentVersion: integer("content_version").notNull().default(1),
    startedAt: ts("started_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
    submittedAt: ts("submitted_at"),
  },
  (t) => [primaryKey({ columns: [t.activityId, t.profileId] })],
);

export type CriterionResult = {
  id: string;
  label: string;
  /** "auto": graded deterministically on submission. "review": scored by a Game Master against a rubric. */
  kind: "auto" | "review";
  points: number | null;
  max: number;
  status: "met" | "partial" | "not_met" | "pending";
  feedback: string;
};

export const simulationSubmissions = pgTable(
  "simulation_submissions",
  {
    activityId: uuid("activity_id").notNull(),
    profileId: uuid("profile_id").notNull(),
    role: text("role").$type<"primary" | "secondary">().notNull(),
    answers: jsonb("answers").$type<Record<string, unknown>>().notNull(),
    contentVersion: integer("content_version").notNull().default(1),
    autoPoints: numeric("auto_points", { mode: "number" }).notNull(),
    autoMax: numeric("auto_max", { mode: "number" }).notNull(),
    reviewMax: numeric("review_max", { mode: "number" }).notNull().default(0),
    reviewPoints: numeric("review_points", { mode: "number" }),
    reviewStatus: text("review_status").$type<"not_required" | "pending" | "reviewed">().notNull(),
    criteria: jsonb("criteria").$type<CriterionResult[]>().notNull().default([]),
    review: jsonb("review").$type<{ ratings?: Record<string, number>; comment?: string }>().notNull().default({}),
    reviewedBy: uuid("reviewed_by"),
    reviewedAt: ts("reviewed_at"),
    submittedAt: ts("submitted_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.activityId, t.profileId] })],
);

export const finaleSubmissions = pgTable("finale_submissions", {
  profileId: uuid("profile_id").primaryKey(),
  answers: jsonb("answers").$type<Record<string, string>>().notNull(),
  marks: jsonb("marks").$type<Record<string, number | null>>().notNull().default({}),
  points: numeric("points", { mode: "number" }).notNull().default(0),
  markedBy: uuid("marked_by"),
  markedAt: ts("marked_at"),
  submittedAt: ts("submitted_at").notNull().defaultNow(),
});

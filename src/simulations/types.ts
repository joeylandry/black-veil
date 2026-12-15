/**
 * Participant-safe simulation content types. Everything typed here is sent to the browser: it must never contain
 * answer keys. Answer keys live in src/simulations/keys (server-only) and are applied by src/server/grading.ts.
 */
import type { Track } from "@/lib/db/schema";
import type { RepoDef } from "./engine/git";
import type { Dialect } from "./engine/mermaid";

/** Markdown-lite: paragraphs, # headings, - lists, | tables |, **bold**, `code`, > quotes, ``` fences. */
export type Md = string;

export type CodeFile = { path: string; language: string; content: string };

export type Resource = { id: string; title: string; group?: string } & (
  | { kind: "doc"; body: Md }
  | { kind: "files"; files: CodeFile[] }
  | { kind: "repo"; repo: RepoDef }
  | { kind: "table"; caption?: string; columns: string[]; rows: (string | number | null)[][] }
  | { kind: "schema"; sandbox: string; note?: Md }
  | { kind: "events"; topics: EventTopic[]; consumerLog?: string[] }
  | { kind: "quality"; quality: QualityReport }
  | { kind: "ticket" }
  | { kind: "dataset"; dataset: string; note?: Md }
);

export type EventRecord = { partition: number; offset: number; key: string; timestamp: string; value: Record<string, unknown> };
export type EventTopic = { name: string; partitions: number; records: EventRecord[]; committed: Record<number, number> };

export type QualityReport = {
  pipeline: { stage: string; status: "passed" | "failed" | "skipped"; duration: string; note?: string }[];
  gate: { metric: string; operator: string; threshold: string; actual: string; status: "passed" | "failed" }[];
  findings: { id: string; tool: string; type: string; severity: string; location: string; message: string }[];
};

export type Option = { id: string; label: string; detail?: string };

export type GridColumn =
  | { id: string; label: string; type: "select"; options: string[] }
  | { id: string; label: string; type: "number"; step?: number; min?: number; max?: number; suffix?: string }
  | { id: string; label: string; type: "check" }
  | { id: string; label: string; type: "text" };

export type FormField = { id: string; label: string; type: "text" | "textarea" | "select"; options?: string[]; placeholder?: string; help?: string };

export type ReviewCriterion = { id: string; label: string; description: string; max: number };
export type Review = { max: number; criteria: ReviewCriterion[] };

export type CodeTest = { id: string; name: string; description: string; input: Record<string, unknown> };

type TaskBase = {
  id: string;
  title: string;
  prompt: Md;
  /** Points awarded automatically on submission (0 for purely reviewed tasks). */
  points: number;
  /** Optional Game-Master rubric review for interpretive work. */
  review?: Review;
  /** Short reinforcement shown with the result: why the correct approach matters. Never the answer itself. */
  why: string;
};

export type Task = TaskBase &
  (
    | { kind: "single"; options: Option[] }
    | { kind: "multi"; options: Option[] }
    | { kind: "grid"; rows: Option[]; columns: GridColumn[]; initial?: Record<string, Record<string, string | number | boolean>> }
    | { kind: "order"; items: Option[]; pool?: boolean }
    | { kind: "sql"; sandbox: string; starter: string; expect: Md }
    | { kind: "code"; runner: string; language: string; fileName: string; template: string; slots: { id: string; initial: string; label: string }[]; tests: CodeTest[]; context?: Md }
    | { kind: "testcases"; runner: string; fields: GridColumn[]; outcomes: string[]; minRows: number; maxRows: number }
    | { kind: "diagram"; dialect: Dialect; starter: string; palette: string[]; help: Md }
    | { kind: "text"; minWords: number; placeholder?: string }
    | { kind: "stories"; minStories: number; maxStories: number; minCriteria: number }
    | { kind: "form"; fields: FormField[]; repeat?: { min: number; max: number; noun: string } }
    | { kind: "linereview"; files: CodeFile[]; categories?: string[]; maxFlags: number }
    | { kind: "terminal"; repoResource: string; goal: Md }
    | { kind: "api"; service: string; goals: Option[]; presets: ApiRequest[] }
    | { kind: "pipeline"; dataset: string; slots: Option[] }
  );

export type TaskKind = Task["kind"];

export type ApiRequest = { method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; path: string; headers: Record<string, string>; body: string };
export type ApiResponse = { status: number; headers: Record<string, string>; body: string; trace?: string[] };

export type ActivityContent = {
  key: string;
  stage: number;
  /** URL segment: "investigation" for a shared activity, "core" for a shared core, or the track id. */
  part: string;
  track: Track | null;
  title: string;
  /** Who the participant is acting as in this activity. */
  role: string;
  minutes: number;
  intro: {
    epigraph?: { text: string; source: string };
    narrative: Md;
    briefing: Md;
    objective: string;
    deliverables: string[];
  };
  /** Honest notes about what the simulated tools do and do not execute. */
  tools: string[];
  resources: Resource[];
  tasks: Task[];
  /** Investigative outcome shown after submission. Must not reveal historical solutions. */
  outcome: Md;
  contentVersion: number;
};

export type StageContent = {
  position: number;
  numeral: string;
  title: string;
  description: string;
  config: "shared" | "track_specific";
  /** Admin-only: which curriculum week it tests and when it runs. */
  internalLabel: string;
  activities: ActivityContent[];
};

/* ---------- Answer shapes (what the workspace saves and submits, per task kind) ---------- */

export type GridAnswer = Record<string, Record<string, string | number | boolean>>;
export type StoryAnswer = { title: string; asA: string; iWant: string; soThat: string; criteria: string[] };
export type LineFlag = { file: string; line: number; category?: string; note?: string };
export type ApiHistoryEntry = { request: ApiRequest; response: ApiResponse; at: string };

export type TaskAnswer =
  | { kind: "single"; value: string }
  | { kind: "multi"; values: string[] }
  | { kind: "grid"; cells: GridAnswer }
  | { kind: "order"; order: string[] }
  | { kind: "sql"; query: string }
  | { kind: "code"; slots: Record<string, string> }
  | { kind: "testcases"; rows: Record<string, string | number>[] }
  | { kind: "diagram"; source: string }
  | { kind: "text"; text: string }
  | { kind: "stories"; stories: StoryAnswer[] }
  | { kind: "form"; entries: Record<string, string>[] }
  | { kind: "linereview"; flags: LineFlag[] }
  | { kind: "terminal"; commands: string[] }
  | { kind: "api"; history: ApiHistoryEntry[]; goals: Record<string, number> }
  | { kind: "pipeline"; slots: Record<string, import("./engine/frame").Op[]> };

export type Answers = Record<string, TaskAnswer>;

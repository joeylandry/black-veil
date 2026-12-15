import type { ApiRequest, ApiResponse, CodeTest } from "../types";
import type { GitState } from "../engine/git";
import type { Op } from "../engine/frame";

/** A cell answer is accepted if it equals one of the listed values, or (numbers) is within tolerance. */
export type Accept = string | number | boolean | (string | number | boolean)[] | { num: number; tol: number };

export type EdgeRule = { from: string | string[]; to: string | string[]; inherit?: boolean; undirected?: boolean; cards?: Record<string, string[]> };
export type MessageRule = { from: string; to: string | string[] };

export type TaskKey =
  | { kind: "single"; answer: string }
  | { kind: "multi"; answers: string[] }
  | { kind: "grid"; cells: Record<string, Record<string, Accept>> }
  | { kind: "order"; order?: string[]; before?: [string, string][] }
  | { kind: "sql"; reference: string; required?: number[]; ordered?: boolean }
  | { kind: "code"; hidden: CodeTest[] }
  | { kind: "testcases"; partitions: { id: string; label: string; match: (input: Record<string, unknown>) => boolean }[] }
  | { kind: "diagram"; nodes?: string[]; edges?: EdgeRule[]; forbidden?: EdgeRule[]; messages?: MessageRule[]; forbiddenMessages?: MessageRule[] }
  | { kind: "text" }
  | { kind: "stories" }
  | { kind: "form"; fields?: Record<string, string[]>; coverage?: { field: string; groups: string[][] } }
  | { kind: "linereview"; flags: Record<string, Record<number, string[]>>; neutral?: Record<string, number[]> }
  | { kind: "terminal"; checks: { id: string; label: string; test: (state: GitState) => boolean }[] }
  | { kind: "api"; goals: Record<string, (req: ApiRequest, res: ApiResponse) => boolean> }
  | { kind: "pipeline"; slots: Record<string, { reference: Op[]; compare: "rows" | { set: string } }> };

export type ActivityKeys = Record<string, TaskKey>;

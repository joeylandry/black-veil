import type { ActivityContent, Answers, Task, TaskAnswer } from "@/simulations/types";
import type { SandboxTable } from "@/simulations/data/sandbox-types";

export type SandboxMeta = Record<string, { title: string; tables: SandboxTable[] }>;

/** What every task editor can see besides its own answer. */
export type Ctx = {
  activityId: string;
  content: ActivityContent;
  answers: Answers;
  sandboxes: SandboxMeta;
  readOnly: boolean;
};

export type TaskProps<K extends Task["kind"]> = {
  task: Extract<Task, { kind: K }>;
  answer: Extract<TaskAnswer, { kind: K }> | undefined;
  set: (a: Extract<TaskAnswer, { kind: K }>) => void;
  ctx: Ctx;
};

/** The answer a task starts with when the participant has not touched it. Choice tasks start unanswered. */
export function defaultAnswer(task: Task): TaskAnswer | undefined {
  switch (task.kind) {
    case "grid":
      return task.initial ? { kind: "grid", cells: structuredClone(task.initial) } : undefined;
    case "sql":
      return { kind: "sql", query: task.starter };
    case "code":
      return { kind: "code", slots: Object.fromEntries(task.slots.map((s) => [s.id, s.initial])) };
    case "diagram":
      return { kind: "diagram", source: task.starter };
    case "form":
      return { kind: "form", entries: Array.from({ length: Math.max(1, task.repeat?.min ?? 1) }, () => ({})) };
    default:
      return undefined;
  }
}

export function initialAnswers(content: ActivityContent, saved: Answers | undefined): Answers {
  const out: Answers = {};
  for (const t of content.tasks) {
    const a = saved?.[t.id] ?? defaultAnswer(t);
    if (a && a.kind === t.kind) out[t.id] = a;
  }
  return out;
}

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

/** Whether a task has been worked on enough to count as answered (for the progress list; grading is separate). */
export function taskStatus(task: Task, a: TaskAnswer | undefined): "empty" | "started" | "done" {
  if (!a) return "empty";
  switch (a.kind) {
    case "single":
      return a.value ? "done" : "empty";
    case "multi":
      return a.values.length ? "done" : "empty";
    case "grid": {
      if (task.kind !== "grid") return "empty";
      if (task.initial && JSON.stringify(a.cells) === JSON.stringify(task.initial)) return "empty";
      const need = task.rows.length * task.columns.filter((c) => c.type !== "check").length;
      const have = task.rows.reduce((n, r) => n + task.columns.filter((c) => c.type !== "check" && a.cells[r.id]?.[c.id] !== undefined && a.cells[r.id]?.[c.id] !== "").length, 0);
      return have === 0 ? "empty" : have >= need ? "done" : "started";
    }
    case "order":
      return a.order.length ? "done" : "empty";
    case "sql":
      return task.kind === "sql" && a.query.trim() && a.query.trim() !== task.starter.trim() ? "done" : "empty";
    case "code":
      return task.kind === "code" && task.slots.some((s) => (a.slots[s.id] ?? s.initial).trim() !== s.initial.trim()) ? "done" : "empty";
    case "testcases":
      return task.kind === "testcases" ? (a.rows.length >= task.minRows ? "done" : a.rows.length ? "started" : "empty") : "empty";
    case "diagram":
      return task.kind === "diagram" && a.source.trim() !== task.starter.trim() ? "done" : "empty";
    case "text":
      return task.kind === "text" ? (words(a.text) >= task.minWords ? "done" : a.text.trim() ? "started" : "empty") : "empty";
    case "stories":
      return task.kind === "stories" ? (a.stories.length >= task.minStories ? "done" : a.stories.length ? "started" : "empty") : "empty";
    case "form": {
      const filled = a.entries.filter((e) => Object.values(e).some((v) => String(v).trim())).length;
      const min = task.kind === "form" ? task.repeat?.min ?? 1 : 1;
      return filled >= min ? "done" : filled ? "started" : "empty";
    }
    case "linereview":
      return a.flags.length ? "done" : "empty";
    case "terminal":
      return a.commands.length ? "done" : "empty";
    case "api": {
      const goals = task.kind === "api" ? task.goals.length : 0;
      const n = Object.keys(a.goals).length;
      return n >= goals ? "done" : n || a.history.length ? "started" : "empty";
    }
    case "pipeline": {
      const slots = task.kind === "pipeline" ? task.slots.length : 0;
      const n = Object.values(a.slots).filter((ops) => ops.length).length;
      return n >= slots ? "done" : n ? "started" : "empty";
    }
  }
}

export { words };

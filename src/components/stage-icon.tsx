import type { StageView } from "@/server/program";

/** Colour for a stage's status label: red not started, amber in progress, green done, blue up next, grey otherwise. */
export function statusTone(stage: Pick<StageView, "label">): "red" | "amber" | "green" | "blue" | "muted" {
  switch (stage.label) {
    case "Not started":
      return "red";
    case "In progress":
      return "amber";
    case "Complete":
    case "Restored":
      return "green";
    case "Up next":
      return "blue";
    default:
      return "muted";
  }
}

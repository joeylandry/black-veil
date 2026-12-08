import { IconCloud, IconCloudUp, IconDatabase, IconFlag } from "@/components/icons";
import type { StageView } from "@/server/program";

/** Pipeline icon: the active stage is "uploading", the next ones "queued", later ones "awaiting", the last a flag. */
export function StageIcon({ stage, total }: { stage: StageView; total: number }) {
  if (stage.position === total) return <IconFlag size={24} />;
  if (stage.status === "active") return <IconCloudUp size={26} />;
  if (stage.status === "closed") return <IconDatabase size={24} />;
  return stage.label === "Up next" ? <IconDatabase size={24} /> : <IconCloud size={26} />;
}

export function stageSubline(stage: StageView) {
  if (stage.status === "active") return stage.mine === "complete" ? "Records restored" : stage.mine === "in_progress" ? "Restoring records…" : "Ready to begin";
  if (stage.status === "closed") return stage.mine === "complete" ? "Restored" : "Restoration closed";
  return stage.label === "Up next" ? "Queued for upload" : "Awaiting restoration";
}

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

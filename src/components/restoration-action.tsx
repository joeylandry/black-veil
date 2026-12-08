import Link from "next/link";
import { IconArrowRight, IconTerminal } from "@/components/icons";
import type { StageView } from "@/server/program";

/**
 * The one primary action for a restoration, chosen from real state. Opens the next incomplete activity's
 * launch link when one is configured; otherwise there is honestly nothing to launch yet.
 */
export function RestorationAction({ stage, fallbackHref }: { stage: StageView; fallbackHref?: string }) {
  const next = stage.activities.find((a) => !a.done && a.launchUrl) ?? stage.activities.find((a) => a.launchUrl);
  const label =
    stage.status === "closed" || stage.mine === "complete"
      ? "Review Restoration"
      : stage.mine === "in_progress"
        ? "Continue Restoration"
        : "Begin Restoration";
  if (stage.status === "queued") {
    return <p className="muted" style={{ margin: 0 }}>This restoration has not opened yet.</p>;
  }
  if (!next?.launchUrl) {
    if (fallbackHref) {
      return (
        <Link className="btn btn-primary btn-lg" href={fallbackHref} style={{ minWidth: 300 }}>
          <IconTerminal /> <span className="grow">{label}</span> <IconArrowRight />
        </Link>
      );
    }
    return (
      <div className="action-pending">
        <button type="button" className="btn btn-primary btn-lg" disabled style={{ minWidth: 300 }}>
          <IconTerminal /> <span className="grow">{label}</span> <IconArrowRight />
        </button>
        <p className="faint">Activity details will appear here when they are published.</p>
      </div>
    );
  }
  return (
    <a className="btn btn-primary btn-lg btn-block" href={next.launchUrl} target="_blank" rel="noopener noreferrer">
      <IconTerminal /> <span className="grow">{label}</span> <IconArrowRight />
    </a>
  );
}

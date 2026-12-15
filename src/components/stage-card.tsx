import { IconInfo } from "@/components/icons";
import { RestorationAction } from "@/components/restoration-action";
import { statusTone } from "@/components/stage-icon";
import { TrackTabs } from "@/components/track-tabs";
import type { StageView } from "@/server/program";

/**
 * The restoration card shared by Home (Current Restoration) and the Restoration Bench detail panel:
 * status badge, title, restoration progress, track tabs where a stage has one simulation per track (Restoration
 * Bench only), and the one primary action.
 */
export function StageCard({
  stage,
  eyebrow,
  fallbackHref,
  titleId,
  showTracks = true,
}: {
  stage: StageView;
  eyebrow: string;
  fallbackHref?: string;
  titleId: string;
  /** Show both tracks' tabs (Restoration Bench). Home shows only the action for the participant's own track. */
  showTracks?: boolean;
}) {
  const queued = stage.status === "queued";
  const tone = queued ? "blue" : statusTone(stage);
  return (
    <>
      <div className="section-head">
        <p className="eyebrow">{eyebrow}</p>
        {stage.status === "active" && stage.mine === "not_started" ? (
          // Hovering the badge or the icon shows the same warning.
          <span className="status-wrap info-tip">
            <span className={`status tone-${tone}`} aria-describedby={`${titleId}-tip`}>{stage.label}</span>
            <button type="button" className="info-tip-btn" aria-label="About this restoration" aria-describedby={`${titleId}-tip`}>
              <IconInfo size={16} />
            </button>
            <span role="tooltip" id={`${titleId}-tip`} className="info-tip-body">
              <strong>Your office is waiting.</strong> Evidence is restored to your office when enough investigators complete this restoration. Points reflect the quality of your work, not how fast you finish.
            </span>
          </span>
        ) : (
          <span className="status-wrap">
            <span className={`status tone-${tone}`}>{queued ? "Uploading" : stage.label}</span>
          </span>
        )}
      </div>
      <h2 id={titleId}>{stage.title}</h2>
      {/* A closed restoration reads Complete; its progress bar would only contradict that. */}
      {stage.status === "active" && (
        <div className={`progress-box tone-${tone}`}>
          <header>
            <span className="label">Restoration progress</span>
            <span className={stage.pct !== null ? "value" : "faint"}>{stage.pct !== null ? `${stage.pct}%` : "Not yet configured"}</span>
          </header>
          <div className="progress" role="progressbar" aria-label="Restoration progress" aria-valuenow={stage.pct ?? 0} aria-valuemin={0} aria-valuemax={100}>
            <span style={{ width: `${stage.pct ?? 0}%` }} />
          </div>
        </div>
      )}
      {stage.trackSplit && showTracks ? (
        <TrackTabs stage={stage} fallbackHref={fallbackHref} idBase={titleId} />
      ) : (
        <RestorationAction
          stage={stage.trackSplit ? { ...stage, activities: stage.activities.filter((a) => a.track === null || a.track === stage.myTrack) } : stage}
          fallbackHref={fallbackHref}
        />
      )}
    </>
  );
}

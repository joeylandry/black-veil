import { IconCheckCircle, IconInfo } from "@/components/icons";
import { RestorationAction } from "@/components/restoration-action";
import { statusTone } from "@/components/stage-icon";
import { TrackTabs } from "@/components/track-tabs";
import type { StageView } from "@/server/program";

/**
 * The restoration card shared by Home (Current Restoration) and the Restoration Bench detail panel:
 * status badge, title, description, restoration progress, activities and the one primary action.
 */
export function StageCard({ stage, eyebrow, fallbackHref, titleId }: { stage: StageView; eyebrow: string; fallbackHref?: string; titleId: string }) {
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
      <p className="track-note">{stage.trackSplit ? (stage.activities.some((a) => a.track === null) ? "A shared investigation with a track extension" : "Separate simulations for each track") : "One simulation for both tracks"}</p>
      <p className="desc">{stage.description ?? "Details for this restoration will be published soon."}</p>
      {!queued && (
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
      {stage.trackSplit ? (
        <TrackTabs stage={stage} fallbackHref={fallbackHref} idBase={titleId} />
      ) : (
        <>
          {stage.activities.length > 1 && (
            <ul className="activity-list" aria-label="Activities">
              {stage.activities.map((a) => (
                <li key={a.id}>
                  <IconCheckCircle size={18} className={a.done ? "done" : ""} />
                  {a.title}
                </li>
              ))}
            </ul>
          )}
          <RestorationAction stage={stage} fallbackHref={fallbackHref} />
        </>
      )}
    </>
  );
}

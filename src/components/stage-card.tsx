import { IconInfo } from "@/components/icons";
import { Dots } from "@/components/pipeline";
import { RestorationAction } from "@/components/restoration-action";
import { statusTone } from "@/components/stage-icon";
import { TrackTabs } from "@/components/track-tabs";
import type { StageView } from "@/server/program";

/** Aggregate office progress towards the evidence batch a restoration unlocks (see regionProgressForStage). */
export type OfficeProgress = { released: boolean; pct: number | null; threshold: number };

/**
 * The note behind the status badge on an open restoration: a nudge to finish while it is still to do, and once
 * the participant has finished, a call to rally their office while its evidence is still locked. The nudge says
 * finishing faster earns more points: the intended scoring, which src/server/scores.ts does not apply yet.
 */
function stageTip(stage: StageView, office: OfficeProgress | null): { title: string; body: string; dots?: boolean } | null {
  if (stage.status !== "active") return null;
  if (stage.mine !== "complete") {
    return {
      title: "Time is ticking",
      dots: true,
      body: "The faster you complete this restoration, the more points you earn. Finishing also brings your office's evidence closer to being restored.",
    };
  }
  if (!office || office.released) return null;
  if (office.pct !== null && office.pct >= office.threshold) {
    return { title: "Your office made it.", body: "Enough investigators have finished this restoration. The evidence will be restored to your office shortly." };
  }
  const standing = office.pct === null ? "" : ` Your office is at ${Math.round(office.pct)}% of the ${Math.round(office.threshold)}% needed.`;
  return {
    title: "Your office still needs you.",
    body: `You're done, but the evidence stays locked until enough investigators in your office finish too.${standing} Encourage your classmates to complete theirs so everyone can unlock it.`,
  };
}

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
  office = null,
}: {
  stage: StageView;
  eyebrow: string;
  fallbackHref?: string;
  titleId: string;
  /** Show both tracks' tabs (Restoration Bench). Home shows only the action for the participant's own track. */
  showTracks?: boolean;
  /** The participant's office standing on the evidence this restoration unlocks (only needed once they have finished it). */
  office?: OfficeProgress | null;
}) {
  const queued = stage.status === "queued";
  const tone = queued ? "blue" : statusTone(stage);
  const tip = stageTip(stage, office);
  return (
    <>
      <div className="section-head">
        <p className="eyebrow">{eyebrow}</p>
        {tip ? (
          // Hovering the badge or the icon shows the same note.
          <span className={`status-wrap info-tip tone-${tone}`}>
            <span className={`status tone-${tone}`} aria-describedby={`${titleId}-tip`}>{stage.label}</span>
            <button type="button" className="info-tip-btn" aria-label="About this restoration" aria-describedby={`${titleId}-tip`}>
              <IconInfo size={16} />
            </button>
            <span role="tooltip" id={`${titleId}-tip`} className="info-tip-body">
              <strong>{tip.title}{tip.dots && <Dots />}</strong> {tip.body}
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

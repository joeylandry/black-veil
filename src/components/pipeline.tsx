import Link from "next/link";
import type { StageView } from "@/server/program";
import { StageIcon, statusTone } from "./stage-icon";

type Tone = ReturnType<typeof statusTone>;

/**
 * How a stage reads in the pipeline. The open stage says "Available" until the participant starts it; stages
 * that have not opened yet all read "Uploading", with a decorative upload ring that is fuller for the stage
 * opening soonest. The ring is atmosphere only: it reflects queue order, not any recorded progress.
 */
function pipelineView(s: StageView, upcomingIndex: number, upcomingCount: number): { label: string; tone: Tone; upload: number | null } {
  if (s.status === "queued") {
    const pct = Math.round(82 - (upcomingIndex * 72) / Math.max(1, upcomingCount - 1));
    return { label: "Uploading", tone: "blue", upload: upcomingCount === 1 ? 82 : pct };
  }
  if (s.status === "active" && s.mine === "not_started") return { label: "Available", tone: "green", upload: null };
  return { label: s.label, tone: statusTone(s), upload: null };
}

function UploadRing({ pct }: { pct: number }) {
  const r = 14;
  const c = 2 * Math.PI * r;
  return (
    <span className="upload-ring" role="img" aria-label={`Uploading, ${pct}%`}>
      <svg viewBox="0 0 34 34" width="34" height="34" aria-hidden>
        <circle cx="17" cy="17" r={r} className="track" />
        <circle cx="17" cy="17" r={r} className="bar" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} />
      </svg>
      <span className="pct">{pct}</span>
    </span>
  );
}

function Subline({ s }: { s: StageView }) {
  if (s.status === "active") {
    if (s.mine === "complete") return <>Records restored</>;
    return (
      <>
        Restoring records
        <span className="dots" aria-hidden>
          <span>.</span>
          <span>.</span>
          <span>.</span>
        </span>
      </>
    );
  }
  if (s.status === "closed") return <>{s.mine === "complete" ? "Restored" : "Restoration closed"}</>;
  return <>Uploading records</>;
}

/** The restoration pipeline: a vertical list of stages. Completion bars appear only where real data backs them. */
export function Pipeline({ stages, selectedId, linkTo, showSubline = true }: { stages: StageView[]; selectedId?: string; linkTo?: (s: StageView) => string; showSubline?: boolean }) {
  const upcoming = stages.filter((s) => s.status === "queued");
  return (
    <ol className="pipeline">
      {stages.map((s) => {
        const view = pipelineView(s, upcoming.indexOf(s), upcoming.length);
        const cls = s.status === "active" ? "is-active" : s.status === "closed" && s.mine === "complete" ? "is-done" : "";
        const inner = (
          <>
            <span className="ico">{view.upload !== null ? <UploadRing pct={view.upload} /> : <StageIcon stage={s} total={stages.length} />}</span>
            <span>
              <strong>{s.title}</strong>
              {showSubline && (
                <span className="sub">
                  <Subline s={s} />
                </span>
              )}
            </span>
            <span className="pipeline-meta">
              <span className={`status tone-${view.tone}`}>{view.label}</span>
            </span>
            {s.status === "active" && s.pct !== null && (
              <span className="progress thin" role="progressbar" aria-valuenow={s.pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${s.title} progress`}>
                <span style={{ width: `${s.pct}%` }} />
              </span>
            )}
          </>
        );
        return (
          <li key={s.id} className={`${cls} tone-${view.tone}`}>
            <span className="node" aria-hidden />
            {linkTo ? (
              <Link className="pipeline-card" href={linkTo(s)} aria-current={s.id === selectedId ? "true" : undefined} scroll={false}>
                {inner}
              </Link>
            ) : (
              <div className="pipeline-card">{inner}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

import Link from "next/link";
import { IconCloudUp } from "@/components/icons";
import type { StageView } from "@/server/program";
import { statusTone } from "./stage-icon";

type Tone = ReturnType<typeof statusTone>;

/**
 * How a stage reads in the pipeline. The open stage says "Available" until the participant starts it; stages
 * that have not opened yet all read "Uploading", with a decorative upload ring that is fuller for the stage
 * opening soonest, with the upload icon inside it. The ring is atmosphere only: it reflects queue order, not any
 * recorded progress. Stages that have opened show no icon and a larger title. Only the open stage is clickable.
 * A closed stage, or one the participant has finished, reads "Complete".
 */
function pipelineView(s: StageView, upcomingIndex: number, upcomingCount: number): { label: string; tone: Tone; upload: number | null } {
  if (s.status === "queued") {
    const pct = Math.round(82 - (upcomingIndex * 72) / Math.max(1, upcomingCount - 1));
    return { label: "Uploading", tone: "blue", upload: upcomingCount === 1 ? 82 : pct };
  }
  if (s.status === "closed" || s.mine === "complete") return { label: "Complete", tone: "green", upload: null };
  if (s.status === "active" && s.mine === "not_started") return { label: "Available", tone: "green", upload: null };
  return { label: s.label, tone: statusTone(s), upload: null };
}

function UploadRing({ pct }: { pct: number }) {
  const r = 14;
  const c = 2 * Math.PI * r;
  return (
    <span className="upload-ring" role="img" aria-label="Uploading">
      <svg viewBox="0 0 34 34" width="34" height="34" aria-hidden>
        <circle cx="17" cy="17" r={r} className="track" />
        <circle cx="17" cy="17" r={r} className="bar" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} />
      </svg>
      <IconCloudUp size={15} aria-hidden />
    </span>
  );
}

/** Three dots that fade in one after another (reduced motion: shown still). */
export function Dots() {
  return (
    <span className="dots" aria-hidden>
      <span>.</span>
      <span>.</span>
      <span>.</span>
    </span>
  );
}

/**
 * The restoration pipeline: a vertical timeline of stages. Finished stages and the current one share a green node; only the
 * participant's current stage pulses, and the line fills in green from the first stage down to the current one
 * (or to the last finished stage when there is no current one). Completion bars appear only where real data backs them.
 */
export function Pipeline({ stages, selectedId, linkTo }: { stages: StageView[]; selectedId?: string; linkTo?: (s: StageView) => string }) {
  const upcoming = stages.filter((s) => s.status === "queued");
  const currentIndex = stages.findIndex((s) => s.isCurrent);
  const isDone = (s: StageView) => s.status === "closed" || (s.status === "active" && s.mine === "complete");
  const fillTo = currentIndex >= 0 ? currentIndex : stages.findLastIndex(isDone);
  return (
    <ol className="pipeline">
      {stages.map((s, i) => {
        const view = pipelineView(s, upcoming.indexOf(s), upcoming.length);
        const node = isDone(s) ? "is-done" : s.isCurrent ? "is-current" : "";
        // The line above this node is filled when it leads to a filled stage, the line below when it leads onward to one.
        const line = `${i > 0 && i <= fillTo ? "line-in" : ""} ${i < fillTo ? "line-out" : ""}`;
        const cls = `${s.status === "active" ? "is-active" : ""} ${node} ${line}`;
        const opened = view.upload === null;
        const inner = (
          <>
            {!opened && <span className="ico"><UploadRing pct={view.upload!} /></span>}
            <strong>{s.title}</strong>
            <span className="pipeline-meta">
              <span className={`status tone-${view.tone}`}>
                {view.label}
                {view.upload !== null && <Dots />}
              </span>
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
            {/* Only the open restoration can be selected; stages not yet open are display only. */}
            {linkTo && s.status === "active" ? (
              <Link className={`pipeline-card${opened ? " is-open" : ""}`} href={linkTo(s)} aria-current={s.id === selectedId ? "true" : undefined} scroll={false}>
                {inner}
              </Link>
            ) : (
              <div className={`pipeline-card${opened ? " is-open" : ""}`}>{inner}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

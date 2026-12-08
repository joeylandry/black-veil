import Link from "next/link";
import type { StageView } from "@/server/program";
import { StageIcon, stageSubline, statusTone } from "./stage-icon";

/** The restoration pipeline: a vertical list of stages. Progress bars appear only where real data backs them. */
export function Pipeline({ stages, selectedId, linkTo, showSubline = true }: { stages: StageView[]; selectedId?: string; linkTo?: (s: StageView) => string; showSubline?: boolean }) {
  return (
    <ol className="pipeline">
      {stages.map((s) => {
        const cls = s.status === "active" ? "is-active" : s.status === "closed" && s.mine === "complete" ? "is-done" : "";
        const inner = (
          <>
            <span className="ico">
              <StageIcon stage={s} total={stages.length} />
            </span>
            <span>
              <strong>{s.title}</strong>
              {showSubline && <span className="sub">{stageSubline(s)}</span>}
            </span>
            <span className="pipeline-meta">
              {s.status === "active" && <span className="pulse" aria-hidden />}
              <span className={`status tone-${statusTone(s)}`}>{s.label}</span>
            </span>
            {s.status === "active" && s.pct !== null && (
              <span className="progress thin" role="progressbar" aria-valuenow={s.pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${s.title} progress`}>
                <span style={{ width: `${s.pct}%` }} />
              </span>
            )}
          </>
        );
        return (
          <li key={s.id} className={`${cls} tone-${statusTone(s)}`}>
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

import type { RegionProgress } from "@/server/releases";

/** One office × batch cell: release state plus progress toward the threshold rule. */
export function ReleaseCell({ p }: { p: RegionProgress }) {
  return (
    <div className="release-cell">
      <span className={`chip ${p.status === "released" ? "chip-green" : p.held ? "chip-red" : ""}`}>
        {p.status === "released" ? "Released" : p.held ? "On hold" : "Withheld"}
      </span>
      {p.status === "released" ? (
        <small className="faint">{p.source ?? "—"}{p.releasedAt ? ` · ${p.releasedAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : ""}</small>
      ) : p.pct !== null ? (
        <>
          <span className="mini-bar" aria-hidden><span style={{ width: `${Math.min(100, (p.pct / p.threshold) * 100)}%` }} /></span>
          <small className="faint">{p.completers}/{p.denominator} · {p.pct}% of {p.threshold}%</small>
        </>
      ) : (
        <small className="faint">{!p.linkedStageId ? "No linked stage" : p.denominator === null ? "Roster size not set" : p.denominator === 0 ? "No participants" : "No required activities"}</small>
      )}
      {p.readyItems === 0 && <small className="faint">No documents ready</small>}
    </div>
  );
}

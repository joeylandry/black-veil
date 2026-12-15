import Link from "next/link";
import type { CriterionResult } from "@/lib/db/schema";
import type { ActivityContent } from "@/simulations/types";
import { Md } from "./md";

type Progress = { batchNumber: number; released: boolean; completers: number | null; denominator: number | null; pct: number | null; threshold: number } | null;

const STATUS: Record<CriterionResult["status"], { label: string; tone: string }> = {
  met: { label: "Met", tone: "tone-green" },
  partial: { label: "Partly met", tone: "tone-amber" },
  not_met: { label: "Not met", tone: "tone-red" },
  pending: { label: "Awaiting review", tone: "tone-muted" },
};

const fmt = (n: number) => (Math.round(n * 100) / 100).toLocaleString("en-US", { maximumFractionDigits: 2 });

export function SimulationResults(props: {
  content: ActivityContent;
  role: "primary" | "secondary";
  criteria: CriterionResult[];
  autoPoints: number;
  autoMax: number;
  reviewPoints: number | null;
  reviewMax: number;
  reviewStatus: "not_required" | "pending" | "reviewed";
  reviewComment: string | null;
  activityPoints: number | null;
  bonusPct: number;
  submittedAt: Date;
  progress: Progress;
  otherTrack: { href: string; label: string; locked: boolean } | null;
  workHref: string;
  backHref: string;
}) {
  const { content } = props;
  const max = props.autoMax + props.reviewMax;
  const earned = props.autoPoints + (props.reviewPoints ?? 0);
  const fraction = max > 0 ? earned / max : 1;
  const pending = props.reviewStatus === "pending";
  const scale = props.role === "secondary" ? props.bonusPct / 100 : 1;
  const points = props.activityPoints === null ? null : props.activityPoints * fraction * scale;
  const why = content.tasks.filter((t) => t.why);

  return (
    <div className="sim-shell">
      <header className="sim-head">
        <div>
          <p className="eyebrow">{props.role === "secondary" ? "Bonus track · submitted" : "Restoration submitted"}</p>
          <h1 className="page-title sim-title">{content.title}</h1>
          <p className="faint">
            Submitted {props.submittedAt.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} UTC
          </p>
        </div>
        <div className="sim-head-actions">
          <Link className="btn btn-sm" href={props.workHref}>View your submitted work</Link>
          <Link className="btn btn-sm btn-ghost" href={props.backHref}>Back to the bench</Link>
        </div>
      </header>

      <div className="sim-results">
        <section className="panel panel-pad sim-outcome" aria-labelledby="outcome-title">
          <h2 className="sim-h2" id="outcome-title">Outcome</h2>
          <Md text={content.outcome} />
        </section>

        <section className="panel panel-pad sim-score" aria-labelledby="score-title">
          <h2 className="sim-h2" id="score-title">Your result</h2>
          <div className="stat-grid sim-stats">
            <div className="stat">
              <span className="field-label">Marks</span>
              <span className="stat-value">
                {fmt(earned)} <span className="faint">/ {fmt(max)}</span>
              </span>
              {pending && <span className="faint">{fmt(props.reviewMax)} marks awaiting review</span>}
            </div>
            {points !== null && (
              <div className="stat">
                <span className="field-label">{props.role === "secondary" ? "Bonus points" : "Points"}</span>
                <span className="stat-value">{fmt(points)}</span>
                <span className="faint">
                  {pending ? "provisional until review · " : ""}
                  {props.role === "secondary" ? `${props.bonusPct}% of ${props.activityPoints} × your marks` : `${props.activityPoints} × your marks`}
                </span>
              </div>
            )}
          </div>
          {props.reviewStatus === "reviewed" && props.reviewComment && (
            <blockquote className="sim-gm-comment">
              <p className="field-label">Game Master&apos;s comment</p>
              <p>{props.reviewComment}</p>
            </blockquote>
          )}
          <p className="sim-hint">Points reflect the quality of the work, not the time taken.</p>
        </section>

        <section className="panel panel-pad" aria-labelledby="criteria-title">
          <h2 className="sim-h2" id="criteria-title">Assessment</h2>
          <ul className="sim-criteria">
            {props.criteria.map((c) => (
              <li key={c.id}>
                <div className="sim-criterion-head">
                  <span className={`status ${STATUS[c.status].tone}`}>{STATUS[c.status].label}</span>
                  <strong className="grow">{c.label}</strong>
                  <span className="mono">
                    {c.points === null ? "—" : fmt(c.points)} / {fmt(c.max)}
                  </span>
                </div>
                {c.feedback && <p className="faint">{c.kind === "review" ? `Reviewed for: ${c.feedback}` : c.feedback}</p>}
              </li>
            ))}
          </ul>
        </section>

        {why.length > 0 && (
          <section className="panel panel-pad" aria-labelledby="why-title">
            <h2 className="sim-h2" id="why-title">Why it matters</h2>
            <dl className="sim-why">
              {why.map((t) => (
                <div key={t.id}>
                  <dt>{t.title}</dt>
                  <dd>{t.why}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {props.role === "primary" && (
          <section className="panel panel-pad" aria-labelledby="office-title">
            <h2 className="sim-h2" id="office-title">Your office</h2>
            {props.progress ? (
              props.progress.released ? (
                <p>
                  Evidence Batch {String(props.progress.batchNumber).padStart(2, "0")} has been restored to your office.{" "}
                  <Link className="link link-gold" href="/evidence">Open the evidence archive</Link>
                </p>
              ) : props.progress.pct === null ? (
                <p>
                  Evidence Batch {String(props.progress.batchNumber).padStart(2, "0")} is restored to your office when {Math.round(props.progress.threshold)}% of its investigators have completed this restoration.
                </p>
              ) : (
                <>
                  <p>
                    {props.progress.completers} of {props.progress.denominator} investigators in your office have completed this restoration ({Math.round(props.progress.pct)}%). Evidence Batch {String(props.progress.batchNumber).padStart(2, "0")} is restored when {Math.round(props.progress.threshold)}% have.
                  </p>
                  <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(props.progress.pct)} aria-label="Office progress">
                    <span style={{ width: `${Math.min(100, props.progress.pct)}%` }} />
                  </div>
                  <p className="faint">
                    <Link className="link link-gold" href="/evidence">The evidence archive</Link> shows everything already released.
                  </p>
                </>
              )
            ) : (
              <p className="faint">
                Your work counts toward your office&apos;s progress. <Link className="link link-gold" href="/evidence">Open the evidence archive</Link>
              </p>
            )}
          </section>
        )}

        {props.otherTrack && (
          <section className="panel panel-pad sim-bonus" aria-labelledby="bonus-title">
            <h2 className="sim-h2" id="bonus-title">Optional bonus</h2>
            <p>
              The {props.otherTrack.label} track tackles the same incident from the other side. It is optional, never needed for progress or evidence, and earns bonus points at {props.bonusPct}% of its usual value.
            </p>
            <Link className="btn btn-sm" href={props.otherTrack.href}>Open the {props.otherTrack.label} track</Link>
          </section>
        )}
      </div>
    </div>
  );
}

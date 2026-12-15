import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AdminHeader, Flash } from "@/components/admin/flash";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { Md } from "@/components/sim/md";
import { trackLabel } from "@/lib/tracks";
import { submissionDetail } from "@/server/admin-simulations";
import { asGameMaster } from "@/server/gm";
import { criteriaWithReview } from "@/server/simulations";
import { toPandas } from "@/simulations/engine/frame";
import type { Task, TaskAnswer } from "@/simulations/types";
import { reopenSubmissionAction, reviewSubmissionAction } from "../../../actions";

export const metadata = { title: "Submission" };

const fmt = (n: number) => (Math.round(n * 100) / 100).toLocaleString("en-US");

/** A readable rendering of one submitted answer (Game Masters only). */
function AnswerView({ task, answer }: { task: Task; answer: TaskAnswer | undefined }) {
  if (!answer) return <p className="faint">Not answered.</p>;
  const label = (id: string) => ("options" in task ? task.options.find((o) => o.id === id)?.label : "items" in task ? task.items.find((o) => o.id === id)?.label : undefined) ?? id;
  switch (answer.kind) {
    case "text":
      return <blockquote className="sim-gm-comment" style={{ whiteSpace: "pre-wrap" }}>{answer.text || <span className="faint">(empty)</span>}</blockquote>;
    case "single":
      return <p>{label(answer.value)}</p>;
    case "multi":
      return <ul className="md-list">{answer.values.map((v) => <li key={v}>{label(v)}</li>)}</ul>;
    case "order":
      return <ol className="md-list">{answer.order.map((v) => <li key={v}>{label(v)}</li>)}</ol>;
    case "grid":
      if (task.kind !== "grid") return null;
      return (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th scope="col">Item</th>{task.columns.map((c) => <th key={c.id} scope="col">{c.label}</th>)}</tr></thead>
            <tbody>
              {task.rows.map((r) => (
                <tr key={r.id}><th scope="row">{r.label}</th>{task.columns.map((c) => <td key={c.id}>{String(answer.cells[r.id]?.[c.id] ?? "—")}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "sql":
      return <pre className="sim-pre">{answer.query}</pre>;
    case "diagram":
      return <pre className="sim-pre">{answer.source}</pre>;
    case "code":
      return <pre className="sim-pre">{Object.entries(answer.slots).map(([k, v]) => `${k}: ${v}`).join("\n")}</pre>;
    case "terminal":
      return <pre className="sim-pre">{answer.commands.map((c) => `$ ${c}`).join("\n")}</pre>;
    case "pipeline":
      return <pre className="sim-pre">{Object.entries(answer.slots).map(([k, ops]) => `# ${k}\n${toPandas(ops, "orders")}`).join("\n\n")}</pre>;
    case "api":
      return (
        <ul className="md-list">
          {Object.entries(answer.goals).map(([g, i]) => {
            const h = answer.history[i];
            return <li key={g}><span className="mono">{g}</span>: {h ? `${h.request.method} ${h.request.path} → ${h.response.status}` : "—"}</li>;
          })}
          <li className="faint">{answer.history.length} requests in history</li>
        </ul>
      );
    case "testcases":
      return (
        <div className="table-wrap">
          <table className="table">
            <thead><tr>{Object.keys(answer.rows[0] ?? {}).map((k) => <th key={k} scope="col">{k}</th>)}</tr></thead>
            <tbody>{answer.rows.map((r, i) => <tr key={i}>{Object.values(r).map((v, j) => <td key={j} className="mono">{String(v)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      );
    case "linereview":
      return <ul className="md-list">{answer.flags.map((f) => <li key={`${f.file}:${f.line}`}><span className="mono">{f.file}:{f.line}</span> {f.category && <span className="chip">{f.category}</span>} {f.note}</li>)}</ul>;
    case "stories":
      return (
        <div className="stack">
          {answer.stories.map((s, i) => (
            <div key={i} className="sim-card">
              <strong>{s.title || `Story ${i + 1}`}</strong>
              <p>As a {s.asA}, I want {s.iWant}, so that {s.soThat}.</p>
              <ul className="md-list">{s.criteria.map((c, j) => <li key={j} style={{ whiteSpace: "pre-wrap" }}>{c}</li>)}</ul>
            </div>
          ))}
        </div>
      );
    case "form":
      if (task.kind !== "form") return null;
      return (
        <div className="stack">
          {answer.entries.map((e, i) => (
            <dl key={i} className="kv sim-card">
              {task.fields.map((f) => (
                <div key={f.id} style={{ display: "contents" }}>
                  <dt>{f.label}</dt>
                  <dd style={{ whiteSpace: "pre-wrap" }}>{e[f.id] || <span className="faint">—</span>}</dd>
                </div>
              ))}
            </dl>
          ))}
        </div>
      );
  }
}

export default async function SubmissionPage({ params, searchParams }: PageProps<"/admin/simulations/[activityId]/[profileId]">) {
  const { activityId, profileId } = await params;
  const sp = await searchParams;
  if (!z.uuid().safeParse(activityId).success || !z.uuid().safeParse(profileId).success) notFound();
  const d = await asGameMaster((tx) => submissionDetail(tx, activityId, profileId));
  if (!d || !d.content) notFound();
  const s = d.s;
  const answers = s.answers as Record<string, TaskAnswer>;
  const criteria = criteriaWithReview(s);
  const ratings = (s.review?.ratings ?? {}) as Record<string, number>;
  const reviewed = d.content.tasks.filter((t) => t.review);

  return (
    <div className="content admin">
      <AdminHeader title={d.participant} lede={`${d.activityTitle} · ${s.role === "secondary" ? "secondary track (bonus)" : "primary work"} · submitted ${s.submittedAt.toISOString().slice(0, 16).replace("T", " ")} UTC`}>
        <Link className="btn btn-sm" href="/admin/simulations">All submissions</Link>
      </AdminHeader>
      <Flash params={sp} />

      <section className="panel panel-pad stack">
        <dl className="kv">
          <dt>Participant</dt>
          <dd>{d.participant} · {d.email} · {trackLabel(d.track) ?? "no track"} · <Link className="link" href={`/admin/participants/${profileId}`}>profile</Link></dd>
          <dt>Automatic</dt>
          <dd>{fmt(Number(s.autoPoints))} / {fmt(Number(s.autoMax))}</dd>
          <dt>Reviewed</dt>
          <dd>{s.reviewStatus === "not_required" ? "No interpretive work" : s.reviewStatus === "pending" ? `Awaiting review (${fmt(Number(s.reviewMax))} marks)` : `${fmt(Number(s.reviewPoints ?? 0))} / ${fmt(Number(s.reviewMax))}`}</dd>
          <dt>Activity points</dt>
          <dd>{d.points ?? "—"}{s.role === "secondary" ? " (scaled by the active configuration's bonus percentage)" : ""}</dd>
        </dl>
      </section>

      {reviewed.length > 0 && (
        <form action={reviewSubmissionAction} className="panel panel-pad stack">
          <h2 className="panel-title">Rubric review</h2>
          <input type="hidden" name="activityId" value={activityId} />
          <input type="hidden" name="profileId" value={profileId} />
          {reviewed.map((t) => (
            <section key={t.id} className="stack sim-card">
              <h3 className="sim-subhead">{t.title}</h3>
              <Md text={t.prompt} className="faint" />
              <AnswerView task={t} answer={answers[t.id]} />
              <div className="form-grid">
                {t.review!.criteria.map((c) => (
                  <label key={c.id} className="field span-2">
                    <span className="field-label">{c.label} (0–{c.max})</span>
                    <input className="input" type="number" name={`rating:${t.id}:${c.id}`} min={0} max={c.max} step={0.5} required defaultValue={ratings[`${t.id}:${c.id}`] ?? ""} />
                    <small className="faint">{c.description}</small>
                  </label>
                ))}
              </div>
            </section>
          ))}
          <label className="field">
            <span className="field-label">Comment to the participant (optional)</span>
            <textarea className="input textarea" name="comment" maxLength={4000} defaultValue={s.review?.comment ?? ""} />
          </label>
          <div className="btn-row">
            <button className="btn btn-primary" type="submit">{s.reviewStatus === "reviewed" ? "Update review" : "Save review"}</button>
            <button className="btn" type="submit" name="next" value="queue">Save and return to the queue</button>
          </div>
        </form>
      )}

      <section className="panel panel-pad stack">
        <h2 className="panel-title">Assessment</h2>
        <ul className="sim-criteria">
          {criteria.map((c) => (
            <li key={c.id}>
              <div className="sim-criterion-head">
                <span className="chip">{c.status.replace("_", " ")}</span>
                <strong className="grow">{c.label}</strong>
                <span className="mono">{c.points === null ? "—" : fmt(c.points)} / {fmt(c.max)}</span>
              </div>
              {c.kind === "auto" && c.feedback && <p className="faint">{c.feedback}</p>}
            </li>
          ))}
        </ul>
      </section>

      <section className="panel panel-pad stack">
        <h2 className="panel-title">Submitted work</h2>
        {d.content.tasks.map((t) => (
          <details key={t.id} className="sim-card">
            <summary><strong>{t.title}</strong> <span className="faint">· {t.kind}</span></summary>
            <AnswerView task={t} answer={answers[t.id]} />
          </details>
        ))}
      </section>

      <section className="panel panel-pad stack">
        <h2 className="panel-title">Attempts</h2>
        <ul className="md-list">
          {d.attempts.map((a, i) => (
            <li key={i}>
              {a.createdAt.toISOString().slice(0, 16).replace("T", " ")} · {a.status} · score {a.score === null ? "—" : fmt(Number(a.score))}
            </li>
          ))}
        </ul>
        <form action={reopenSubmissionAction}>
          <input type="hidden" name="activityId" value={activityId} />
          <input type="hidden" name="profileId" value={profileId} />
          <ConfirmSubmit
            label="Reopen submission"
            danger
            reason
            title="Reopen this submission?"
            body="Use only for a technical problem. The submission, its completion and its points are removed; the participant's saved work is kept and they can submit again. Releases already made stay made. This is recorded in the audit log."
            confirmLabel="Reopen"
          />
        </form>
      </section>
    </div>
  );
}

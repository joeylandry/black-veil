import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Md } from "@/components/sim/md";
import { requireParticipant } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db/client";
import { finaleForParticipant } from "@/server/finale";
import { FinaleSubmit } from "./submit-button";
import { submitFinaleAction } from "./actions";

export const metadata: Metadata = { title: "The Final Investigation" };

export default async function FinalInvestigationPage({ searchParams }: PageProps<"/final-investigation">) {
  const user = await requireParticipant();
  const sp = await searchParams;
  const f = await finaleForParticipant(await getDb(), user.id);
  if (!f) notFound();
  const error = typeof sp.error === "string" ? sp.error : null;
  const sub = f.submission;
  const canSubmit = f.status === "open" && !sub;

  return (
    <div className="content">
      <header className="banner">
        <div>
          <h1 className="page-title">{f.title}</h1>
          <p className="page-lede">
            {f.status === "open" ? (sub ? "Your answers are in. The reveal comes when the Game Masters close the case." : "Every restoration has led here. Read the record, then give your answers — once.") : f.status === "closed" ? "Answers are closed. The reveal is coming." : "The case is closed."}
          </p>
        </div>
      </header>
      <div className="sim-shell" style={{ paddingTop: 0 }}>
        {error && <p className="notice sim-notice-error" role="alert">{error}</p>}
        {f.reveal && (
          <section className="panel panel-pad stack" aria-labelledby="reveal">
            <h2 className="sim-h2" id="reveal">The reveal</h2>
            <Md text={f.reveal} className="sim-narrative" />
          </section>
        )}
        {f.intro && (
          <section className="panel panel-pad stack">
            <Md text={f.intro} className="sim-narrative" />
          </section>
        )}
        <form action={submitFinaleAction} className="panel panel-pad stack" aria-labelledby="questions">
          <h2 className="sim-h2" id="questions">Your conclusions</h2>
          {f.questions.map((q, i) => {
            const answer = sub?.answers[q.id] ?? "";
            const mark = sub?.marks?.[q.id];
            return (
              <fieldset key={q.id} className="sim-card" style={{ margin: 0 }}>
                <legend className="sim-subhead">
                  Question {i + 1} <span className="faint">· {q.points} points</span>
                  {f.status === "revealed" && sub && <span className="faint"> · {mark === null || mark === undefined ? "not marked" : `${mark} awarded`}</span>}
                </legend>
                <Md text={q.prompt} />
                {q.kind === "choice" ? (
                  <div className="sim-choices">
                    {q.options.map((o) => (
                      <label key={o} className={`sim-choice ${answer === o ? "is-on" : ""}`}>
                        <input type="radio" name={`q:${q.id}`} value={o} defaultChecked={answer === o} disabled={!canSubmit} />
                        <span>{o}</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <textarea className="textarea" name={`q:${q.id}`} aria-label={`Answer to question ${i + 1}`} defaultValue={answer} readOnly={!canSubmit} maxLength={4000} />
                )}
              </fieldset>
            );
          })}
          {canSubmit ? (
            <FinaleSubmit />
          ) : sub ? (
            <p className="faint">
              Submitted {sub.submittedAt.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} UTC
              {f.status === "revealed" && sub.points !== null ? ` · ${sub.points} points` : ""}
            </p>
          ) : (
            <p className="faint">Answers are closed.</p>
          )}
        </form>
      </div>
    </div>
  );
}

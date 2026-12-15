"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ActivityContent, Answers, Task, TaskAnswer } from "@/simulations/types";
import { FormTask, GridTask, MultiTask, OrderTask, SingleTask, StoriesTask, TextTask } from "./basic-tasks";
import { CodeTask, SqlTask, TestcasesTask } from "./code-tasks";
import { DiagramTask } from "./diagram";
import { LineReviewTask, TerminalTask } from "./interactive-tasks";
import { Md } from "./md";
import { ResourcePanel } from "./resources";
import { type Ctx, initialAnswers, type SandboxMeta, taskStatus } from "./shared";
import { ApiTask, PipelineTask } from "./workbench-tasks";

type SaveState = "saved" | "dirty" | "saving" | "offline" | "conflict" | "error";

type Props = {
  activityId: string;
  content: ActivityContent;
  role: "primary" | "secondary";
  trackLabel: string | null;
  saved: { answers: Answers; ui?: Record<string, unknown>; revision: number } | null;
  sandboxes: SandboxMeta;
  readOnly: boolean;
  readOnlyReason: string | null;
  backHref: string;
  backLabel?: string;
};

const STORAGE = (id: string) => `bv-sim-${id}`;
const snapshot = (answers: Answers, step: number | "brief" | "review") => JSON.stringify([answers, typeof step === "number" ? step : 0]);

function TaskEditor({ task, answer, set, ctx }: { task: Task; answer: TaskAnswer | undefined; set: (a: TaskAnswer) => void; ctx: Ctx }) {
  switch (task.kind) {
    case "single": return <SingleTask task={task} answer={answer as never} set={set} ctx={ctx} />;
    case "multi": return <MultiTask task={task} answer={answer as never} set={set} ctx={ctx} />;
    case "grid": return <GridTask task={task} answer={answer as never} set={set} ctx={ctx} />;
    case "order": return <OrderTask task={task} answer={answer as never} set={set} ctx={ctx} />;
    case "sql": return <SqlTask task={task} answer={answer as never} set={set} ctx={ctx} />;
    case "code": return <CodeTask task={task} answer={answer as never} set={set} ctx={ctx} />;
    case "testcases": return <TestcasesTask task={task} answer={answer as never} set={set} ctx={ctx} />;
    case "diagram": return <DiagramTask task={task} answer={answer as never} set={set} ctx={ctx} />;
    case "text": return <TextTask task={task} answer={answer as never} set={set} ctx={ctx} />;
    case "stories": return <StoriesTask task={task} answer={answer as never} set={set} ctx={ctx} />;
    case "form": return <FormTask task={task} answer={answer as never} set={set} ctx={ctx} />;
    case "linereview": return <LineReviewTask task={task} answer={answer as never} set={set} ctx={ctx} />;
    case "terminal": return <TerminalTask task={task} answer={answer as never} set={set} ctx={ctx} />;
    case "api": return <ApiTask task={task} answer={answer as never} set={set} ctx={ctx} />;
    case "pipeline": return <PipelineTask task={task} answer={answer as never} set={set} ctx={ctx} />;
  }
}

const SAVE_LABEL: Record<SaveState, string> = {
  saved: "All work saved",
  dirty: "Unsaved changes",
  saving: "Saving…",
  offline: "Offline — saved in this browser, will retry",
  conflict: "Opened in another window",
  error: "Not saved",
};

export function SimulationWorkspace(props: Props) {
  const { activityId, content, readOnly } = props;
  const router = useRouter();
  const [answers, setAnswers] = useState<Answers>(() => initialAnswers(content, props.saved?.answers));
  const [step, setStep] = useState<number | "brief" | "review">(() => {
    const ui = props.saved?.ui;
    if (typeof ui?.step === "number" && ui.step >= 0 && ui.step < content.tasks.length) return ui.step;
    return props.saved ? 0 : "brief";
  });
  const [save, setSave] = useState<SaveState>("saved");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);
  const [showMaterials, setShowMaterials] = useState(true);
  const revision = useRef(props.saved?.revision ?? 0);
  const serverRevision = useRef<number | null>(null);
  const [initialSnapshot] = useState(() => (props.saved ? snapshot(answers, step) : null));
  const savedSnapshot = useRef<string | null>(initialSnapshot);
  const inFlight = useRef(false);
  const pending = useRef(false);
  const latest = useRef({ answers, step });
  useEffect(() => {
    latest.current = { answers, step };
  }, [answers, step]);

  /* Restore from this browser when it holds newer work than the server (e.g. the network dropped). */
  useEffect(() => {
    if (readOnly) return;
    try {
      const raw = localStorage.getItem(STORAGE(activityId));
      if (!raw) return;
      const local = JSON.parse(raw) as { answers: Answers; revision: number; dirty: boolean };
      if (local.dirty && local.revision === revision.current) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore of browser-held work after mount
        setAnswers(initialAnswers(content, local.answers));
        setRestored(true);
        setSave("dirty");
      } else if (local.revision < revision.current || !local.dirty) {
        localStorage.removeItem(STORAGE(activityId));
      }
    } catch {
      /* storage unavailable or corrupt: the server copy stands */
    }
  }, [activityId, content, readOnly]);

  const body = useCallback(() => JSON.stringify({ state: { answers: latest.current.answers, ui: { step: typeof latest.current.step === "number" ? latest.current.step : 0 } }, revision: revision.current }), []);

  const flush = useCallback(async () => {
    if (readOnly) return;
    if (inFlight.current) {
      pending.current = true;
      return;
    }
    inFlight.current = true;
    pending.current = false;
    setSave("saving");
    const sent = snapshot(latest.current.answers, latest.current.step);
    try {
      const res = await fetch(`/api/simulations/${activityId}/draft`, { method: "PUT", headers: { "content-type": "application/json" }, body: body() });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        revision.current = data.revision;
        savedSnapshot.current = sent;
        setSaveError(null);
        setSave(pending.current ? "dirty" : "saved");
        try {
          localStorage.setItem(STORAGE(activityId), JSON.stringify({ answers: latest.current.answers, revision: revision.current, dirty: pending.current }));
        } catch {}
      } else if (res.status === 409) {
        setSave("conflict");
        setSaveError(data.error ?? "Your work changed in another window.");
        serverRevision.current = typeof data.revision === "number" ? data.revision : null;
        pending.current = false;
      } else {
        setSave("error");
        setSaveError(data.error ?? `Saving failed (${res.status}).`);
      }
    } catch {
      setSave("offline");
    } finally {
      inFlight.current = false;
      if (pending.current) setTimeout(() => void flushRef.current(), 0);
    }
  }, [activityId, body, readOnly]);
  const flushRef = useRef(flush);
  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  /* Debounced autosave, with a local copy written immediately. */
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (readOnly) return;
    if (savedSnapshot.current === snapshot(answers, step)) return;
    try {
      localStorage.setItem(STORAGE(activityId), JSON.stringify({ answers, revision: revision.current, dirty: true }));
    } catch {}
    const answersChanged = !savedSnapshot.current || !savedSnapshot.current.startsWith(JSON.stringify([answers]).slice(0, -1));
    if (answersChanged) setSave((s) => (s === "conflict" ? s : "dirty"));
    const t = setTimeout(() => void flush(), 1500);
    return () => clearTimeout(t);
  }, [answers, step, activityId, flush, readOnly]);

  /* Retry while offline. */
  useEffect(() => {
    if (save !== "offline" && save !== "error") return;
    const t = setTimeout(() => void flush(), 8000);
    return () => clearTimeout(t);
  }, [save, flush]);

  /* Last-chance save when the tab is hidden or closed. */
  useEffect(() => {
    if (readOnly) return;
    const onHide = () => {
      if (document.visibilityState === "hidden" && !inFlight.current && save !== "saved" && save !== "conflict") {
        const b = body();
        if (b.length < 60_000) void fetch(`/api/simulations/${activityId}/draft`, { method: "PUT", headers: { "content-type": "application/json" }, body: b, keepalive: true }).catch(() => {});
      }
    };
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (save === "dirty" || save === "saving" || save === "offline") e.preventDefault();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("beforeunload", beforeUnload);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("beforeunload", beforeUnload);
    };
  }, [activityId, body, readOnly, save]);

  const setAnswer = useCallback((id: string, a: TaskAnswer) => {
    if (readOnly) return;
    setAnswers((prev) => ({ ...prev, [id]: a }));
  }, [readOnly]);

  const ctx: Ctx = useMemo(() => ({ activityId, content, answers, sandboxes: props.sandboxes, readOnly }), [activityId, content, answers, props.sandboxes, readOnly]);
  const statuses = content.tasks.map((t) => taskStatus(t, answers[t.id]));
  const done = statuses.filter((s) => s === "done").length;
  const total = content.tasks.reduce((n, t) => n + t.points + (t.review?.max ?? 0), 0);

  /* ───────── submit ───────── */
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const submit = async () => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch(`/api/simulations/${activityId}/submit`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ answers }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSubmitError(data.error ?? `Submission failed (${res.status}).`);
        if (res.status === 409) router.refresh();
        return;
      }
      try {
        localStorage.removeItem(STORAGE(activityId));
      } catch {}
      setSave("saved");
      router.refresh();
    } catch {
      setSubmitError("Network error: your work is still saved. Try again when you are back online.");
    } finally {
      setSubmitting(false);
    }
  };

  const go = (s: number | "brief" | "review") => {
    setStep(s);
    requestAnimationFrame(() => document.getElementById("sim-main")?.focus());
  };

  const task = typeof step === "number" ? content.tasks[step] : null;

  return (
    <div className="sim-shell">
      <header className="sim-head">
        <div>
          <p className="eyebrow">
            {props.role === "secondary" ? "Bonus track" : "Restoration"} · {content.role}
          </p>
          <h1 className="page-title sim-title">{content.title}</h1>
          <p className="faint">
            About {content.minutes} minutes · {total} marks{props.trackLabel ? ` · ${props.trackLabel}` : ""}
            {props.role === "secondary" ? " · optional, earns bonus points only" : ""}
          </p>
        </div>
        <div className="sim-head-actions">
          {!readOnly && (
            <span className={`sim-save is-${save}`} role="status" aria-live="polite" title={saveError ?? undefined}>
              <span className="sim-save-dot" aria-hidden /> {SAVE_LABEL[save]}
            </span>
          )}
          <a className="btn btn-sm btn-ghost" href={props.backHref}>{props.backLabel ?? "Back to the bench"}</a>
        </div>
      </header>

      {readOnly && props.readOnlyReason && <p className="notice">{props.readOnlyReason}</p>}
      {restored && (
        <p className="notice" role="status">
          Recovered unsaved work from this browser. It will be saved to your account now.{" "}
          <button type="button" className="link link-gold" onClick={() => setRestored(false)}>Dismiss</button>
        </p>
      )}
      {(save === "conflict" || (save === "error" && saveError)) && (
        <p className="notice sim-notice-error" role="alert">
          {saveError}{" "}
          {save === "conflict" ? (
            <>
              <button type="button" className="link link-gold" onClick={() => window.location.reload()}>Load the saved version</button>
              {" · "}
              <button
                type="button"
                className="link link-gold"
                onClick={() => {
                  if (serverRevision.current === null) return window.location.reload();
                  if (!window.confirm("Replace the saved version with the work in this window?")) return;
                  revision.current = serverRevision.current;
                  serverRevision.current = null;
                  setSaveError(null);
                  void flush();
                }}
              >
                Keep the work in this window
              </button>
            </>
          ) : (
            <button type="button" className="link link-gold" onClick={() => void flush()}>Try again</button>
          )}
        </p>
      )}

      <div className={`sim-layout ${showMaterials ? "" : "is-wide"}`}>
        <nav className="sim-steps" aria-label="Tasks">
          <button type="button" className={`sim-step ${step === "brief" ? "is-on" : ""}`} aria-current={step === "brief" ? "step" : undefined} onClick={() => go("brief")}>
            <span className="sim-step-n">◆</span>
            <span>Briefing</span>
          </button>
          {content.tasks.map((t, i) => (
            <button key={t.id} type="button" className={`sim-step ${step === i ? "is-on" : ""} is-${statuses[i]}`} aria-current={step === i ? "step" : undefined} onClick={() => go(i)}>
              <span className="sim-step-n" aria-hidden>{statuses[i] === "done" ? "✓" : i + 1}</span>
              <span>
                {t.title}
                <span className="sr-only">, {statuses[i] === "done" ? "answered" : statuses[i] === "started" ? "started" : "not started"}</span>
              </span>
            </button>
          ))}
          {!readOnly && (
            <button type="button" className={`sim-step ${step === "review" ? "is-on" : ""}`} aria-current={step === "review" ? "step" : undefined} onClick={() => go("review")}>
              <span className="sim-step-n">→</span>
              <span>Review &amp; submit</span>
            </button>
          )}
          <p className="sim-steps-meta faint">
            {done} of {content.tasks.length} answered
          </p>
        </nav>

        <main id="sim-main" className="sim-main panel" tabIndex={-1}>
          {step === "brief" && (
            <article className="sim-brief">
              {content.intro.epigraph && (
                <blockquote className="sim-epigraph">
                  “{content.intro.epigraph.text}”<footer>— {content.intro.epigraph.source}</footer>
                </blockquote>
              )}
              <Md text={content.intro.narrative} className="sim-narrative" />
              <h2 className="sim-h2">Briefing</h2>
              <Md text={content.intro.briefing} />
              <h2 className="sim-h2">Objective</h2>
              <p>{content.intro.objective}</p>
              <h2 className="sim-h2">You will deliver</h2>
              <ul className="md-list">
                {content.intro.deliverables.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
              <details className="sim-tools">
                <summary>About the tools in this workspace</summary>
                <ul className="md-list">
                  {content.tools.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </details>
              <div className="sim-rules">
                <p>
                  <strong>How this is scored.</strong> Your work is assessed on the server when you submit, once. Points reflect the quality of your work, never how fast you finish. Interpretive answers are reviewed by your Game Master. Work saves automatically as you go, so you can leave and come back.
                </p>
              </div>
              <div className="btn-row">
                <button type="button" className="btn btn-primary" onClick={() => go(0)}>
                  {readOnly ? "View the tasks" : props.saved ? "Continue" : "Begin"}
                </button>
              </div>
            </article>
          )}

          {task && typeof step === "number" && (
            <article className="sim-task" aria-labelledby="task-title">
              <p className="eyebrow">
                Task {step + 1} of {content.tasks.length}
                <span className="faint"> · {task.points > 0 ? `${task.points} marks` : ""}{task.points > 0 && task.review ? " + " : ""}{task.review ? `${task.review.max} reviewed` : ""}</span>
              </p>
              <h2 className="sim-task-title" id="task-title">{task.title}</h2>
              <Md text={task.prompt} className="sim-prompt-text" />
              {task.review && (
                <details className="sim-rubric">
                  <summary>What the reviewer looks for</summary>
                  <ul>
                    {task.review.criteria.map((c) => (
                      <li key={c.id}>
                        <strong>{c.label}</strong> ({c.max}) — {c.description}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              <div className="sim-task-body">
                <TaskEditor key={task.id} task={task} answer={answers[task.id]} set={(a) => setAnswer(task.id, a)} ctx={ctx} />
              </div>
              <div className="sim-task-nav">
                <button type="button" className="btn btn-sm" onClick={() => go(step === 0 ? "brief" : step - 1)}>← Previous</button>
                {step < content.tasks.length - 1 ? (
                  <button type="button" className="btn btn-sm btn-primary" onClick={() => go(step + 1)}>Next →</button>
                ) : (
                  !readOnly && <button type="button" className="btn btn-sm btn-primary" onClick={() => go("review")}>Review &amp; submit →</button>
                )}
              </div>
            </article>
          )}

          {step === "review" && !readOnly && (
            <article className="sim-review">
              <h2 className="sim-h2">Review &amp; submit</h2>
              <p>You can submit once. After submitting, your work is graded on the server and can no longer be changed.</p>
              <ul className="sim-review-list">
                {content.tasks.map((t, i) => (
                  <li key={t.id} className={`is-${statuses[i]}`}>
                    <button type="button" className="link" onClick={() => go(i)}>
                      {i + 1}. {t.title}
                    </button>
                    <span className={`status ${statuses[i] === "done" ? "tone-green" : statuses[i] === "started" ? "tone-amber" : "tone-muted"}`}>
                      {statuses[i] === "done" ? "Answered" : statuses[i] === "started" ? "Incomplete" : "Not started"}
                    </span>
                  </li>
                ))}
              </ul>
              {done < content.tasks.length && <p className="notice">Some tasks are incomplete. Unanswered tasks earn no marks.</p>}
              {submitError && (
                <p className="notice sim-notice-error" role="alert">{submitError}</p>
              )}
              {!confirming ? (
                <button type="button" className="btn btn-primary" onClick={() => setConfirming(true)} disabled={save === "conflict"}>Submit final work</button>
              ) : (
                <div className="sim-confirm-box" role="alertdialog" aria-labelledby="confirm-title">
                  <p id="confirm-title"><strong>Submit your final work for “{content.title}”?</strong> This cannot be undone.</p>
                  <div className="btn-row">
                    <button type="button" className="btn btn-primary" onClick={submit} disabled={submitting} autoFocus>
                      {submitting ? "Submitting…" : "Yes, submit"}
                    </button>
                    <button type="button" className="btn" onClick={() => setConfirming(false)} disabled={submitting}>Keep working</button>
                  </div>
                </div>
              )}
            </article>
          )}
        </main>

        {content.resources.length > 0 && (
          <aside className="sim-aside" aria-label="Case materials">
            <button type="button" className="btn btn-xs btn-ghost sim-aside-toggle" aria-expanded={showMaterials} onClick={() => setShowMaterials((v) => !v)}>
              {showMaterials ? "Hide case materials" : "Show case materials"}
            </button>
            {showMaterials && <ResourcePanel resources={content.resources} activityId={activityId} sandboxes={props.sandboxes} />}
          </aside>
        )}
      </div>
    </div>
  );
}

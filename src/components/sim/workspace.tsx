"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { IconArrowLeft, IconArrowRight, IconCheck, IconDoc, IconX } from "@/components/icons";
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
  saved: "Saved",
  dirty: "Saving…",
  saving: "Saving…",
  offline: "Offline, will retry",
  conflict: "Open in another window",
  error: "Not saved",
};

/** Wide enough to show the case files beside the task; narrower screens open them as a drawer over it. */
const WIDE = "(min-width: 1180px)";
const subscribeWide = (cb: () => void) => {
  const m = window.matchMedia(WIDE);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
const useWide = () => useSyncExternalStore(subscribeWide, () => window.matchMedia(WIDE).matches, () => true);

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
  // Case files: null follows the screen (beside the task when wide, closed when narrow) until toggled.
  const [materialsPref, setMaterialsPref] = useState<boolean | null>(null);
  const wide = useWide();
  const materialsShown = materialsPref ?? wide;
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
    // Moving between steps saves the position quietly; only changed answers show "Saving…".
    setSave((s) => (s === "dirty" ? "saving" : s));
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
    requestAnimationFrame(() => {
      // Start each step at the top, with the tracker in view.
      document.getElementById("sim-main")?.focus({ preventScroll: true });
      document.querySelector(".sim-shell")?.scrollIntoView({ block: "start" });
    });
  };

  const task = typeof step === "number" ? content.tasks[step] : null;
  const hasMaterials = content.resources.length > 0;
  const materialsClass = !hasMaterials ? "" : materialsPref === null ? "materials-auto" : materialsPref ? "materials-open" : "materials-closed";
  const stepState = (i: number) => (statuses[i] === "done" ? "is-done" : statuses[i] === "started" ? "is-started" : "");

  return (
    <div className="sim-shell">
      <header className="sim-bar">
        <a className="icon-btn sim-back" href={props.backHref} aria-label={props.backLabel ?? "Back to the bench"} title={props.backLabel ?? "Back to the bench"}>
          <IconArrowLeft size={18} />
        </a>
        <h1 className="sim-bar-title">{content.title}</h1>
        {props.role === "secondary" && <span className="chip chip-gold">Bonus</span>}
        <div className="sim-bar-actions">
          {!readOnly && (
            <span className={`sim-save is-${save}`} role="status" aria-live="polite" title={saveError ?? undefined}>
              <span className="sim-save-dot" aria-hidden /> {SAVE_LABEL[save]}
            </span>
          )}
          {hasMaterials && (
            <button type="button" className={`btn btn-sm ${materialsShown ? "is-on" : ""} sim-files-btn`} aria-expanded={materialsShown} aria-controls="sim-files" onClick={() => setMaterialsPref(!materialsShown)}>
              <IconDoc size={16} /> Case files
            </button>
          )}
        </div>
      </header>

      <nav className="sim-stepper" aria-label="Tasks">
        <ol>
          <li className={`${step === "brief" ? "is-on" : ""} is-done`}>
            <button type="button" aria-current={step === "brief" ? "step" : undefined} onClick={() => go("brief")}>
              <span className="sim-dot" aria-hidden>i</span>
              <span className="sim-step-label">Briefing</span>
            </button>
          </li>
          {content.tasks.map((t, i) => (
            <li key={t.id} className={`${step === i ? "is-on" : ""} ${stepState(i)}`}>
              <button type="button" aria-current={step === i ? "step" : undefined} onClick={() => go(i)} title={t.title}>
                <span className="sim-dot" aria-hidden>{statuses[i] === "done" ? <IconCheck size={14} /> : i + 1}</span>
                <span className="sim-step-label">
                  {t.title}
                  <span className="sr-only">, {statuses[i] === "done" ? "answered" : statuses[i] === "started" ? "started" : "not started"}</span>
                </span>
              </button>
            </li>
          ))}
          {!readOnly && (
            <li className={`${step === "review" ? "is-on" : ""} ${done === content.tasks.length ? "is-done" : ""}`}>
              <button type="button" aria-current={step === "review" ? "step" : undefined} onClick={() => go("review")}>
                <span className="sim-dot" aria-hidden><IconArrowRight size={14} /></span>
                <span className="sim-step-label">Submit</span>
              </button>
            </li>
          )}
        </ol>
      </nav>

      {readOnly && props.readOnlyReason && <p className="notice">{props.readOnlyReason}</p>}
      {restored && (
        <p className="notice" role="status">
          Recovered unsaved work from this browser.{" "}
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

      <div className={`sim-layout ${materialsClass}`}>
        <main id="sim-main" className="sim-main panel" tabIndex={-1}>
          {step === "brief" && (
            <article className="sim-brief">
              <p className="sim-kicker">Your goal</p>
              <Md text={content.intro.objective} className="sim-lead" />
              <ol className="sim-plan">
                {content.tasks.map((t, i) => (
                  <li key={t.id} className={stepState(i)}>
                    <button type="button" onClick={() => go(i)}>
                      <span className="sim-dot" aria-hidden>{statuses[i] === "done" ? <IconCheck size={14} /> : i + 1}</span>
                      {t.title}
                    </button>
                  </li>
                ))}
              </ol>
              <div className="sim-start">
                <button type="button" className="btn btn-primary" onClick={() => go(0)}>
                  {readOnly ? "View the tasks" : props.saved ? "Continue" : "Begin"} <IconArrowRight size={16} />
                </button>
                <span className="faint">
                  About {content.minutes} min{!readOnly && " · saves as you go"}
                </span>
              </div>
              <details className="sim-more">
                <summary>Read the full briefing</summary>
                <div className="sim-more-body">
                  {content.intro.epigraph && (
                    <blockquote className="sim-epigraph">
                      “{content.intro.epigraph.text}”<footer>— {content.intro.epigraph.source}</footer>
                    </blockquote>
                  )}
                  <Md text={content.intro.narrative} />
                  <Md text={content.intro.briefing} />
                  {content.tools.length > 0 && (
                    <ul className="md-list">
                      {content.tools.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </details>
            </article>
          )}

          {task && typeof step === "number" && (
            <article className="sim-task" aria-labelledby="task-title">
              <p className="sim-kicker">Task {step + 1} of {content.tasks.length}</p>
              <h2 className="sim-task-title" id="task-title">{task.title}</h2>
              <Md text={task.prompt} className="sim-prompt-text" />
              {task.review && (
                <details className="sim-rubric">
                  <summary>How this is marked</summary>
                  <ul>
                    {task.review.criteria.map((c) => (
                      <li key={c.id}>
                        <strong>{c.label}</strong> — {c.description}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              <div className="sim-task-body">
                <TaskEditor key={task.id} task={task} answer={answers[task.id]} set={(a) => setAnswer(task.id, a)} ctx={ctx} />
              </div>
              <div className="sim-task-nav">
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => go(step === 0 ? "brief" : step - 1)}>
                  <IconArrowLeft size={16} /> Back
                </button>
                {step < content.tasks.length - 1 ? (
                  <button type="button" className="btn btn-primary" onClick={() => go(step + 1)}>Next <IconArrowRight size={16} /></button>
                ) : (
                  !readOnly && <button type="button" className="btn btn-primary" onClick={() => go("review")}>Finish <IconArrowRight size={16} /></button>
                )}
              </div>
            </article>
          )}

          {step === "review" && !readOnly && (
            <article className="sim-review">
              <h2 className="sim-task-title">Ready to submit?</h2>
              <p className="faint">You can submit once. After that your answers are locked.</p>
              <ul className="sim-review-list">
                {content.tasks.map((t, i) => (
                  <li key={t.id} className={`is-${statuses[i]}`}>
                    <button type="button" className="link" onClick={() => go(i)}>
                      {i + 1}. {t.title}
                    </button>
                    <span className={`status ${statuses[i] === "done" ? "tone-green" : statuses[i] === "started" ? "tone-amber" : "tone-muted"}`}>
                      {statuses[i] === "done" ? "Done" : statuses[i] === "started" ? "Unfinished" : "Not started"}
                    </span>
                  </li>
                ))}
              </ul>
              {done < content.tasks.length && <p className="notice">{content.tasks.length - done} {content.tasks.length - done === 1 ? "task isn't" : "tasks aren't"} finished. Unfinished tasks earn no marks.</p>}
              {submitError && (
                <p className="notice sim-notice-error" role="alert">{submitError}</p>
              )}
              {!confirming ? (
                <div>
                  <button type="button" className="btn btn-primary" onClick={() => setConfirming(true)} disabled={save === "conflict"}>Submit</button>
                </div>
              ) : (
                <div className="sim-confirm-box" role="alertdialog" aria-labelledby="confirm-title">
                  <p id="confirm-title"><strong>Submit now?</strong> This can&apos;t be undone.</p>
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

        {hasMaterials && (
          <>
            <button type="button" className="sim-scrim" aria-label="Close case files" tabIndex={-1} onClick={() => setMaterialsPref(false)} />
            <aside className="sim-aside panel" id="sim-files" aria-label="Case files">
              <div className="sim-aside-head">
                <h2><IconDoc size={18} /> Case files</h2>
                <button type="button" className="icon-btn icon-btn-sm" aria-label="Close case files" onClick={() => setMaterialsPref(false)}><IconX size={16} /></button>
              </div>
              <ResourcePanel resources={content.resources} activityId={activityId} sandboxes={props.sandboxes} />
            </aside>
          </>
        )}
      </div>
    </div>
  );
}

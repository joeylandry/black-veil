"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { GIT_HELP, replay } from "@/simulations/engine/git";
import type { LineFlag } from "@/simulations/types";
import { Md } from "./md";
import type { TaskProps } from "./shared";

/* ───────────────────────── Line review: flag lines and classify them ───────────────────────── */

export function LineReviewTask({ task, answer, set, ctx }: TaskProps<"linereview">) {
  const flags = answer?.flags ?? [];
  const [file, setFile] = useState(task.files[0]?.path ?? "");
  const current = task.files.find((f) => f.path === file) ?? task.files[0];
  const put = (next: LineFlag[]) => set({ kind: "linereview", flags: next });
  const flagAt = (line: number) => flags.findIndex((f) => f.file === current.path && f.line === line);
  const toggle = (line: number) => {
    if (ctx.readOnly) return;
    const i = flagAt(line);
    if (i >= 0) put(flags.filter((_, j) => j !== i));
    else if (flags.length < task.maxFlags) put([...flags, { file: current.path, line, category: "", note: "" }].sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line));
  };
  const patch = (i: number, p: Partial<LineFlag>) => put(flags.map((f, j) => (j === i ? { ...f, ...p } : f)));
  const lines = current.content.replace(/\n$/, "").split("\n");

  return (
    <div className="sim-linereview">
      {task.files.length > 1 && (
        <div className="sim-filetabs" role="tablist" aria-label="Files">
          {task.files.map((f) => (
            <button key={f.path} type="button" role="tab" aria-selected={f.path === current.path} className={`chip ${f.path === current.path ? "chip-gold" : ""}`} onClick={() => setFile(f.path)}>
              {f.path}
            </button>
          ))}
        </div>
      )}
      <div className="sim-editor">
        <div className="sim-editor-bar">
          <span className="mono">{current.path}</span>
          <span className="faint">Select a line number to flag it</span>
        </div>
        <ol className="sim-lines">
          {lines.map((text, i) => {
            const n = i + 1;
            const on = flagAt(n) >= 0;
            return (
              <li key={n} className={on ? "is-flagged" : ""}>
                <button type="button" className="sim-ln" aria-pressed={on} aria-label={`${on ? "Unflag" : "Flag"} line ${n}`} onClick={() => toggle(n)} disabled={ctx.readOnly || (!on && flags.length >= task.maxFlags)}>
                  {n}
                </button>
                <code>{text || " "}</code>
              </li>
            );
          })}
        </ol>
      </div>
      <h3 className="sim-subhead">
        Your flags <span className="faint">({flags.length} / {task.maxFlags})</span>
      </h3>
      {!flags.length && <p className="faint">No lines flagged yet.</p>}
      <ul className="sim-flags">
        {flags.map((f, i) => (
          <li key={`${f.file}:${f.line}`} className="sim-card">
            <div className="sim-card-head">
              <button type="button" className="link" onClick={() => setFile(f.file)}>
                <span className="mono">{task.files.length > 1 ? `${f.file}:` : "Line "}{f.line}</span>
              </button>
              {!ctx.readOnly && (
                <button type="button" className="btn btn-xs btn-ghost" onClick={() => put(flags.filter((_, j) => j !== i))}>Remove</button>
              )}
            </div>
            <code className="sim-flag-line">{(task.files.find((x) => x.path === f.file)?.content.split("\n")[f.line - 1] ?? "").trim()}</code>
            <div className="sim-flag-fields">
              {task.categories && (
                <label className="field">
                  <span className="field-label">Category</span>
                  <select className="select" value={f.category ?? ""} disabled={ctx.readOnly} onChange={(e) => patch(i, { category: e.target.value })}>
                    <option value="">—</option>
                    {task.categories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </label>
              )}
              <label className="field">
                <span className="field-label">Note</span>
                <input className="input" value={f.note ?? ""} readOnly={ctx.readOnly} maxLength={400} onChange={(e) => patch(i, { note: e.target.value })} placeholder="What is wrong, and why it matters" />
              </label>
            </div>
          </li>
        ))}
      </ul>
      <p className="sim-hint">Flagging a line that has no problem reduces the score.</p>
    </div>
  );
}

/* ───────────────────────── Terminal: simulated Git over the archive repository ───────────────────────── */

export function TerminalTask({ task, answer, set, ctx }: TaskProps<"terminal">) {
  const res = ctx.content.resources.find((r) => r.id === task.repoResource);
  const repo = res?.kind === "repo" ? res.repo : null;
  const commands = useMemo(() => answer?.commands ?? [], [answer]);
  const [line, setLine] = useState("");
  const [cursor, setCursor] = useState<number | null>(null);
  const [clearedAt, setClearedAt] = useState(0);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const run = useMemo(() => (repo ? replay(repo, commands) : null), [repo, commands]);
  const transcript = useMemo(() => {
    if (!run) return [];
    // replay() skips "clear"; rebuild the visible transcript in typed order.
    const out: { cmd: string; out: string[] }[] = [];
    let k = 0;
    for (const c of commands) {
      if (c.trim() === "clear") out.push({ cmd: c, out: [] });
      else out.push(run.transcript[k++] ?? { cmd: c, out: [] });
    }
    return out;
  }, [run, commands]);
  const lastClear = Math.max(clearedAt, commands.lastIndexOf("clear") + 1);
  const branch = run ? (run.state.detached ? `(${run.state.detached.slice(0, 7)})` : run.state.head) : "";

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [transcript.length]);

  if (!repo || !run) return <p className="notice">The repository for this task is unavailable.</p>;

  const submit = () => {
    const cmd = line.trim();
    if (!cmd || ctx.readOnly) return;
    if (commands.length >= 200) return;
    set({ kind: "terminal", commands: [...commands, cmd.slice(0, 300)] });
    setLine("");
    setCursor(null);
  };
  const typed = commands.filter((c) => c !== "clear");

  return (
    <div className="sim-terminal-task">
      <div className="sim-goal">
        <p className="field-label">Goal</p>
        <Md text={task.goal} />
      </div>
      <div className="sim-terminal" onClick={() => inputRef.current?.focus()}>
        <div className="sim-terminal-bar">
          <span>archive-intake — simulated Git</span>
          <span className="faint">type <code>help</code> for commands</span>
        </div>
        <div className="sim-terminal-body" role="log" aria-live="polite">
          {transcript.slice(lastClear).map((t, i) => (
            <div key={i}>
              <div className="sim-term-cmd">
                <span className="sim-prompt">$</span> {t.cmd}
              </div>
              {t.out.map((o, j) => (
                <div key={j} className={`sim-term-out ${/^(\+[^+]|\+$)/.test(o) ? "is-add" : /^(-[^-]|-$)/.test(o) ? "is-del" : /^(error|fatal|!|rejected|hint)/i.test(o.trim()) ? "is-err" : ""}`}>
                  {o || " "}
                </div>
              ))}
            </div>
          ))}
          {!transcript.length && (
            <div className="sim-term-out faint">
              {GIT_HELP.map((h) => (
                <div key={h}>{h}</div>
              ))}
            </div>
          )}
          <div ref={endRef} />
        </div>
        {!ctx.readOnly && (
          <form
            className="sim-terminal-input"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <label htmlFor={`term-${task.id}`} className="sim-prompt">
              <span className="faint">{branch}</span> $
            </label>
            <input
              id={`term-${task.id}`}
              ref={inputRef}
              value={line}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              maxLength={300}
              aria-label="Terminal command"
              onChange={(e) => setLine(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "ArrowUp" && typed.length) {
                  e.preventDefault();
                  const c = cursor === null ? typed.length - 1 : Math.max(0, cursor - 1);
                  setCursor(c);
                  setLine(typed[c]);
                } else if (e.key === "ArrowDown" && cursor !== null) {
                  e.preventDefault();
                  const c = cursor + 1;
                  if (c >= typed.length) {
                    setCursor(null);
                    setLine("");
                  } else {
                    setCursor(c);
                    setLine(typed[c]);
                  }
                } else if (e.key === "l" && e.ctrlKey) {
                  e.preventDefault();
                  setClearedAt(commands.length);
                }
              }}
            />
          </form>
        )}
      </div>
      <div className="btn-row">
        <span className="faint">
          {typed.length} command{typed.length === 1 ? "" : "s"} recorded · the server replays them when you submit
        </span>
        {!ctx.readOnly && commands.length > 0 && (
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => {
              if (window.confirm("Start again from a fresh copy of the repository? Your commands for this task will be cleared.")) {
                set({ kind: "terminal", commands: [] });
                setClearedAt(0);
              }
            }}
          >
            Reset repository
          </button>
        )}
      </div>
    </div>
  );
}

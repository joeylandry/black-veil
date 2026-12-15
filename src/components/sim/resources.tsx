"use client";

import { useMemo, useState } from "react";
import { DATASETS } from "@/simulations/data/orders";
import { diffLines } from "@/simulations/engine/diff";
import { initialState, type RepoCommit, type RepoDef, treeAt } from "@/simulations/engine/git";
import type { EventTopic, QualityReport, Resource } from "@/simulations/types";
import { ResultTable, SqlConsole } from "./code-tasks";
import { Md } from "./md";
import type { SandboxMeta } from "./shared";

/* ───────────────────────── Shared bits ───────────────────────── */

function CodeView({ content, path }: { content: string; path?: string }) {
  const lines = content.replace(/\n$/, "").split("\n");
  return (
    <div className="sim-editor">
      {path && (
        <div className="sim-editor-bar">
          <span className="mono">{path}</span>
        </div>
      )}
      <ol className="sim-lines is-static">
        {lines.map((l, i) => (
          <li key={i}>
            <span className="sim-ln" aria-hidden>{i + 1}</span>
            <code>{l || " "}</code>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Diff({ before, after, path }: { before: string | undefined; after: string | undefined; path: string }) {
  const lines = diffLines(before ?? "", after ?? "");
  const changed = lines.filter((l) => l.op !== " ").length;
  return (
    <div className="sim-editor">
      <div className="sim-editor-bar">
        <span className="mono">{path}</span>
        <span className="faint">{before === undefined ? "new file" : after === undefined ? "deleted" : `${changed} changed line${changed === 1 ? "" : "s"}`}</span>
      </div>
      <ol className="sim-lines is-diff">
        {lines.map((l, i) => (
          <li key={i} className={l.op === "+" ? "is-add" : l.op === "-" ? "is-del" : ""}>
            <span className="sim-ln" aria-hidden>{l.oldNo ?? ""}</span>
            <span className="sim-ln" aria-hidden>{l.newNo ?? ""}</span>
            <code>
              <span className="sim-diff-op" aria-label={l.op === "+" ? "added" : l.op === "-" ? "removed" : undefined}>{l.op === " " ? " " : l.op}</span>
              {l.text || " "}
            </code>
          </li>
        ))}
      </ol>
    </div>
  );
}

function FilesView({ files }: { files: { path: string; content: string }[] }) {
  const [path, setPath] = useState(files[0]?.path ?? "");
  const file = files.find((f) => f.path === path) ?? files[0];
  if (!file) return null;
  return (
    <div>
      {files.length > 1 && (
        <div className="sim-filetabs" role="tablist" aria-label="Files">
          {files.map((f) => (
            <button key={f.path} type="button" role="tab" aria-selected={f.path === file.path} className={`chip ${f.path === file.path ? "chip-gold" : ""}`} onClick={() => setPath(f.path)}>
              {f.path}
            </button>
          ))}
        </div>
      )}
      <CodeView content={file.content} path={file.path} />
    </div>
  );
}

/* ───────────────────────── Repository viewer ───────────────────────── */

function CommitDiff({ repo, commit }: { repo: RepoDef; commit: RepoCommit }) {
  const state = useMemo(() => initialState(repo), [repo]);
  const parent = commit.parents[0];
  const before = parent ? treeAt(state, parent) : {};
  const after = treeAt(state, commit.sha);
  return (
    <div className="stack">
      {Object.keys(commit.changes).map((p) => (
        <Diff key={p} path={p} before={before[p]} after={after[p]} />
      ))}
    </div>
  );
}

function RepoView({ repo }: { repo: RepoDef }) {
  const [tab, setTab] = useState<"history" | "files" | "prs">("history");
  const [sha, setSha] = useState<string | null>(null);
  const [file, setFile] = useState<string | null>(null);
  const [pr, setPr] = useState<number | null>(repo.pullRequests[0]?.number ?? null);
  const state = useMemo(() => initialState(repo), [repo]);
  const tip = repo.commits[repo.commits.length - 1];
  const tree = useMemo(() => treeAt(state, tip.sha), [state, tip.sha]);
  const commits = [...repo.commits].reverse();
  const selected = sha ? state.commits[sha] : null;
  const pull = repo.pullRequests.find((p) => p.number === pr);

  return (
    <div className="sim-repo">
      <div className="sim-filetabs" role="tablist" aria-label="Repository views">
        {(["history", "files", "prs"] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={`chip ${tab === t ? "chip-gold" : ""}`} onClick={() => setTab(t)}>
            {t === "history" ? `History (${repo.defaultBranch})` : t === "files" ? "Files" : `Pull requests (${repo.pullRequests.length})`}
          </button>
        ))}
      </div>
      {tab === "history" && (
        <div className="stack">
          <ul className="sim-commits">
            {commits.map((c) => (
              <li key={c.sha}>
                <button type="button" className={`sim-commit ${sha === c.sha ? "is-on" : ""}`} aria-expanded={sha === c.sha} onClick={() => setSha(sha === c.sha ? null : c.sha)}>
                  <span className="mono gold">{c.sha.slice(0, 7)}</span>
                  <span className="grow">{c.message.split("\n")[0]}</span>
                  <span className="faint">{c.author} · {c.date}</span>
                </button>
                {selected?.sha === c.sha && (
                  <div className="sim-commit-detail">
                    {c.message.includes("\n") && <pre className="sim-pre">{c.message}</pre>}
                    <CommitDiff repo={repo} commit={c} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {tab === "files" && (
        <div className="sim-repo-files">
          <ul className="sim-tree" aria-label={`Files on ${repo.defaultBranch}`}>
            {Object.keys(tree)
              .sort()
              .map((p) => (
                <li key={p}>
                  <button type="button" className={`link ${file === p ? "gold" : ""}`} onClick={() => setFile(p)}>{p}</button>
                </li>
              ))}
          </ul>
          {file && tree[file] !== undefined ? <CodeView content={tree[file]} path={file} /> : <p className="faint">Choose a file.</p>}
        </div>
      )}
      {tab === "prs" && (
        <div className="stack">
          {repo.pullRequests.length > 1 && (
            <div className="sim-filetabs">
              {repo.pullRequests.map((p) => (
                <button key={p.number} type="button" className={`chip ${pr === p.number ? "chip-gold" : ""}`} onClick={() => setPr(p.number)}>#{p.number}</button>
              ))}
            </div>
          )}
          {pull ? (
            <article className="sim-pr">
              <h4 className="sim-pr-title">
                {pull.title} <span className="faint">#{pull.number}</span>
              </h4>
              <p className="faint">
                {pull.author} wants to merge <span className="mono">{pull.branch}</span> into <span className="mono">{pull.base}</span> · opened {pull.opened}
              </p>
              <Md text={pull.body} />
              <h5 className="sim-subhead">Checks</h5>
              <ul className="sim-checks">
                {pull.checks.map((c) => (
                  <li key={c.name}>
                    <span className={`status ${c.status === "passed" ? "tone-green" : c.status === "failed" ? "tone-red" : "tone-amber"}`}>{c.status}</span> <strong>{c.name}</strong> <span className="faint">{c.detail}</span>
                  </li>
                ))}
              </ul>
              <h5 className="sim-subhead">Commits</h5>
              {pull.commits.map((c) => (
                <details key={c.sha} className="sim-pr-commit">
                  <summary>
                    <span className="mono gold">{c.sha.slice(0, 7)}</span> {c.message.split("\n")[0]} <span className="faint">· {c.author}</span>
                  </summary>
                  <CommitDiff repo={repo} commit={c} />
                </details>
              ))}
            </article>
          ) : (
            <p className="faint">No open pull requests.</p>
          )}
        </div>
      )}
    </div>
  );
}

/* ───────────────────────── Schema / ER view with a scratch console ───────────────────────── */

function SchemaView({ activityId, resourceId, sandbox, note }: { activityId: string; resourceId: string; sandbox?: SandboxMeta[string]; note?: string }) {
  const [query, setQuery] = useState("select *\nfrom " + (sandbox?.tables[0]?.name ?? "") + "\nlimit 10;");
  if (!sandbox) return <p className="notice">This database is unavailable.</p>;
  return (
    <div className="stack">
      {note && <Md text={note} />}
      <div className="sim-er">
        {sandbox.tables.map((t) => (
          <section key={t.name} className="sim-er-table" aria-label={`Table ${t.name}`}>
            <h4 className="mono">{t.name}</h4>
            <p className="faint">{t.description}</p>
            <table className="table">
              <tbody>
                {t.columns.map((c) => (
                  <tr key={c.name}>
                    <td className="mono">
                      {c.key && <span className={`sim-key is-${c.key.toLowerCase()}`}>{c.key}</span>} {c.name}
                    </td>
                    <td className="faint mono">{c.type}</td>
                    <td className="faint">{c.references ? `→ ${c.references}` : c.note ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}
      </div>
      <details className="sim-scratch">
        <summary>Scratch console</summary>
        <p className="faint">Explore the data here. Queries typed in this console are not saved or graded.</p>
        <SqlConsole activityId={activityId} target={resourceId} query={query} onQuery={setQuery} readOnly={false} />
      </details>
    </div>
  );
}

/* ───────────────────────── Event log (Kafka topic) ───────────────────────── */

function EventsView({ topics, consumerLog }: { topics: EventTopic[]; consumerLog?: string[] }) {
  const [name, setName] = useState(topics[0]?.name ?? "");
  const topic = topics.find((t) => t.name === name) ?? topics[0];
  const [part, setPart] = useState<number | "all">("all");
  if (!topic) return null;
  const records = topic.records.filter((r) => part === "all" || r.partition === part).sort((a, b) => a.partition - b.partition || a.offset - b.offset);
  return (
    <div className="stack">
      <div className="sim-filetabs">
        {topics.map((t) => (
          <button key={t.name} type="button" className={`chip ${t.name === topic.name ? "chip-gold" : ""}`} onClick={() => setName(t.name)}>{t.name}</button>
        ))}
        <select className="select sim-cell" aria-label="Partition" value={String(part)} onChange={(e) => setPart(e.target.value === "all" ? "all" : Number(e.target.value))}>
          <option value="all">All partitions</option>
          {Array.from({ length: topic.partitions }, (_, i) => (
            <option key={i} value={i}>Partition {i}</option>
          ))}
        </select>
      </div>
      <p className="faint">
        Committed offsets (consumer group):{" "}
        {Object.entries(topic.committed)
          .map(([p, o]) => `p${p} → ${o}`)
          .join(" · ") || "none"}
      </p>
      <div className="table-wrap">
        <table className="table sim-events">
          <thead>
            <tr>
              <th scope="col">Partition</th>
              <th scope="col">Offset</th>
              <th scope="col">Key</th>
              <th scope="col">Timestamp</th>
              <th scope="col">Value</th>
            </tr>
          </thead>
          <tbody>
            {records.map((r) => (
              <tr key={`${r.partition}:${r.offset}`} className={topic.committed[r.partition] !== undefined && r.offset >= topic.committed[r.partition] ? "is-uncommitted" : ""}>
                <td className="mono">{r.partition}</td>
                <td className="mono">{r.offset}</td>
                <td className="mono">{r.key}</td>
                <td className="mono faint">{r.timestamp}</td>
                <td><code className="sim-json">{JSON.stringify(r.value)}</code></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="sim-hint">Highlighted rows are at or after the committed offset: the consumer group will receive them (again) after a restart.</p>
      {consumerLog && consumerLog.length > 0 && (
        <>
          <h4 className="sim-subhead">Consumer log</h4>
          <pre className="sim-pre">{consumerLog.join("\n")}</pre>
        </>
      )}
    </div>
  );
}

/* ───────────────────────── CI / quality report ───────────────────────── */

const tone = (s: string) => (s === "passed" ? "tone-green" : s === "failed" ? "tone-red" : "tone-muted");

function QualityView({ quality }: { quality: QualityReport }) {
  return (
    <div className="stack">
      <h4 className="sim-subhead">Pipeline run</h4>
      <ol className="sim-stages">
        {quality.pipeline.map((p) => (
          <li key={p.stage}>
            <span className={`status ${tone(p.status)}`}>{p.status}</span> <strong>{p.stage}</strong> <span className="faint">{p.duration}</span>
            {p.note && <div className="faint">{p.note}</div>}
          </li>
        ))}
      </ol>
      <h4 className="sim-subhead">Quality gate</h4>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Metric</th>
              <th scope="col">Condition</th>
              <th scope="col">Actual</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {quality.gate.map((g) => (
              <tr key={g.metric}>
                <td>{g.metric}</td>
                <td className="mono">{g.operator} {g.threshold}</td>
                <td className="mono">{g.actual}</td>
                <td><span className={`status ${tone(g.status)}`}>{g.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h4 className="sim-subhead">Findings</h4>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">ID</th>
              <th scope="col">Tool</th>
              <th scope="col">Type</th>
              <th scope="col">Severity</th>
              <th scope="col">Location</th>
              <th scope="col">Message</th>
            </tr>
          </thead>
          <tbody>
            {quality.findings.map((f) => (
              <tr key={f.id}>
                <td className="mono">{f.id}</td>
                <td>{f.tool}</td>
                <td>{f.type}</td>
                <td>{f.severity}</td>
                <td className="mono faint">{f.location}</td>
                <td>{f.message}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ───────────────────────── Trade ticket (release 6.3 reproduction) ───────────────────────── */

function TicketView() {
  const [side, setSide] = useState<"BUY" | "SELL">("BUY");
  const [qty, setQty] = useState("");
  const [type, setType] = useState("MARKET");
  const [limit, setLimit] = useState("");
  const [held, setHeld] = useState(120);
  const [expired, setExpired] = useState(false);
  const [result, setResult] = useState<"sent" | "blank" | null>(null);
  // Release 6.3's validator, as shipped: empty → required; qty < 0 → invalid; qty > holdings (either side) → exceeds.
  const n = qty.trim() === "" ? null : Number(qty);
  const bad = n === null || Number.isNaN(n) || n < 0 || n > held;
  const [touched, setTouched] = useState(false);
  const send = () => {
    setTouched(true);
    if (expired) return setResult("blank");
    if (bad) return setResult(null);
    setResult("sent");
  };
  if (result === "blank")
    return (
      <div className="sim-ticket-blank">
        <p className="mono">HTTP 401</p>
        <button type="button" className="btn btn-xs" onClick={() => setResult(null)}>Back to the ticket</button>
      </div>
    );
  return (
    <div className="stack">
      <p className="sim-hint">
        A behavioural reproduction of release 6.3 for exploration. Its keyboard and screen-reader defects are described in the markup, not reproduced here, so that this page itself stays accessible.
      </p>
      <div className="sim-ticket">
        <h4>Trade</h4>
        <div className="sim-ticket-toggle">
          {(["BUY", "SELL"] as const).map((s) => (
            <button key={s} type="button" className={side === s ? "is-on" : ""} onClick={() => setSide(s)}>{s === "BUY" ? "Buy" : "Sell"}</button>
          ))}
        </div>
        <label>
          Symbol
          <input value="NRTH" readOnly />
        </label>
        <input aria-label="Quantity (unlabelled in release 6.3)" className={touched && bad ? "is-red" : ""} type="number" placeholder="Qty" value={qty} onChange={(e) => setQty(e.target.value)} />
        <select aria-label="Order type (unlabelled in release 6.3)" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="MARKET">Market</option>
          <option value="LIMIT">Limit</option>
        </select>
        <label>
          Limit price
          <input type="number" value={limit} onChange={(e) => setLimit(e.target.value)} />
        </label>
        <span className="sim-ticket-hint">Prices in USD</span>
        <div className="sim-ticket-actions">
          <button type="button" className="sim-ticket-send" onClick={send}>Send</button>
          <button type="button" className="sim-ticket-x" onClick={() => { setQty(""); setTouched(false); setResult(null); }}>x</button>
        </div>
        {result === "sent" && <p className="sim-ticket-sent">Order sent: {side} {qty} NRTH {type === "LIMIT" ? `limit ${limit || "(none)"}` : "at market"}</p>}
      </div>
      <div className="sim-ticket-controls">
        <label className="field">
          <span className="field-label">Simulated holding (NRTH)</span>
          <input className="input" type="number" min={0} value={held} onChange={(e) => setHeld(Math.max(0, Number(e.target.value) || 0))} />
        </label>
        <label className="check">
          <input type="checkbox" checked={expired} onChange={(e) => setExpired(e.target.checked)} /> Session token has expired
        </label>
      </div>
    </div>
  );
}

/* ───────────────────────── Dataset preview ───────────────────────── */

function DatasetView({ dataset, note }: { dataset: string; note?: string }) {
  const d = DATASETS[dataset];
  const frame = useMemo(() => d?.frame(), [d]);
  if (!d || !frame) return <p className="notice">This dataset is unavailable.</p>;
  return (
    <div className="stack">
      <p>
        <strong>{d.title}</strong> <span className="faint">· {frame.rows.length} rows × {frame.columns.length} columns · synthetic data</span>
      </p>
      {note && <Md text={note} />}
      <ResultTable columns={frame.columns} rows={frame.rows.slice(0, 20).map((r) => frame.columns.map((c) => r[c]))} />
      <p className="faint">First 20 rows.</p>
    </div>
  );
}

/* ───────────────────────── Dispatcher ───────────────────────── */

export function ResourceView({ resource, activityId, sandboxes }: { resource: Resource; activityId: string; sandboxes: SandboxMeta }) {
  switch (resource.kind) {
    case "doc":
      return <Md text={resource.body} className="sim-doc" />;
    case "files":
      return <FilesView files={resource.files} />;
    case "repo":
      return <RepoView repo={resource.repo} />;
    case "table":
      return (
        <div className="stack">
          {resource.caption && <p className="faint">{resource.caption}</p>}
          <ResultTable columns={resource.columns} rows={resource.rows} />
        </div>
      );
    case "schema":
      return <SchemaView activityId={activityId} resourceId={resource.id} sandbox={sandboxes[resource.sandbox]} note={resource.note} />;
    case "events":
      return <EventsView topics={resource.topics} consumerLog={resource.consumerLog} />;
    case "quality":
      return <QualityView quality={resource.quality} />;
    case "ticket":
      return <TicketView />;
    case "dataset":
      return <DatasetView dataset={resource.dataset} note={resource.note} />;
  }
}

export function ResourcePanel({ resources, activityId, sandboxes }: { resources: Resource[]; activityId: string; sandboxes: SandboxMeta }) {
  const [id, setId] = useState(resources[0]?.id ?? "");
  const current = resources.find((r) => r.id === id) ?? resources[0];
  if (!current) return null;
  return (
    <section className="sim-resources panel" aria-label="Case materials">
      <div className="sim-res-tabs" role="tablist" aria-label="Case materials">
        {resources.map((r) => (
          <button key={r.id} type="button" role="tab" id={`res-tab-${r.id}`} aria-controls="res-panel" aria-selected={r.id === current.id} className={`sim-res-tab ${r.id === current.id ? "is-on" : ""}`} onClick={() => setId(r.id)}>
            {r.title}
          </button>
        ))}
      </div>
      <div className="sim-res-body" id="res-panel" role="tabpanel" aria-labelledby={`res-tab-${current.id}`}>
        <ResourceView key={current.id} resource={current} activityId={activityId} sandboxes={sandboxes} />
      </div>
    </section>
  );
}

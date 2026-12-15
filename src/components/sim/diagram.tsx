"use client";

import { useDeferredValue, useMemo, useRef } from "react";
import { type MEdge, type Parsed, parseMermaid } from "@/simulations/engine/mermaid";
import { Md } from "./md";
import type { TaskProps } from "./shared";

const W = 150;
const H = 44;
const GX = 40;
const GY = 64;

const clip = (s: string, n = 22) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** Layers nodes by longest path from the sources (cycles broken by visit order), for a top-down layout. */
function layered(ids: string[], edges: MEdge[]) {
  const layer: Record<string, number> = {};
  const incoming = new Map(ids.map((id) => [id, 0]));
  for (const e of edges) if (e.from !== e.to && incoming.has(e.to)) incoming.set(e.to, (incoming.get(e.to) ?? 0) + 1);
  const roots = ids.filter((id) => !incoming.get(id));
  const queue = (roots.length ? roots : ids.slice(0, 1)).map((id) => ({ id, d: 0 }));
  const visits: Record<string, number> = {};
  while (queue.length) {
    const { id, d } = queue.shift()!;
    if ((layer[id] ?? -1) >= d) continue;
    visits[id] = (visits[id] ?? 0) + 1;
    if (visits[id] > ids.length) continue;
    layer[id] = d;
    for (const e of edges) if (e.from === id && e.to !== id) queue.push({ id: e.to, d: d + 1 });
  }
  let maxL = Math.max(0, ...Object.values(layer));
  for (const id of ids) if (layer[id] === undefined) layer[id] = ++maxL;
  const rows: string[][] = [];
  for (const id of ids) (rows[layer[id]] ??= []).push(id);
  const pos: Record<string, { x: number; y: number }> = {};
  const width = Math.max(1, ...rows.map((r) => r?.length ?? 0));
  rows.forEach((r, ri) =>
    r?.forEach((id, ci) => {
      const offset = ((width - r.length) * (W + GX)) / 2;
      pos[id] = { x: 20 + offset + ci * (W + GX), y: 20 + ri * (H + GY) };
    }),
  );
  return { pos, width: 40 + width * (W + GX) - GX, height: 40 + rows.length * (H + GY) - GY };
}

function Arrow({ id }: { id: string }) {
  return (
    <defs>
      <marker id={`${id}-a`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M0,0 L10,5 L0,10 z" className="dg-head" />
      </marker>
      <marker id={`${id}-t`} viewBox="0 0 12 12" refX="11" refY="6" markerWidth="11" markerHeight="11" orient="auto-start-reverse">
        <path d="M1,1 L11,6 L1,11 z" className="dg-tri" />
      </marker>
      <marker id={`${id}-d`} viewBox="0 0 14 10" refX="1" refY="5" markerWidth="12" markerHeight="9" orient="auto-start-reverse">
        <path d="M1,5 L7,1 L13,5 L7,9 z" className="dg-head" />
      </marker>
      <marker id={`${id}-o`} viewBox="0 0 14 10" refX="1" refY="5" markerWidth="12" markerHeight="9" orient="auto-start-reverse">
        <path d="M1,5 L7,1 L13,5 L7,9 z" className="dg-tri" />
      </marker>
    </defs>
  );
}

/** Point on the border of a box centred at c, towards p. */
function border(c: { x: number; y: number }, p: { x: number; y: number }, w = W, h = H) {
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  if (!dx && !dy) return c;
  const s = Math.min(Math.abs(w / 2 / (dx || 1e-9)), Math.abs(h / 2 / (dy || 1e-9)));
  return { x: c.x + dx * s, y: c.y + dy * s };
}

function GraphPreview({ parsed, uid }: { parsed: Parsed; uid: string }) {
  const isState = parsed.dialect === "state";
  const ids = [...parsed.nodes.map((n) => n.id)];
  const hasStart = parsed.edges.some((e) => e.from === "[*]");
  const hasEnd = parsed.edges.some((e) => e.to === "[*]");
  const edges = parsed.edges.map((e) => ({ ...e, from: e.from === "[*]" ? "__start" : e.from, to: e.to === "[*]" ? "__end" : e.to }));
  if (isState && hasStart) ids.unshift("__start");
  if (isState && hasEnd) ids.push("__end");
  const { pos, width, height } = layered(ids, edges);
  const label = Object.fromEntries(parsed.nodes.map((n) => [n.id, n]));
  const centre = (id: string) => ({ x: pos[id].x + W / 2, y: pos[id].y + H / 2 });
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label="Diagram preview">
      <Arrow id={uid} />
      {edges.map((e, i) => {
        if (!pos[e.from] || !pos[e.to]) return null;
        const a = centre(e.from);
        const b = centre(e.to);
        if (e.from === e.to) {
          return (
            <g key={i}>
              <path d={`M${a.x + W / 2},${a.y - 6} c40,-30 40,40 0,12`} className="dg-edge" markerEnd={`url(#${uid}-a)`} />
              {e.label && <text x={a.x + W / 2 + 34} y={a.y} className="dg-elabel">{clip(e.label, 18)}</text>}
            </g>
          );
        }
        const s = border(a, b);
        const t = border(b, a);
        const dashed = e.arrow.includes(".");
        return (
          <g key={i}>
            <line x1={s.x} y1={s.y} x2={t.x} y2={t.y} className={`dg-edge ${dashed ? "is-dashed" : ""}`} markerEnd={e.arrow === "---" ? undefined : `url(#${uid}-a)`} />
            {e.label && (
              <text x={(s.x + t.x) / 2 + 4} y={(s.y + t.y) / 2 - 4} className="dg-elabel">
                {clip(e.label, 24)}
              </text>
            )}
          </g>
        );
      })}
      {ids.map((id) => {
        const p = pos[id];
        if (id === "__start") return <circle key={id} cx={p.x + W / 2} cy={p.y + H / 2} r={9} className="dg-dot" />;
        if (id === "__end")
          return (
            <g key={id}>
              <circle cx={p.x + W / 2} cy={p.y + H / 2} r={11} className="dg-ring" />
              <circle cx={p.x + W / 2} cy={p.y + H / 2} r={6} className="dg-dot" />
            </g>
          );
        const n = label[id];
        const shape = n?.shape;
        return (
          <g key={id}>
            {shape === "diamond" ? (
              <polygon points={`${p.x + W / 2},${p.y - 6} ${p.x + W + 6},${p.y + H / 2} ${p.x + W / 2},${p.y + H + 6} ${p.x - 6},${p.y + H / 2}`} className="dg-node is-decision" />
            ) : (
              <rect x={p.x} y={p.y} width={W} height={H} rx={isState || shape === "round" || shape === "stadium" ? 18 : shape === "circle" ? 22 : 4} className="dg-node" />
            )}
            <text x={p.x + W / 2} y={p.y + H / 2 + 4} textAnchor="middle" className="dg-label">
              {clip(n?.label ?? id)}
            </text>
            <title>{`${id}: ${n?.label ?? id}`}</title>
          </g>
        );
      })}
    </svg>
  );
}

function SequencePreview({ parsed, uid }: { parsed: Parsed; uid: string }) {
  const cols = parsed.participants;
  const CW = 170;
  const x = (id: string) => 20 + cols.findIndex((p) => p.id === id) * CW + CW / 2 - 10;
  const top = 20;
  const rowH = 40;
  const height = top + 50 + parsed.messages.length * rowH + 30;
  const width = Math.max(200, 40 + cols.length * CW - 20);
  const showBlocks = parsed.messages.map((m, i) => !!m.block && m.block !== (i ? parsed.messages[i - 1].block : null));
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label="Sequence diagram preview">
      <Arrow id={uid} />
      {cols.map((p) => (
        <g key={p.id}>
          <rect x={x(p.id) - 70} y={top} width={140} height={34} rx={4} className="dg-node" />
          <text x={x(p.id)} y={top + 22} textAnchor="middle" className="dg-label">{clip(p.label, 20)}</text>
          <line x1={x(p.id)} y1={top + 34} x2={x(p.id)} y2={height - 10} className="dg-life" />
        </g>
      ))}
      {parsed.messages.map((m, i) => {
        const y = top + 64 + i * rowH;
        const x1 = x(m.from);
        const x2 = x(m.to);
        const dashed = m.arrow.startsWith("--");
        const showBlock = showBlocks[i];
        return (
          <g key={i}>
            {showBlock && (
              <text x={8} y={y - 18} className="dg-block">
                [{clip(m.block!, 40)}]
              </text>
            )}
            {x1 === x2 ? (
              <path d={`M${x1},${y - 8} h36 v14 h-34`} className={`dg-edge ${dashed ? "is-dashed" : ""}`} markerEnd={`url(#${uid}-a)`} />
            ) : (
              <line x1={x1} y1={y} x2={x2 + (x2 > x1 ? -2 : 2)} y2={y} className={`dg-edge ${dashed ? "is-dashed" : ""}`} markerEnd={`url(#${uid}-a)`} />
            )}
            <text x={x1 === x2 ? x1 + 42 : (x1 + x2) / 2} y={y - 6} textAnchor={x1 === x2 ? "start" : "middle"} className="dg-elabel">
              {clip(m.text, 34)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function ClassPreview({ parsed, uid }: { parsed: Parsed; uid: string }) {
  const CW = 200;
  const per = Math.max(1, Math.min(4, Math.ceil(Math.sqrt(parsed.classes.length))));
  const heights = parsed.classes.map((c) => 30 + Math.max(1, c.members.length) * 16 + 8);
  const rowH: number[] = [];
  parsed.classes.forEach((_, i) => {
    const r = Math.floor(i / per);
    rowH[r] = Math.max(rowH[r] ?? 0, heights[i]);
  });
  const pos: Record<string, { x: number; y: number; h: number }> = {};
  parsed.classes.forEach((c, i) => {
    const r = Math.floor(i / per);
    const y = 20 + rowH.slice(0, r).reduce((a, b) => a + b + 60, 0);
    pos[c.id] = { x: 20 + (i % per) * (CW + 60), y, h: heights[i] };
  });
  const width = 40 + per * (CW + 60) - 60;
  const height = 40 + rowH.reduce((a, b) => a + b + 60, 0) - 60;
  const markers = (arrow: string): { start?: string; end?: string; dashed: boolean } => {
    const dashed = arrow.includes("..");
    if (arrow === "<|--" || arrow === "<|..") return { start: `url(#${uid}-t)`, dashed };
    if (arrow === "--|>" || arrow === "..|>") return { end: `url(#${uid}-t)`, dashed };
    if (arrow === "*--") return { start: `url(#${uid}-d)`, dashed };
    if (arrow === "--*") return { end: `url(#${uid}-d)`, dashed };
    if (arrow === "o--") return { start: `url(#${uid}-o)`, dashed };
    if (arrow === "--o") return { end: `url(#${uid}-o)`, dashed };
    if (arrow === "-->" || arrow === "..>") return { end: `url(#${uid}-a)`, dashed };
    if (arrow === "<--" || arrow === "<..") return { start: `url(#${uid}-a)`, dashed };
    return { dashed };
  };
  return (
    <svg viewBox={`0 0 ${Math.max(width, 220)} ${Math.max(height, 80)}`} width={Math.max(width, 220)} height={Math.max(height, 80)} role="img" aria-label="Class diagram preview">
      <Arrow id={uid} />
      {parsed.edges.map((e, i) => {
        const a = pos[e.from];
        const b = pos[e.to];
        if (!a || !b) return null;
        const ca = { x: a.x + CW / 2, y: a.y + a.h / 2 };
        const cb = { x: b.x + CW / 2, y: b.y + b.h / 2 };
        const s = border(ca, cb, CW, a.h);
        const t = border(cb, ca, CW, b.h);
        const m = markers(e.arrow);
        return (
          <g key={i}>
            <line x1={s.x} y1={s.y} x2={t.x} y2={t.y} className={`dg-edge ${m.dashed ? "is-dashed" : ""}`} markerStart={m.start} markerEnd={m.end} />
            {e.fromCard && <text x={s.x + (t.x - s.x) * 0.12 + 6} y={s.y + (t.y - s.y) * 0.12 - 4} className="dg-card">{e.fromCard}</text>}
            {e.toCard && <text x={t.x + (s.x - t.x) * 0.12 + 6} y={t.y + (s.y - t.y) * 0.12 - 4} className="dg-card">{e.toCard}</text>}
            {e.label && <text x={(s.x + t.x) / 2 + 4} y={(s.y + t.y) / 2 - 4} className="dg-elabel">{clip(e.label, 20)}</text>}
          </g>
        );
      })}
      {parsed.classes.map((c) => {
        const p = pos[c.id];
        return (
          <g key={c.id}>
            <rect x={p.x} y={p.y} width={CW} height={p.h} rx={3} className="dg-node" />
            <text x={p.x + CW / 2} y={p.y + 19} textAnchor="middle" className="dg-label is-strong">{clip(c.id, 26)}</text>
            <line x1={p.x} y1={p.y + 27} x2={p.x + CW} y2={p.y + 27} className="dg-sep" />
            {c.members.map((m, i) => (
              <text key={i} x={p.x + 8} y={p.y + 43 + i * 16} className="dg-member">{clip(m, 30)}</text>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

export function DiagramPreview({ source, dialect }: { source: string; dialect: Parsed["dialect"] }) {
  const parsed = useMemo(() => parseMermaid(source, dialect), [source, dialect]);
  const uid = `dg${dialect}`;
  const empty = dialect === "sequence" ? !parsed.participants.length : dialect === "class" ? !parsed.classes.length : !parsed.nodes.length && !parsed.edges.length;
  return (
    <div className="sim-diagram-preview">
      {parsed.errors.length > 0 && (
        <ul className="sim-diagram-errors" aria-live="polite">
          {parsed.errors.slice(0, 6).map((e, i) => (
            <li key={i}>
              Line {e.line}: {e.message}
            </li>
          ))}
        </ul>
      )}
      <div className="sim-svg-wrap">
        {empty ? (
          <p className="faint">Nothing to draw yet.</p>
        ) : dialect === "sequence" ? (
          <SequencePreview parsed={parsed} uid={uid} />
        ) : dialect === "class" ? (
          <ClassPreview parsed={parsed} uid={uid} />
        ) : (
          <GraphPreview parsed={parsed} uid={uid} />
        )}
      </div>
    </div>
  );
}

export function DiagramTask({ task, answer, set, ctx }: TaskProps<"diagram">) {
  const source = answer?.source ?? task.starter;
  const deferred = useDeferredValue(source);
  const ref = useRef<HTMLTextAreaElement>(null);
  const insert = (word: string) => {
    const el = ref.current;
    if (!el || ctx.readOnly) return;
    const start = el.selectionStart ?? source.length;
    const end = el.selectionEnd ?? source.length;
    const next = source.slice(0, start) + word + source.slice(end);
    set({ kind: "diagram", source: next });
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + word.length, start + word.length);
    });
  };
  return (
    <div className="sim-diagram">
      <div className="sim-diagram-edit">
        <div className="sim-palette" aria-label="Names to use">
          {task.palette.map((p) => (
            <button key={p} type="button" className="chip" onClick={() => insert(p)} disabled={ctx.readOnly} title="Insert at the cursor">
              {p}
            </button>
          ))}
        </div>
        <textarea
          ref={ref}
          className="textarea sim-code-input"
          aria-label="Mermaid source"
          spellCheck={false}
          value={source}
          readOnly={ctx.readOnly}
          maxLength={12000}
          onChange={(e) => set({ kind: "diagram", source: e.target.value })}
        />
        <Md text={task.help} className="sim-hint" />
      </div>
      <DiagramPreview source={deferred} dialect={task.dialect} />
    </div>
  );
}

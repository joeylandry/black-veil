/**
 * Parser for the subset of Mermaid syntax used in the modelling workspaces: flowchart, stateDiagram,
 * sequenceDiagram and classDiagram. It produces a plain structure that the preview renders and the server grades.
 * Unsupported lines are reported with their line number instead of being silently ignored.
 */

export type Dialect = "flowchart" | "state" | "sequence" | "class";
export type MNode = { id: string; label: string; shape?: "rect" | "round" | "diamond" | "circle" | "stadium" };
export type MEdge = { from: string; to: string; label: string; arrow: string; fromCard?: string; toCard?: string };
export type MMessage = { from: string; to: string; text: string; arrow: string; block: string | null };
export type MClass = { id: string; members: string[] };
export type Parsed = {
  dialect: Dialect;
  nodes: MNode[];
  edges: MEdge[];
  messages: MMessage[];
  participants: MNode[];
  classes: MClass[];
  errors: { line: number; text: string; message: string }[];
};

const HEADERS: Record<Dialect, RegExp> = {
  flowchart: /^(flowchart|graph)\s+(TD|TB|BT|LR|RL)\s*$/i,
  state: /^stateDiagram(-v2)?\s*$/,
  sequence: /^sequenceDiagram\s*$/,
  class: /^classDiagram\s*$/,
};

export function parseMermaid(src: string, dialect: Dialect): Parsed {
  const out: Parsed = { dialect, nodes: [], edges: [], messages: [], participants: [], classes: [], errors: [] };
  const lines = src.replace(/\r\n/g, "\n").split("\n").slice(0, 400);
  const node = (id: string, label?: string, shape?: MNode["shape"]) => {
    let n = out.nodes.find((x) => x.id === id);
    if (!n) out.nodes.push((n = { id, label: label ?? id, shape }));
    else if (label) {
      n.label = label;
      n.shape = shape ?? n.shape;
    }
    return n;
  };
  const participant = (id: string, label?: string) => {
    let p = out.participants.find((x) => x.id === id);
    if (!p) out.participants.push((p = { id, label: label ?? id }));
    else if (label) p.label = label;
    return p;
  };
  let sawHeader = false;
  const blocks: string[] = [];
  let classBody: MClass | null = null;

  lines.forEach((raw, idx) => {
    const line = raw.replace(/%%.*$/, "").trim();
    const err = (message: string) => out.errors.push({ line: idx + 1, text: raw.trim(), message });
    if (!line) return;
    if (!sawHeader) {
      if (HEADERS[dialect].test(line)) sawHeader = true;
      else err(`Start the diagram with “${dialect === "flowchart" ? "flowchart TD" : dialect === "state" ? "stateDiagram-v2" : dialect === "sequence" ? "sequenceDiagram" : "classDiagram"}”.`);
      return;
    }

    if (dialect === "flowchart") {
      if (/^(subgraph|end|direction|classDef|class|style|linkStyle|click)\b/.test(line)) return;
      const nodeRe = String.raw`([A-Za-z][\w]*)\s*(\(\(([^)]*)\)\)|\(\[([^\]]*)\]\)|\[([^\]]*)\]|\{([^}]*)\}|\(([^)]*)\))?`;
      const linkRe = String.raw`\s*(-->|---|-\.->|==>|--\s*[^-]+?\s*-->)\s*(\|([^|]*)\|)?\s*`;
      const parts: { id: string; label?: string; shape?: MNode["shape"] }[] = [];
      const links: { arrow: string; label: string }[] = [];
      let rest = line;
      const first = new RegExp(`^${nodeRe}`).exec(rest);
      if (!first) return err("Expected a node id such as A or A[Label].");
      const take = (m: RegExpExecArray) => {
        const [, id, , circle, stadium, rect, diamond, round] = m;
        const label = circle ?? stadium ?? rect ?? diamond ?? round;
        const shape = circle !== undefined ? "circle" : stadium !== undefined ? "stadium" : rect !== undefined ? "rect" : diamond !== undefined ? "diamond" : round !== undefined ? "round" : undefined;
        parts.push({ id, label: label?.trim().replace(/^"|"$/g, ""), shape });
      };
      take(first);
      rest = rest.slice(first[0].length);
      while (rest.trim()) {
        const l = new RegExp(`^${linkRe}`).exec(rest);
        if (!l) return err("Expected an arrow such as --> or -->|label|.");
        let label = l[3]?.trim() ?? "";
        const inline = /^--\s*([^-]+?)\s*-->$/.exec(l[1]);
        if (inline) label = inline[1].trim();
        links.push({ arrow: inline ? "-->" : l[1], label });
        rest = rest.slice(l[0].length);
        const n = new RegExp(`^${nodeRe}`).exec(rest);
        if (!n) return err("Expected a node after the arrow.");
        take(n);
        rest = rest.slice(n[0].length);
      }
      parts.forEach((p) => node(p.id, p.label, p.shape));
      links.forEach((l, i) => out.edges.push({ from: parts[i].id, to: parts[i + 1].id, label: l.label, arrow: l.arrow }));
      return;
    }

    if (dialect === "state") {
      if (/^(direction|note|end note|classDef|class)\b/i.test(line) || line === "}") return;
      const alias = /^state\s+"([^"]+)"\s+as\s+([A-Za-z]\w*)\s*\{?$/.exec(line);
      if (alias) return void node(alias[2], alias[1]);
      const bare = /^state\s+([A-Za-z]\w*)\s*\{?$/.exec(line);
      if (bare) return void node(bare[1]);
      const tr = /^(\[\*\]|[A-Za-z]\w*)\s*-->\s*(\[\*\]|[A-Za-z]\w*)\s*(:\s*(.*))?$/.exec(line);
      if (tr) {
        const from = tr[1] === "[*]" ? "[*]" : tr[1];
        const to = tr[2] === "[*]" ? "[*]" : tr[2];
        if (from !== "[*]") node(from);
        if (to !== "[*]") node(to);
        out.edges.push({ from, to, label: (tr[4] ?? "").trim(), arrow: "-->" });
        return;
      }
      const desc = /^([A-Za-z]\w*)\s*:\s*(.+)$/.exec(line);
      if (desc) return void node(desc[1], desc[2].trim());
      return err("Expected a transition such as Editing --> Reviewing : review.");
    }

    if (dialect === "sequence") {
      const p = /^(participant|actor)\s+([A-Za-z][\w]*)(\s+as\s+(.+))?$/.exec(line);
      if (p) return void participant(p[2], p[4]?.trim());
      if (/^(autonumber|activate|deactivate|note|Note)\b/.test(line)) return;
      const blk = /^(alt|opt|loop|par|critical|break|rect)\b\s*(.*)$/.exec(line);
      if (blk) return void blocks.push(`${blk[1]} ${blk[2]}`.trim());
      if (/^(else|and)\b/.test(line)) {
        if (blocks.length) blocks[blocks.length - 1] = `${blocks[blocks.length - 1].split(" ")[0]} ${line}`;
        return;
      }
      if (line === "end") return void blocks.pop();
      const m = /^([A-Za-z][\w]*)\s*(-->>|->>|-->|->|--x|-x|--\)|-\))\s*([+-]?)([A-Za-z][\w]*)\s*:\s*(.*)$/.exec(line);
      if (m) {
        participant(m[1]);
        participant(m[4]);
        out.messages.push({ from: m[1], to: m[4], arrow: m[2], text: m[5].trim(), block: blocks.length ? blocks[blocks.length - 1] : null });
        return;
      }
      return err("Expected a message such as Client->>API: GET /positions.");
    }

    // classDiagram
    if (classBody) {
      if (line === "}") {
        classBody = null;
        return;
      }
      classBody.members.push(line);
      return;
    }
    const cls = /^class\s+([A-Za-z]\w*)\s*(\{)?\s*$/.exec(line);
    if (cls) {
      let c = out.classes.find((x) => x.id === cls[1]);
      if (!c) out.classes.push((c = { id: cls[1], members: [] }));
      if (cls[2]) classBody = c;
      return;
    }
    const member = /^([A-Za-z]\w*)\s*:\s*(.+)$/.exec(line);
    const rel = /^([A-Za-z]\w*)\s*(?:"([^"]*)")?\s*(<\|--|--\|>|\*--|--\*|o--|--o|-->|<--|\.\.>|<\.\.|\.\.\|>|<\|\.\.|--|\.\.)\s*(?:"([^"]*)")?\s*([A-Za-z]\w*)\s*(:\s*(.*))?$/.exec(line);
    if (rel) {
      for (const id of [rel[1], rel[5]]) if (!out.classes.some((c) => c.id === id)) out.classes.push({ id, members: [] });
      out.edges.push({ from: rel[1], to: rel[5], arrow: rel[3], fromCard: rel[2]?.trim(), toCard: rel[4]?.trim(), label: (rel[7] ?? "").trim() });
      return;
    }
    if (member) {
      let c = out.classes.find((x) => x.id === member[1]);
      if (!c) out.classes.push((c = { id: member[1], members: [] }));
      c.members.push(member[2].trim());
      return;
    }
    err("Expected a class, a member (Class : +field) or a relationship such as Account \"1\" --> \"*\" Position.");
  });
  if (!sawHeader && !out.errors.length) out.errors.push({ line: 1, text: "", message: "The diagram is empty." });
  if (dialect === "class") out.nodes = out.classes.map((c) => ({ id: c.id, label: c.id }));
  return out;
}

/** Normalises a multiplicity for comparison ("1..*" ≡ "1..n", "*" ≡ "0..*" ≡ "0..n" ≡ "many"). */
export function normCard(card: string | undefined) {
  const c = (card ?? "").trim().toLowerCase().replace(/\s/g, "").replace(/n/g, "*");
  if (c === "*" || c === "0..*" || c === "many") return "0..*";
  if (c === "1..*") return "1..*";
  if (c === "1" || c === "1..1") return "1";
  if (c === "0..1") return "0..1";
  return c;
}

/**
 * A small, deterministic DataFrame engine for the analytics workspace. Participants build a pipeline of
 * pandas-style operations; the engine executes it on the simulation's dataset in the browser for instant
 * results, and the server executes the same pipeline again when grading. It also prints the equivalent pandas
 * code. It is not a Python kernel: only the operations listed in OP_KINDS exist.
 */

export type Cell = string | number | null;
export type Row = Record<string, Cell>;
export type Frame = { columns: string[]; rows: Row[] };

export type FilterOp = "==" | "!=" | ">" | ">=" | "<" | "<=" | "contains" | "isnull" | "notnull";
export type AggFn = "count" | "sum" | "mean" | "min" | "max" | "nunique";
export type Op =
  | { kind: "filter"; col: string; op: FilterOp; value?: string }
  | { kind: "derive"; name: string; fn: "hour" | "date" | "weekday" | "flag" | "ratio"; col: string; arg?: string }
  | { kind: "groupby"; by: string[]; aggs: { col: string; fn: AggFn; as: string }[] }
  | { kind: "sort"; col: string; desc: boolean }
  | { kind: "head"; n: number }
  | { kind: "dropna"; cols: string[] }
  | { kind: "drop_duplicates"; cols: string[] }
  | { kind: "select"; cols: string[] };

export const OP_KINDS: { kind: Op["kind"]; label: string; help: string }[] = [
  { kind: "filter", label: "Filter rows", help: "df[df[col] <op> value]" },
  { kind: "derive", label: "Derive column", help: "df[name] = f(df[col])" },
  { kind: "groupby", label: "Group & aggregate", help: "df.groupby(by).agg(...)" },
  { kind: "sort", label: "Sort", help: "df.sort_values(col)" },
  { kind: "head", label: "First N rows", help: "df.head(n)" },
  { kind: "dropna", label: "Drop missing", help: "df.dropna(subset=...)" },
  { kind: "drop_duplicates", label: "Drop duplicates", help: "df.drop_duplicates(subset=...)" },
  { kind: "select", label: "Select columns", help: "df[[...]]" },
];

export class FrameError extends Error {}

const num = (v: Cell) => (typeof v === "number" ? v : v === null || v === "" ? NaN : Number(v));
const isNull = (v: Cell) => v === null || v === "" || (typeof v === "number" && Number.isNaN(v));
const round = (n: number) => Math.round(n * 10000) / 10000;

function coerce(sample: Cell, value: string): Cell {
  if (typeof sample === "number") return Number(value);
  return value;
}

function compare(a: Cell, b: Cell) {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b));
}

export function applyOp(df: Frame, op: Op): Frame {
  const need = (c: string) => {
    if (!df.columns.includes(c)) throw new FrameError(`KeyError: '${c}' is not a column. Columns: ${df.columns.join(", ")}`);
  };
  switch (op.kind) {
    case "filter": {
      need(op.col);
      const sample = df.rows.find((r) => r[op.col] !== null)?.[op.col] ?? "";
      const v = op.value === undefined ? null : coerce(sample, op.value);
      if (!["isnull", "notnull", "contains"].includes(op.op) && typeof sample === "number" && Number.isNaN(v as number)) throw new FrameError(`'${op.value}' is not a number; ${op.col} is numeric.`);
      const keep = (r: Row) => {
        const x = r[op.col];
        switch (op.op) {
          case "isnull": return isNull(x);
          case "notnull": return !isNull(x);
          case "contains": return x !== null && String(x).toLowerCase().includes(String(op.value ?? "").toLowerCase());
          case "==": return x === v || String(x) === String(v);
          case "!=": return !(x === v || String(x) === String(v));
          default: {
            if (isNull(x)) return false;
            const c = compare(x, v);
            return op.op === ">" ? c > 0 : op.op === ">=" ? c >= 0 : op.op === "<" ? c < 0 : c <= 0;
          }
        }
      };
      return { columns: df.columns, rows: df.rows.filter(keep) };
    }
    case "derive": {
      need(op.col);
      if (!/^[a-z_][a-z0-9_]*$/i.test(op.name)) throw new FrameError("New column names use letters, digits and underscores.");
      const f = (r: Row): Cell => {
        const x = r[op.col];
        if (op.fn === "flag") return x === null ? 0 : String(x) === String(op.arg ?? "") ? 1 : 0;
        if (op.fn === "ratio") {
          need(op.arg ?? "");
          const d = num(r[op.arg!]);
          return isNull(x) || !d ? null : round(num(x) / d);
        }
        if (typeof x !== "string") return null;
        // Timestamps are ISO-like local exchange times: "2026-10-05 15:58".
        const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})/.exec(x);
        if (!m) return null;
        if (op.fn === "date") return m[1];
        if (op.fn === "hour") return Number(m[2]);
        const d = new Date(`${m[1]}T00:00:00Z`).getUTCDay();
        return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d];
      };
      return { columns: df.columns.includes(op.name) ? df.columns : [...df.columns, op.name], rows: df.rows.map((r) => ({ ...r, [op.name]: f(r) })) };
    }
    case "groupby": {
      if (!op.by.length) throw new FrameError("Choose at least one column to group by.");
      op.by.forEach(need);
      if (!op.aggs.length) throw new FrameError("Add at least one aggregation.");
      op.aggs.forEach((a) => need(a.col));
      const groups = new Map<string, Row[]>();
      for (const r of df.rows) {
        const k = JSON.stringify(op.by.map((b) => r[b]));
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k)!.push(r);
      }
      const rows: Row[] = [];
      for (const [k, rs] of groups) {
        const keyVals = JSON.parse(k) as Cell[];
        const row: Row = {};
        op.by.forEach((b, i) => (row[b] = keyVals[i]));
        for (const a of op.aggs) {
          const vals = rs.map((r) => r[a.col]).filter((v) => !isNull(v));
          const nums = vals.map(num).filter((n) => !Number.isNaN(n));
          let out: Cell;
          switch (a.fn) {
            case "count": out = vals.length; break;
            case "nunique": out = new Set(vals.map(String)).size; break;
            case "sum": out = round(nums.reduce((s, n) => s + n, 0)); break;
            case "mean": out = nums.length ? round(nums.reduce((s, n) => s + n, 0) / nums.length) : null; break;
            case "min": out = nums.length ? Math.min(...nums) : null; break;
            case "max": out = nums.length ? Math.max(...nums) : null; break;
          }
          row[a.as || `${a.col}_${a.fn}`] = out;
        }
        rows.push(row);
      }
      rows.sort((x, y) => op.by.reduce((c, b) => c || compare(x[b], y[b]), 0));
      return { columns: [...op.by, ...op.aggs.map((a) => a.as || `${a.col}_${a.fn}`)], rows };
    }
    case "sort":
      need(op.col);
      return { columns: df.columns, rows: [...df.rows].sort((a, b) => (op.desc ? -1 : 1) * compare(a[op.col], b[op.col])) };
    case "head":
      return { columns: df.columns, rows: df.rows.slice(0, Math.max(0, Math.min(1000, Math.floor(op.n) || 5))) };
    case "dropna":
      op.cols.forEach(need);
      return { columns: df.columns, rows: df.rows.filter((r) => (op.cols.length ? op.cols : df.columns).every((c) => !isNull(r[c]))) };
    case "drop_duplicates": {
      op.cols.forEach(need);
      const seen = new Set<string>();
      const cols = op.cols.length ? op.cols : df.columns;
      return { columns: df.columns, rows: df.rows.filter((r) => {
        const k = JSON.stringify(cols.map((c) => r[c]));
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      }) };
    }
    case "select":
      op.cols.forEach(need);
      return { columns: op.cols, rows: df.rows.map((r) => Object.fromEntries(op.cols.map((c) => [c, r[c]]))) };
  }
}

export function runPipeline(df: Frame, ops: Op[]): { frame: Frame; error: string | null; failedAt: number | null } {
  let cur = df;
  for (let i = 0; i < Math.min(ops.length, 30); i++) {
    try {
      cur = applyOp(cur, ops[i]);
    } catch (e) {
      return { frame: cur, error: e instanceof Error ? e.message : String(e), failedAt: i };
    }
  }
  return { frame: cur, error: null, failedAt: null };
}

const q = (s: string) => `'${s.replace(/'/g, "\\'")}'`;
const lit = (v: string | undefined) => (v !== undefined && v.trim() !== "" && !Number.isNaN(Number(v)) ? v : q(v ?? ""));

/** The equivalent pandas code, for display. */
export function toPandas(ops: Op[], name = "trades"): string {
  const lines = [`df = ${name}.copy()`];
  for (const op of ops) {
    switch (op.kind) {
      case "filter":
        lines.push(
          op.op === "isnull" ? `df = df[df[${q(op.col)}].isna()]`
            : op.op === "notnull" ? `df = df[df[${q(op.col)}].notna()]`
              : op.op === "contains" ? `df = df[df[${q(op.col)}].str.contains(${q(op.value ?? "")}, case=False, na=False)]`
                : `df = df[df[${q(op.col)}] ${op.op} ${lit(op.value)}]`,
        );
        break;
      case "derive":
        lines.push(
          op.fn === "hour" ? `df[${q(op.name)}] = pd.to_datetime(df[${q(op.col)}]).dt.hour`
            : op.fn === "date" ? `df[${q(op.name)}] = pd.to_datetime(df[${q(op.col)}]).dt.date`
              : op.fn === "weekday" ? `df[${q(op.name)}] = pd.to_datetime(df[${q(op.col)}]).dt.day_name().str[:3]`
                : op.fn === "flag" ? `df[${q(op.name)}] = (df[${q(op.col)}] == ${lit(op.arg)}).astype(int)`
                  : `df[${q(op.name)}] = (df[${q(op.col)}] / df[${q(op.arg ?? "")}]).round(4)`,
        );
        break;
      case "groupby":
        lines.push(`df = df.groupby([${op.by.map(q).join(", ")}], as_index=False).agg(${op.aggs.map((a) => `${a.as || `${a.col}_${a.fn}`}=(${q(a.col)}, ${q(a.fn)})`).join(", ")})`);
        break;
      case "sort":
        lines.push(`df = df.sort_values(${q(op.col)}, ascending=${op.desc ? "False" : "True"})`);
        break;
      case "head":
        lines.push(`df = df.head(${op.n})`);
        break;
      case "dropna":
        lines.push(op.cols.length ? `df = df.dropna(subset=[${op.cols.map(q).join(", ")}])` : "df = df.dropna()");
        break;
      case "drop_duplicates":
        lines.push(op.cols.length ? `df = df.drop_duplicates(subset=[${op.cols.map(q).join(", ")}])` : "df = df.drop_duplicates()");
        break;
      case "select":
        lines.push(`df = df[[${op.cols.map(q).join(", ")}]]`);
        break;
    }
  }
  return lines.join("\n");
}

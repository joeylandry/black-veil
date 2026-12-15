export type SandboxColumn = { name: string; type: string; key?: "PK" | "FK"; references?: string; note?: string };
export type SandboxTable = { name: string; description: string; columns: SandboxColumn[] };
/** A fictional database participants can query. `sql` builds it (DDL + data); `tables` describes it for the schema viewer. */
export type Sandbox = { id: string; title: string; tables: SandboxTable[]; sql: () => string };

export function sqlLit(v: string | number | null | boolean): string {
  if (v === null) return "null";
  if (typeof v === "number") return String(v);
  if (typeof v === "boolean") return v ? "true" : "false";
  return `'${v.replace(/'/g, "''")}'`;
}

export function insertRows(table: string, cols: string[], rows: (string | number | null | boolean)[][]) {
  if (!rows.length) return "";
  return `insert into ${table} (${cols.join(", ")}) values\n${rows.map((r) => `(${r.map(sqlLit).join(", ")})`).join(",\n")};\n`;
}

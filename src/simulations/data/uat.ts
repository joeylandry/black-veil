/**
 * Fictional UAT database for Restoration VIII (schema "uat"): the test environment of the positions-updater
 * after its duplicate-processing fix was deployed. Deterministic.
 *
 * Planted defects: two execution events were applied twice (U-2003 HLEN, U-2007 NRTH) and one event was never
 * applied because it was dead-lettered (U-2010 MRDN), so three positions disagree with the executions.
 */
import { insertRows, type Sandbox } from "./sandbox-types";
import { pad, rng } from "./random";

const SYMBOLS = ["NRTH", "HLEN", "BRKL", "MRDN", "GRNB", "ASPN"];
export const UAT_DOUBLE_APPLIED = [
  { account: "U-2003", symbol: "HLEN" },
  { account: "U-2007", symbol: "NRTH" },
];
export const UAT_DEAD_LETTERED = { account: "U-2010", symbol: "MRDN" };

function build() {
  const r = rng(8008);
  const execs: { id: string; account: string; symbol: string; side: string; qty: number; seq: number; ts: string }[] = [];
  const seqByAccount: Record<string, number> = {};
  for (let i = 0; i < 140; i++) {
    const account = `U-${2001 + r.int(0, 11)}`;
    const symbol = r.pick(SYMBOLS);
    const seq = (seqByAccount[account] = (seqByAccount[account] ?? 0) + 1);
    const minute = 9 * 60 + 30 + Math.floor((i * 390) / 140);
    execs.push({ id: `EV-${pad(70001 + i, 6)}`, account, symbol, side: r.chance(0.65) ? "BUY" : "SELL", qty: r.pick([10, 25, 50, 100, 150, 200]), seq, ts: `2026-12-02 ${pad(Math.floor(minute / 60), 2)}:${pad(minute % 60, 2)}:${pad(r.int(0, 59), 2)}` });
  }
  // Ensure every planted combination exists with a BUY.
  const force = (account: string, symbol: string, idx: number) => Object.assign(execs[idx], { account, symbol, side: "BUY", qty: 100 });
  force("U-2003", "HLEN", 20);
  force("U-2007", "NRTH", 55);
  force("U-2010", "MRDN", 90);
  // Recompute sequence numbers after forcing accounts.
  const seq2: Record<string, number> = {};
  for (const e of execs) e.seq = seq2[e.account] = (seq2[e.account] ?? 0) + 1;

  const applyLog: (string | number | null)[][] = [];
  const dead: (string | number | null)[][] = [];
  const pos = new Map<string, { qty: number; seq: number; ts: string }>();
  let logId = 1;
  for (const [i, e] of execs.entries()) {
    const key = `${e.account}|${e.symbol}`;
    const times = i === 20 || i === 55 ? 2 : i === 90 ? 0 : 1;
    if (times === 0) {
      dead.push([e.id, "DeserializationException: unexpected field 'venueRef' (schema v4)", e.ts.replace(/:(\d\d)$/, ":59"), null]);
      continue;
    }
    for (let k = 0; k < times; k++) {
      applyLog.push([logId++, e.id, e.ts, k === 0 ? "positions-updater-0" : "positions-updater-1"]);
      const p = pos.get(key) ?? { qty: 0, seq: 0, ts: e.ts };
      p.qty += e.side === "BUY" ? e.qty : -e.qty;
      p.seq = Math.max(p.seq, e.seq);
      p.ts = e.ts;
      pos.set(key, p);
    }
  }
  const positions = [...pos.entries()].map(([k, p]) => [...k.split("|"), p.qty, p.seq, p.ts]);
  return { execs, applyLog, dead, positions };
}

export const UAT: Sandbox = {
  id: "uat",
  title: "uat (PostgreSQL)",
  tables: [
    { name: "executions", description: "Trade execution events published to the trade.executions topic during the UAT run.", columns: [{ name: "event_id", type: "text", key: "PK" }, { name: "account_id", type: "text" }, { name: "symbol", type: "text" }, { name: "side", type: "text", note: "BUY · SELL" }, { name: "quantity", type: "integer" }, { name: "sequence_no", type: "integer", note: "per account" }, { name: "event_ts", type: "timestamp" }] },
    { name: "positions", description: "Positions maintained by the positions-updater.", columns: [{ name: "account_id", type: "text", key: "PK" }, { name: "symbol", type: "text", key: "PK" }, { name: "quantity", type: "integer" }, { name: "last_sequence_no", type: "integer" }, { name: "updated_at", type: "timestamp" }] },
    { name: "apply_log", description: "One row each time the positions-updater applied an event to a position.", columns: [{ name: "log_id", type: "integer", key: "PK" }, { name: "event_id", type: "text", key: "FK", references: "executions.event_id" }, { name: "applied_at", type: "timestamp" }, { name: "consumer_instance", type: "text" }] },
    { name: "dead_letters", description: "Events the positions-updater could not process.", columns: [{ name: "event_id", type: "text", key: "FK", references: "executions.event_id" }, { name: "reason", type: "text" }, { name: "received_at", type: "timestamp" }, { name: "alert_id", type: "text", note: "operations alert raised, if any" }] },
  ],
  sql: () => {
    const d = build();
    return `
create table executions (event_id text primary key, account_id text not null, symbol text not null, side text not null, quantity integer not null, sequence_no integer not null, event_ts timestamp not null);
create table positions (account_id text not null, symbol text not null, quantity integer not null, last_sequence_no integer not null, updated_at timestamp not null, primary key (account_id, symbol));
create table apply_log (log_id integer primary key, event_id text not null references executions, applied_at timestamp not null, consumer_instance text not null);
create table dead_letters (event_id text not null references executions, reason text not null, received_at timestamp not null, alert_id text);
${insertRows("executions", ["event_id", "account_id", "symbol", "side", "quantity", "sequence_no", "event_ts"], d.execs.map((e) => [e.id, e.account, e.symbol, e.side, e.qty, e.seq, e.ts]))}
${insertRows("positions", ["account_id", "symbol", "quantity", "last_sequence_no", "updated_at"], d.positions)}
${insertRows("apply_log", ["log_id", "event_id", "applied_at", "consumer_instance"], d.applyLog)}
${insertRows("dead_letters", ["event_id", "reason", "received_at", "alert_id"], d.dead)}
`;
  },
};

/**
 * Fictional trading database for Restoration II (schema "trading"). Deterministic: generated from a fixed seed.
 * No real customers, accounts, securities or venues.
 *
 * The planted discrepancy: the end-of-day settlement load for 2026-11-13 (B-20261113-01) failed after loading
 * its first 7 executions; the operator restarted it from the beginning as B-20261113-01R, which loaded all 32
 * again. Nothing in `trades` stops the same venue execution being stored twice.
 */
import { insertRows, type Sandbox } from "./sandbox-types";
import { pad, rng } from "./random";

const SECURITIES = [
  ["S-01", "NRTH", "Northgate Rail Holdings", "Equity"],
  ["S-02", "HLEN", "Harbor Lantern Energy", "Equity"],
  ["S-03", "BRKL", "Brookline Instruments", "Equity"],
  ["S-04", "QSTO", "Quarry Stone Materials", "Equity"],
  ["S-05", "MRDN", "Meridian Water Utilities", "Equity"],
  ["S-06", "FWTX", "Fairweather Textiles", "Equity"],
  ["S-07", "OKMR", "Oakmere Biosciences", "Equity"],
  ["S-08", "TLVS", "Tallow Valley Foods", "Equity"],
  ["S-09", "GRNB", "Greenbank Total Market Fund", "ETF"],
  ["S-10", "CSTB", "Coastline Short Bond Fund", "ETF"],
  ["S-11", "ASPN", "Aspen Ridge Software", "Equity"],
  ["S-12", "VLCR", "Valecrest Logistics", "Equity"],
] as const;
const PRICE: Record<string, number> = { NRTH: 48.2, HLEN: 31.75, BRKL: 112.4, QSTO: 22.1, MRDN: 64.9, FWTX: 17.35, OKMR: 88.6, TLVS: 41.05, GRNB: 102.3, CSTB: 50.12, ASPN: 143.8, VLCR: 27.45 };

const FIRST = ["Avery", "Jordan", "Rowan", "Casey", "Morgan", "Quinn", "Harper", "Elliot", "Sage", "Reese", "Emerson", "Hollis", "Marlowe", "Kendall", "Linden", "Darcy"];
const LAST = ["Ashdown", "Bellamy", "Corwin", "Dunmore", "Everly", "Fairholt", "Garrow", "Hartwell", "Islay", "Jessop", "Kestrel", "Lowell", "Merriam", "Northcott", "Oakley", "Pellam"];
const VENUES = ["NVX", "LXM", "BWT"];

type Trade = { tradeId: number; orderId: string; venue: string; venueExecId: string; qty: number; price: number; executedAt: string; settle: string; batchId: string; loadedAt: string };

function build() {
  const r = rng(20261113);
  const customers: (string | number | null)[][] = [];
  const accounts: (string | number | null)[][] = [];
  for (let i = 0; i < 30; i++) {
    const id = `C-${1001 + i}`;
    const name = i === 16 ? "Calder & Wynn Family Trust" : `${FIRST[i % FIRST.length]} ${LAST[(i * 7) % LAST.length]}`;
    customers.push([id, name, i === 16 ? "Advised" : r.pick(["Retail", "Retail", "Advised", "Institutional"]), r.pick(["US", "US", "US", "IE"])]);
  }
  let acct = 10401;
  for (let i = 0; i < 30; i++) {
    const n = i === 16 ? 2 : r.int(1, 2);
    for (let k = 0; k < n; k++) {
      const id = `A-${acct++}`;
      accounts.push([id, `C-${1001 + i}`, r.pick(["Brokerage", "Brokerage", "IRA", "Trust"]), "USD", r.chance(0.06) ? "CLOSED" : "OPEN", `20${r.int(18, 25)}-${pad(r.int(1, 12), 2)}-${pad(r.int(1, 28), 2)}`]);
    }
  }
  // Make the complaint account exist with a known id.
  const trustAcct = accounts.find((a) => a[1] === "C-1017")!;
  const clash = accounts.find((a) => a[0] === "A-10442");
  if (clash && clash !== trustAcct) clash[0] = trustAcct[0];
  trustAcct[0] = "A-10442";
  trustAcct[2] = "Trust";
  trustAcct[4] = "OPEN";
  const openAccounts = accounts.filter((a) => a[4] === "OPEN").map((a) => String(a[0]));

  const days = [
    { d: "2026-11-09", settle: "2026-11-10" },
    { d: "2026-11-10", settle: "2026-11-11" },
    { d: "2026-11-11", settle: "2026-11-12" },
    { d: "2026-11-12", settle: "2026-11-13" },
    { d: "2026-11-13", settle: "2026-11-16" },
  ];
  const orders: (string | number | null)[][] = [];
  const execs: Omit<Trade, "tradeId" | "batchId" | "loadedAt">[][] = [];
  let orderSeq = 5001;
  let execSeq = 1;
  for (const day of days) {
    const dayExecs: Omit<Trade, "tradeId" | "batchId" | "loadedAt">[] = [];
    const count = day.d === "2026-11-13" ? 27 : r.int(22, 26);
    for (let i = 0; i < count; i++) {
      const forced = day.d === "2026-11-13" && i === 0;
      const sec = forced ? SECURITIES[0] : r.pick(SECURITIES);
      const account = forced ? "A-10442" : r.pick(openAccounts);
      const side = forced ? "BUY" : r.chance(0.6) ? "BUY" : "SELL";
      const qty = forced ? 300 : r.pick([50, 100, 100, 150, 200, 250, 300, 400, 500, 1000]);
      const minute = forced ? 9 * 60 + 41 : r.int(9 * 60 + 31, 15 * 60 + 55);
      const placed = `${day.d} ${pad(Math.floor(minute / 60), 2)}:${pad(minute % 60, 2)}:${pad(r.int(0, 59), 2)}`;
      const type = forced ? "LIMIT" : r.chance(0.5) ? "MARKET" : "LIMIT";
      const px = PRICE[sec[1]] * (1 + (r.next() - 0.5) * 0.02);
      const cancelled = !forced && r.chance(0.05);
      const split = !forced && !cancelled && qty >= 200 && r.chance(0.3);
      const status = cancelled ? "CANCELLED" : "FILLED";
      const orderId = `O-${orderSeq++}`;
      orders.push([orderId, account, sec[0], side, qty, type, type === "LIMIT" ? Math.round(px * 100) / 100 : null, status, placed, forced ? "ADVISOR" : r.pick(["WEB", "WEB", "MOBILE", "ADVISOR"])]);
      if (cancelled) continue;
      const parts = split ? [Math.floor(qty / 2 / 50) * 50 || qty / 2, qty - (Math.floor(qty / 2 / 50) * 50 || qty / 2)] : [qty];
      let t = minute;
      for (const part of parts) {
        t += r.int(0, 3);
        dayExecs.push({
          orderId,
          venue: r.pick(VENUES),
          venueExecId: `EX${day.d.replace(/-/g, "").slice(2)}-${pad(execSeq++, 5)}`,
          qty: part,
          price: Math.round(px * (1 + (r.next() - 0.5) * 0.002) * 10000) / 10000,
          executedAt: `${day.d} ${pad(Math.floor(t / 60), 2)}:${pad(t % 60, 2)}:${pad(r.int(0, 59), 2)}`,
          settle: day.settle,
        });
      }
    }
    dayExecs.sort((a, b) => a.executedAt.localeCompare(b.executedAt));
    execs.push(dayExecs);
  }

  const trades: Trade[] = [];
  const batches: (string | number | null)[][] = [];
  let tradeId = 880001;
  days.forEach((day, i) => {
    const list = execs[i];
    const ymd = day.d.replace(/-/g, "");
    const load = (batchId: string, items: typeof list, start: string) =>
      items.forEach((e, k) => trades.push({ ...e, tradeId: tradeId++, batchId, loadedAt: `${start.slice(0, 16)}:${pad(k % 60, 2)}` }));
    if (day.d !== "2026-11-13") {
      const id = `B-${ymd}-01`;
      batches.push([id, day.d, "SETLD01", `${day.d} 22:30:00`, `${day.d} 22:3${4 + (i % 5)}:12`, "COMPLETED", list.length, list.length, null]);
      load(id, list, `${day.d} 22:31:00`);
    } else {
      batches.push([`B-${ymd}-01`, day.d, "SETLD01", `${day.d} 22:30:00`, `${day.d} 22:41:07`, "FAILED", list.length, 7, "Abended in step LOAD (S0C7 data exception) after 7 records"]);
      load(`B-${ymd}-01`, list.slice(0, 7), `${day.d} 22:31:00`);
      batches.push([`B-${ymd}-01R`, day.d, "SETLD01", `${day.d} 23:30:00`, `${day.d} 23:36:40`, "COMPLETED", list.length, list.length, "Restarted from step 1 by operator"]);
      load(`B-${ymd}-01R`, list, `${day.d} 23:31:00`);
    }
  });
  return { customers, accounts, orders, trades, batches };
}

export const TRADING: Sandbox = {
  id: "trading",
  title: "trading (PostgreSQL)",
  tables: [
    { name: "customers", description: "People and organisations that hold accounts.", columns: [{ name: "customer_id", type: "text", key: "PK" }, { name: "full_name", type: "text" }, { name: "segment", type: "text", note: "Retail · Advised · Institutional" }, { name: "country", type: "text" }] },
    { name: "accounts", description: "Brokerage, IRA and trust accounts.", columns: [{ name: "account_id", type: "text", key: "PK" }, { name: "customer_id", type: "text", key: "FK", references: "customers.customer_id" }, { name: "account_type", type: "text" }, { name: "base_currency", type: "text" }, { name: "status", type: "text", note: "OPEN · CLOSED" }, { name: "opened_on", type: "date" }] },
    { name: "securities", description: "Instruments that can be traded.", columns: [{ name: "security_id", type: "text", key: "PK" }, { name: "symbol", type: "text" }, { name: "name", type: "text" }, { name: "asset_class", type: "text" }] },
    { name: "orders", description: "Client instructions to buy or sell. One order can be filled by several executions.", columns: [{ name: "order_id", type: "text", key: "PK" }, { name: "account_id", type: "text", key: "FK", references: "accounts.account_id" }, { name: "security_id", type: "text", key: "FK", references: "securities.security_id" }, { name: "side", type: "text", note: "BUY · SELL" }, { name: "quantity", type: "integer" }, { name: "order_type", type: "text" }, { name: "limit_price", type: "numeric(12,2)" }, { name: "status", type: "text" }, { name: "placed_at", type: "timestamp" }, { name: "channel", type: "text" }] },
    { name: "trades", description: "Executions loaded by the nightly settlement batch. venue_exec_id is the execution's identifier at the trading venue.", columns: [{ name: "trade_id", type: "bigint", key: "PK", note: "assigned by the loader" }, { name: "order_id", type: "text", key: "FK", references: "orders.order_id" }, { name: "venue", type: "text" }, { name: "venue_exec_id", type: "text" }, { name: "executed_qty", type: "integer" }, { name: "exec_price", type: "numeric(12,4)" }, { name: "executed_at", type: "timestamp" }, { name: "settlement_date", type: "date" }, { name: "batch_id", type: "text", key: "FK", references: "settlement_batches.batch_id" }, { name: "loaded_at", type: "timestamp" }] },
    { name: "settlement_batches", description: "Runs of the end-of-day settlement load (job SETLD01).", columns: [{ name: "batch_id", type: "text", key: "PK" }, { name: "business_date", type: "date" }, { name: "job_name", type: "text" }, { name: "started_at", type: "timestamp" }, { name: "completed_at", type: "timestamp" }, { name: "status", type: "text" }, { name: "records_received", type: "integer" }, { name: "records_loaded", type: "integer" }, { name: "note", type: "text" }] },
  ],
  sql: () => {
    const d = build();
    return `
create table customers (customer_id text primary key, full_name text not null, segment text not null, country text not null);
create table accounts (account_id text primary key, customer_id text not null references customers, account_type text not null, base_currency text not null, status text not null, opened_on date not null);
create table securities (security_id text primary key, symbol text not null unique, name text not null, asset_class text not null);
create table orders (order_id text primary key, account_id text not null references accounts, security_id text not null references securities, side text not null, quantity integer not null, order_type text not null, limit_price numeric(12,2), status text not null, placed_at timestamp not null, channel text not null);
create table settlement_batches (batch_id text primary key, business_date date not null, job_name text not null, started_at timestamp not null, completed_at timestamp, status text not null, records_received integer not null, records_loaded integer not null, note text);
create table trades (trade_id bigint primary key, order_id text not null references orders, venue text not null, venue_exec_id text not null, executed_qty integer not null, exec_price numeric(12,4) not null, executed_at timestamp not null, settlement_date date not null, batch_id text not null references settlement_batches, loaded_at timestamp not null);
${insertRows("customers", ["customer_id", "full_name", "segment", "country"], d.customers)}
${insertRows("accounts", ["account_id", "customer_id", "account_type", "base_currency", "status", "opened_on"], d.accounts)}
${insertRows("securities", ["security_id", "symbol", "name", "asset_class"], SECURITIES.map((s) => [s[0], s[1], s[2], s[3]]))}
${insertRows("orders", ["order_id", "account_id", "security_id", "side", "quantity", "order_type", "limit_price", "status", "placed_at", "channel"], d.orders)}
${insertRows("settlement_batches", ["batch_id", "business_date", "job_name", "started_at", "completed_at", "status", "records_received", "records_loaded", "note"], d.batches)}
${insertRows("trades", ["trade_id", "order_id", "venue", "venue_exec_id", "executed_qty", "exec_price", "executed_at", "settlement_date", "batch_id", "loaded_at"], d.trades.map((t) => [t.tradeId, t.orderId, t.venue, t.venueExecId, t.qty, t.price, t.executedAt, t.settle, t.batchId, t.loadedAt]))}
`;
  },
};

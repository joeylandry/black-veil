/**
 * Restoration VII dataset "orders": a deterministic sample of 600 ITP order events (Nov 2–20 2026) exported from
 * the order-events warehouse table. Fictional customers only.
 *
 * Planted pattern: from Nov 9, mobile app 4.12.0 orders submitted between 15:00 and 15:59 are often rejected with
 * SESSION_EXPIRED. Planted quality issues: the export job retried and wrote 18 of those rejected rows twice
 * (same order_id, identical rows), and 9 rows have no channel recorded.
 */
import type { Frame, Row } from "../engine/frame";
import { pad, rng } from "./random";

const DAYS = ["02", "03", "04", "05", "06", "09", "10", "11", "12", "13", "16", "17", "18", "19", "20"];
const SYMBOLS = ["NRTH", "HLEN", "BRKL", "QSTO", "MRDN", "FWTX", "OKMR", "TLVS", "GRNB", "CSTB", "ASPN", "VLCR"];

function build(): Frame {
  const r = rng(7120);
  const rows: Row[] = [];
  for (let i = 0; i < 582; i++) {
    const day = DAYS[Math.floor((i / 582) * DAYS.length)];
    const afterRelease = Number(day) >= 9;
    const x = r.next();
    const channel = x < 0.45 ? "web" : x < 0.86 ? "mobile" : "phone";
    const appVersion = channel === "mobile" ? (afterRelease && r.chance(0.8) ? "4.12.0" : "4.11.2") : null;
    // Hours 9..15 (exchange local time); a heavier end-of-day.
    const hx = r.next();
    const hour = hx < 0.08 ? 9 : hx < 0.24 ? 10 : hx < 0.36 ? 11 : hx < 0.46 ? 12 : hx < 0.57 ? 13 : hx < 0.72 ? 14 : 15;
    const minute = hour === 9 ? r.int(30, 59) : r.int(0, 59);
    const orderType = r.chance(0.62) ? "MARKET" : "LIMIT";
    const side = r.chance(0.55) ? "BUY" : "SELL";
    const qty = r.pick([5, 10, 20, 25, 40, 50, 75, 100, 150, 200, 300]);
    const price = Math.round((20 + r.next() * 130) * 100) / 100;
    let status = "FILLED";
    let reason: string | null = null;
    if (appVersion === "4.12.0" && hour === 15 && r.chance(0.72)) {
      status = "REJECTED";
      reason = "SESSION_EXPIRED";
    } else {
      const s = r.next();
      if (s < 0.035) {
        status = "REJECTED";
        reason = r.pick(["INSUFFICIENT_FUNDS", "PRICE_OUT_OF_BAND", "SYMBOL_HALTED"]);
      } else if (s < 0.075) status = "CANCELLED";
    }
    rows.push({
      order_id: `O-${pad(610000 + i * 7, 6)}`,
      submitted_at: `2026-11-${day} ${pad(hour, 2)}:${pad(minute, 2)}`,
      customer_id: `C-${3000 + r.int(0, 239)}`,
      channel,
      app_version: appVersion,
      symbol: r.pick(SYMBOLS),
      side,
      order_type: orderType,
      quantity: qty,
      notional: Math.round(qty * price * 100) / 100,
      status,
      reject_reason: reason,
    });
  }
  // 9 rows with no channel recorded (spread through the sample).
  for (let k = 0; k < 9; k++) {
    const row = rows[17 + k * 61];
    row.channel = null;
    row.app_version = null;
  }
  // The export retry duplicated 18 SESSION_EXPIRED rows.
  const dupes = rows.filter((x) => x.reject_reason === "SESSION_EXPIRED" && x.channel === "mobile").slice(0, 18);
  const out = [...rows];
  dupes.forEach((d, k) => out.splice(Math.min(out.length, out.indexOf(d) + 1 + (k % 3)), 0, { ...d }));
  return { columns: ["order_id", "submitted_at", "customer_id", "channel", "app_version", "symbol", "side", "order_type", "quantity", "notional", "status", "reject_reason"], rows: out };
}

let cache: Frame | null = null;
export function ordersDataset(): Frame {
  return (cache ??= build());
}

export const DATASETS: Record<string, { title: string; frame: () => Frame }> = {
  orders: { title: "order_events sample (Nov 2–20 2026)", frame: ordersDataset },
};

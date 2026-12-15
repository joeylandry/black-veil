import { ExprError, run } from "../engine/expr";
import type { Outcome, Runner } from "./types";

/**
 * Restoration VIII (SWE): positions-updater's Kafka listener, with its "already applied?" condition editable.
 * input.deliveries is the order in which the broker delivers events to the listener (redeliveries included),
 * e.g. "E1,E2,E3,E2,E3,E4". All events share one key (account U-2007, NRTH), so they are on one partition.
 */
export const CONSUMER_EVENTS: Record<string, { id: string; seq: number; side: "BUY" | "SELL"; qty: number }> = {
  E1: { id: "E1", seq: 1, side: "BUY", qty: 100 },
  E2: { id: "E2", seq: 2, side: "BUY", qty: 50 },
  E3: { id: "E3", seq: 3, side: "SELL", qty: 30 },
  E4: { id: "E4", seq: 4, side: "BUY", qty: 10 },
};

function parse(input: Record<string, unknown>) {
  const ids = String(input.deliveries ?? "")
    .split(/[\s,]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  if (!ids.length) throw new Error("Enter a delivery sequence such as E1,E2,E2,E3.");
  if (ids.length > 20) throw new Error("Use at most 20 deliveries.");
  for (const id of ids) if (!CONSUMER_EVENTS[id]) throw new Error(`Unknown event “${id}”. Use E1–E4.`);
  return ids;
}

const fmt = (qty: number, applied: string[]) => `quantity=${qty} · applied ${applied.join(",") || "none"}`;

export const consumerRunner: Runner = {
  run(slots, input): Outcome {
    try {
      const ids = parse(input);
      const processed = new Set<string>();
      const applied: string[] = [];
      let qty = 0;
      let last = 0;
      for (const id of ids) {
        const e = CONSUMER_EVENTS[id];
        const event = Object.freeze({ getEventId: () => e.id, getSequenceNo: () => e.seq, getQuantity: () => e.qty, getSide: () => e.side });
        const position = Object.freeze({ getQuantity: () => qty, getLastSequenceNo: () => last });
        const skip = run(slots.skip ?? "", { event, position, processed });
        if (typeof skip !== "boolean") return { ok: false, kind: "runtime", error: "The condition must be a boolean expression." };
        if (skip) continue;
        qty += e.side === "BUY" ? e.qty : -e.qty;
        last = Math.max(last, e.seq);
        processed.add(e.id);
        applied.push(e.id);
      }
      return { ok: true, value: fmt(qty, applied) };
    } catch (err) {
      return { ok: false, kind: err instanceof ExprError ? err.kind : "runtime", error: err instanceof Error ? err.message : String(err) };
    }
  },
  reference(input) {
    const seen = new Set<string>();
    let qty = 0;
    for (const id of parse(input)) {
      if (seen.has(id)) continue;
      seen.add(id);
      const e = CONSUMER_EVENTS[id];
      qty += e.side === "BUY" ? e.qty : -e.qty;
    }
    return fmt(qty, [...seen]);
  },
  describe: (i) => `Deliveries ${String(i.deliveries)}`,
};

/**
 * Restoration VIII (SWE): the legacy commission routine, for characterization tests. It has no editable slots:
 * "Run" shows what the code does today, which is exactly what a characterization test pins down.
 */
export function legacyCommission(channel: string, quantity: number, price: number): string {
  const cents = (n: number) => Math.round(n * 1e6) / 1e6;
  const notional = cents(price * quantity);
  let fee = quantity >= 1000 ? cents(notional * 0.0015) : cents(notional * 0.0025);
  if (channel === "PHONE") fee = cents(fee + 25);
  if (fee < 4.95) fee = 4.95;
  if (fee > 250 && channel !== "PHONE") fee = 250;
  const truncated = Math.floor(fee * 100 + 1e-7) / 100;
  return truncated.toFixed(2);
}

function feeInput(input: Record<string, unknown>) {
  const channel = String(input.channel ?? "WEB");
  const quantity = Number(input.quantity);
  const price = Number(input.price);
  if (!Number.isInteger(quantity) || quantity < 1) throw new Error("quantity must be a whole number ≥ 1");
  if (!(price > 0)) throw new Error("price must be greater than 0");
  return { channel, quantity, price };
}

export const legacyFeeRunner: Runner = {
  run(_slots, input): Outcome {
    try {
      const { channel, quantity, price } = feeInput(input);
      return { ok: true, value: legacyCommission(channel, quantity, price) };
    } catch (err) {
      return { ok: false, kind: "runtime", error: err instanceof Error ? err.message : String(err) };
    }
  },
  reference(input) {
    const { channel, quantity, price } = feeInput(input);
    return legacyCommission(channel, quantity, price);
  },
  describe: (i) => `${i.channel} · ${i.quantity} @ ${i.price}`,
};

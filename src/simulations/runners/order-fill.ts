import { ExprError, run } from "../engine/expr";
import type { Outcome, Runner } from "./types";

/** Restoration III (SWE): OrderFillService.applyExecution, with the guard and completion conditions editable. */

type StatusName = "NEW" | "PARTIALLY_FILLED" | "FILLED" | "CANCELLED";
const mk = (name: StatusName, terminal: boolean) => Object.freeze({ name: () => name, isTerminal: () => terminal, toString: () => name });
const STATUS = { NEW: mk("NEW", false), PARTIALLY_FILLED: mk("PARTIALLY_FILLED", false), FILLED: mk("FILLED", true), CANCELLED: mk("CANCELLED", true) };

function env(input: Record<string, unknown>, newFilled?: number) {
  const status = STATUS[(input.status as StatusName) ?? "NEW"] ?? STATUS.NEW;
  const quantity = Number(input.quantity);
  const filled = Number(input.filled);
  const exec = Number(input.exec);
  const order = { getOrderId: () => "O-5001", getStatus: () => status, getQuantity: () => quantity, getFilledQuantity: () => filled };
  const execution = { getExecId: () => "EX-1", getQuantity: () => exec };
  return { order, execution, OrderStatus: STATUS, ...(newFilled === undefined ? {} : { newFilled }) };
}

export const orderFillRunner: Runner = {
  run(slots, input): Outcome {
    try {
      const guard = run(slots.guard ?? "", env(input));
      if (typeof guard !== "boolean") return { ok: false, kind: "runtime", error: "The guard condition must be a boolean expression." };
      if (guard) return { ok: true, value: "IllegalStateException" };
      const newFilled = Number(input.filled) + Number(input.exec);
      if (newFilled > Number(input.quantity)) return { ok: true, value: "OverfillException" };
      const complete = run(slots.complete ?? "", env({ ...input, filled: newFilled }, newFilled));
      if (typeof complete !== "boolean") return { ok: false, kind: "runtime", error: "The completion condition must be a boolean expression." };
      return { ok: true, value: complete ? "FILLED" : "PARTIALLY_FILLED", detail: `filledQuantity=${newFilled}` };
    } catch (e) {
      return { ok: false, kind: e instanceof ExprError ? e.kind : "runtime", error: e instanceof Error ? e.message : String(e) };
    }
  },
  reference(input) {
    const status = String(input.status);
    if (status === "FILLED" || status === "CANCELLED") return "IllegalStateException";
    const nf = Number(input.filled) + Number(input.exec);
    if (nf > Number(input.quantity)) return "OverfillException";
    return nf === Number(input.quantity) ? "FILLED" : "PARTIALLY_FILLED";
  },
  describe: (i) => `${i.status} order, quantity ${i.quantity}, filled ${i.filled}; execution of ${i.exec}`,
};

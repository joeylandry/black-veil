import { ExprError, run } from "../engine/expr";
import type { Outcome, Runner } from "./types";

/**
 * Restoration V (SWE): the trade ticket's quantity validator (Angular ValidatorFn), with its two conditions
 * editable. Quantity arrives as the form control's raw value: a number, or null when the field is empty.
 */

const helpers = {
  Number: Object.freeze({ isInteger: (v: unknown) => typeof v === "number" && Number.isInteger(v), isFinite: (v: unknown) => typeof v === "number" && Number.isFinite(v) }),
};

function parseQty(raw: unknown): number | null {
  if (raw === null || raw === undefined || String(raw).trim() === "") return null;
  const n = Number(String(raw).trim());
  return Number.isFinite(n) ? n : null;
}

function env(input: Record<string, unknown>) {
  const qty = parseQty(input.qty);
  const side = String(input.side ?? "BUY");
  const holdings = Number(input.holdings ?? 0);
  return { ...helpers, qty, side, holdings };
}

export const tradeTicketRunner: Runner = {
  run(slots, input): Outcome {
    try {
      const e = env(input);
      if (e.qty === null) return { ok: true, value: "required" };
      const invalid = run(slots.invalid ?? "", e);
      if (typeof invalid !== "boolean") return { ok: false, kind: "runtime", error: "The invalid-quantity condition must be a boolean expression." };
      if (invalid) return { ok: true, value: "invalidQuantity" };
      const exceeds = run(slots.exceeds ?? "", e);
      if (typeof exceeds !== "boolean") return { ok: false, kind: "runtime", error: "The holdings condition must be a boolean expression." };
      if (exceeds) return { ok: true, value: "exceedsHoldings" };
      return { ok: true, value: "valid" };
    } catch (err) {
      return { ok: false, kind: err instanceof ExprError ? err.kind : "runtime", error: err instanceof Error ? err.message : String(err) };
    }
  },
  reference(input) {
    const { qty, side, holdings } = env(input);
    if (qty === null) return "required";
    if (!Number.isInteger(qty) || qty < 1) return "invalidQuantity";
    if (side === "SELL" && qty > holdings) return "exceedsHoldings";
    return "valid";
  },
  describe: (i) => `${i.side} quantity “${i.qty ?? ""}” with ${i.holdings} shares held`,
};

/**
 * Restoration V (SWE): the HTTP interceptor's “attach the token?” condition and the route guard's
 * “may this user open the trade ticket?” condition, in one workspace.
 * input.kind = "interceptor" → { url, token } ; "guard" → { token, expiresInSec }
 */
const API_BASE = "https://api.itp.example/";

export const authHttpRunner: Runner = {
  run(slots, input): Outcome {
    try {
      if (input.kind === "interceptor") {
        if (!input.token) return { ok: true, value: "No Authorization header", detail: "no stored token — the condition is not evaluated" };
        const token = input.token ? "eyJ.demo.token" : null;
        const req = Object.freeze({ url: String(input.url) });
        const attach = run(slots.attach ?? "", { req, token, API_BASE });
        if (typeof attach !== "boolean") return { ok: false, kind: "runtime", error: "The interceptor condition must be a boolean expression." };
        return { ok: true, value: attach ? "Authorization attached" : "No Authorization header" };
      }
      const exp = Number(input.expiresInSec ?? 0);
      const auth = Object.freeze({
        token: input.token ? "eyJ.demo.token" : null,
        hasToken: () => Boolean(input.token),
        isExpired: () => !input.token || exp <= 0,
        isAuthenticated: () => Boolean(input.token),
      });
      const allow = run(slots.allow ?? "", { auth });
      if (typeof allow !== "boolean") return { ok: false, kind: "runtime", error: "The guard condition must be a boolean expression." };
      return { ok: true, value: allow ? "Ticket opens" : "Redirect to /login" };
    } catch (err) {
      return { ok: false, kind: err instanceof ExprError ? err.kind : "runtime", error: err instanceof Error ? err.message : String(err) };
    }
  },
  reference(input) {
    if (input.kind === "interceptor") return input.token && String(input.url).startsWith(API_BASE) ? "Authorization attached" : "No Authorization header";
    return input.token && Number(input.expiresInSec ?? 0) > 0 ? "Ticket opens" : "Redirect to /login";
  },
  describe: (i) =>
    i.kind === "interceptor" ? `Request to ${i.url} ${i.token ? "with" : "without"} a stored token` : i.token ? `Stored token expiring in ${i.expiresInSec}s` : "No stored token",
};

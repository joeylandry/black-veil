import { ExprError, run } from "../engine/expr";
import type { Outcome, Runner } from "./types";

/**
 * Restoration VI (SWE): the identity service's JwtAuthGuard (is the token acceptable?) and AccountAccessGuard
 * (may this caller read this account?), with both conditions editable. Shared by the code task, the Jest
 * test-design task and the simulated accounts API.
 */

/** The simulation's fixed clock: Mon 23 Nov 2026 10:00 UTC. */
export const NOW = Math.floor(Date.UTC(2026, 10, 23, 10, 0, 0) / 1000);

export const ACCOUNTS: Record<string, { id: string; ownerId: string; advisorId: string; name: string; type: string }> = {
  "A-10442": { id: "A-10442", ownerId: "C-1017", advisorId: "ADV-07", name: "Calder & Wynn Family Trust", type: "TRUST" },
  "A-10450": { id: "A-10450", ownerId: "C-1022", advisorId: "ADV-11", name: "Okonjo Individual Brokerage", type: "BROKERAGE" },
  "A-10468": { id: "A-10468", ownerId: "C-1022", advisorId: "ADV-07", name: "Okonjo Roth IRA", type: "IRA" },
};

export type Claims = { alg: string; iss: string; sub: string; role: string; exp: number };

function claimsFromInput(input: Record<string, unknown>): Claims {
  return {
    alg: String(input.alg ?? "HS256"),
    iss: String(input.iss ?? "itp-identity"),
    sub: String(input.sub ?? "C-1017"),
    role: String(input.role ?? "customer"),
    exp: NOW + Number(input.expIn ?? 900),
  };
}

/** Evaluates the two guard conditions for already-decoded claims. */
export function decide(slots: Record<string, string>, claims: Claims | null, accountId: string): Outcome {
  try {
    if (!claims) return { ok: true, value: "401 Unauthorized", detail: "no bearer token" };
    const token = Object.freeze({ alg: claims.alg, iss: claims.iss, exp: claims.exp, sub: claims.sub, role: claims.role });
    const valid = run(slots.valid ?? "", { token, now: NOW });
    if (typeof valid !== "boolean") return { ok: false, kind: "runtime", error: "The token condition must be a boolean expression." };
    if (!valid) return { ok: true, value: "401 Unauthorized" };
    const acct = ACCOUNTS[accountId];
    if (!acct) return { ok: true, value: "404 Not Found" };
    const user = Object.freeze({ sub: claims.sub, role: claims.role });
    const account = Object.freeze({ id: acct.id, ownerId: acct.ownerId, advisorId: acct.advisorId });
    const can = run(slots.canRead ?? "", { user, account });
    if (typeof can !== "boolean") return { ok: false, kind: "runtime", error: "The access condition must be a boolean expression." };
    return { ok: true, value: can ? "200 OK" : "403 Forbidden" };
  } catch (e) {
    return { ok: false, kind: e instanceof ExprError ? e.kind : "runtime", error: e instanceof Error ? e.message : String(e) };
  }
}

export function referenceDecision(claims: Claims | null, accountId: string): string {
  if (!claims) return "401 Unauthorized";
  if (claims.alg !== "HS256" || claims.iss !== "itp-identity" || !(claims.exp > NOW)) return "401 Unauthorized";
  const acct = ACCOUNTS[accountId];
  if (!acct) return "404 Not Found";
  return acct.ownerId === claims.sub || (claims.role === "advisor" && acct.advisorId === claims.sub) ? "200 OK" : "403 Forbidden";
}

export const authzRunner: Runner = {
  run: (slots, input) => decide(slots, input.noToken ? null : claimsFromInput(input), String(input.account ?? "A-10442")),
  reference: (input) => referenceDecision(input.noToken ? null : claimsFromInput(input), String(input.account ?? "A-10442")),
  describe: (i) =>
    i.noToken
      ? `No token → GET /accounts/${i.account}`
      : `${i.role} ${i.sub} (alg ${i.alg}, iss ${i.iss}, ${Number(i.expIn) > 0 ? `expires in ${i.expIn}s` : `expired ${-Number(i.expIn)}s ago`}) → GET /accounts/${i.account}`,
};

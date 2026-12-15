import type { ApiRequest, ApiResponse } from "../types";
import { ACCOUNTS, NOW, decide, type Claims } from "../runners/authz";

/**
 * Restoration VI (SWE): a deterministic simulation of the NestJS identity/accounts API. Login checks credentials
 * against stored bcrypt hashes in the real service; here the comparison is simulated (no hashing runs) and the
 * response shapes follow the service's code. GET /accounts/:id runs the participant's own guard conditions
 * (task "authz"), so the API behaves exactly as their code would.
 */

const b64url = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
const unb64url = (s: string) => decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4))));

/** Builds a demo JWT (header.payload.signature). Signatures are opaque in the simulation. */
export function demoToken(header: { alg: string; typ?: string }, payload: Record<string, unknown>, sig = "c2ltdWxhdGVkLXNpZ25hdHVyZQ") {
  return `${b64url(JSON.stringify({ typ: "JWT", ...header }))}.${b64url(JSON.stringify(payload))}.${header.alg === "none" ? "" : sig}`;
}

export const DEMO_TOKENS = {
  customer: demoToken({ alg: "HS256" }, { iss: "itp-identity", sub: "C-1017", role: "customer", iat: NOW - 300, exp: NOW + 600 }),
  advisor: demoToken({ alg: "HS256" }, { iss: "itp-identity", sub: "ADV-07", role: "advisor", iat: NOW - 120, exp: NOW + 780 }),
  expired: demoToken({ alg: "HS256" }, { iss: "itp-identity", sub: "C-1017", role: "customer", iat: NOW - 4000, exp: NOW - 400 }),
  forged: demoToken({ alg: "none" }, { iss: "itp-identity", sub: "C-1022", role: "customer", iat: NOW - 60, exp: NOW + 3600 }),
  foreign: demoToken({ alg: "HS256" }, { iss: "partner-sso", sub: "C-1022", role: "customer", iat: NOW - 60, exp: NOW + 3600 }),
};

const USERS: Record<string, { sub: string; role: string; password: string }> = {
  "m.calder": { sub: "C-1017", role: "customer", password: "Harbour-Light-42" },
  "advisor.07": { sub: "ADV-07", role: "advisor", password: "Ledger-Mint-19" },
};

const json = (status: number, body: unknown, trace: string[]): ApiResponse => ({
  status,
  headers: { "content-type": "application/json; charset=utf-8", "x-request-id": `idn-${(trace.length * 4099 + status).toString(16)}` },
  body: JSON.stringify(body, null, 2),
  trace,
});

function header(req: ApiRequest, name: string) {
  const k = Object.keys(req.headers).find((h) => h.toLowerCase() === name.toLowerCase());
  return k ? req.headers[k] : undefined;
}

export function decodeBearer(value: string | undefined): { claims: Claims | null; note: string } {
  if (!value) return { claims: null, note: "no Authorization header" };
  const m = /^Bearer\s+([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]*)$/.exec(value.trim());
  if (!m) return { claims: null, note: "Authorization is not a Bearer JWT" };
  try {
    const h = JSON.parse(unb64url(m[1])) as { alg?: string };
    const p = JSON.parse(unb64url(m[2])) as Record<string, unknown>;
    return { claims: { alg: String(h.alg ?? ""), iss: String(p.iss ?? ""), sub: String(p.sub ?? ""), role: String(p.role ?? ""), exp: Number(p.exp ?? 0) }, note: `decoded alg=${h.alg} sub=${p.sub}` };
  } catch {
    return { claims: null, note: "token could not be decoded" };
  }
}

export function accountsService(req: ApiRequest, answers: Record<string, unknown>): ApiResponse {
  const trace = [`${req.method} ${req.path}`];
  const url = new URL(req.path, "http://identity-service.internal");
  if (url.pathname === "/auth/login") {
    if (req.method !== "POST") return json(405, { statusCode: 405, message: "Method Not Allowed" }, trace);
    let body: { username?: unknown; password?: unknown };
    try {
      body = JSON.parse(req.body || "{}");
    } catch {
      return json(400, { statusCode: 400, message: "Body must be JSON", error: "Bad Request" }, [...trace, "ValidationPipe: invalid JSON → 400"]);
    }
    if (typeof body.username !== "string" || typeof body.password !== "string" || !body.username || !body.password)
      return json(400, { statusCode: 400, message: ["username must be a string", "password must be a string"], error: "Bad Request" }, [...trace, "ValidationPipe: LoginDto failed → 400"]);
    trace.push("AuthController.login()", "UsersService.findByUsername()");
    const user = USERS[body.username];
    trace.push(user ? "bcrypt.compare(password, user.passwordHash) — simulated" : "user not found — bcrypt.compare against a dummy hash (constant time) — simulated");
    if (!user || user.password !== body.password) return json(401, { statusCode: 401, message: "Invalid username or password", error: "Unauthorized" }, [...trace, "UnauthorizedException → 401"]);
    const token = user.role === "advisor" ? DEMO_TOKENS.advisor : DEMO_TOKENS.customer;
    return json(200, { access_token: token, token_type: "Bearer", expires_in: 900 }, [...trace, "JwtService.sign({ sub, role }, { expiresIn: '15m', issuer: 'itp-identity' })"]);
  }
  const m = /^\/accounts\/([^/]+)\/?$/.exec(url.pathname);
  if (!m) return json(404, { statusCode: 404, message: `Cannot ${req.method} ${url.pathname}`, error: "Not Found" }, [...trace, "RouterExplorer: no route"]);
  if (req.method !== "GET") return json(405, { statusCode: 405, message: "Method Not Allowed" }, trace);
  const { claims, note } = decodeBearer(header(req, "Authorization"));
  trace.push(`JwtAuthGuard: ${note}`);
  const code = ((answers.authz as { slots?: Record<string, string> } | undefined)?.slots ?? {}) as Record<string, string>;
  const accountId = decodeURIComponent(m[1]);
  const outcome = decide(code, claims, accountId);
  if (!outcome.ok) return json(500, { statusCode: 500, message: "Internal server error" }, [...trace, `Guard threw: ${outcome.error}`]);
  const status = Number(outcome.value.slice(0, 3));
  if (status === 401) return json(401, { statusCode: 401, message: "Unauthorized" }, [...trace, "JwtAuthGuard: token rejected → 401"]);
  trace.push("JwtAuthGuard: token accepted");
  if (status === 404) return json(404, { statusCode: 404, message: `Account ${accountId} not found`, error: "Not Found" }, [...trace, "AccountsService: not found → 404"]);
  if (status === 403) return json(403, { statusCode: 403, message: "Forbidden resource", error: "Forbidden" }, [...trace, "AccountAccessGuard: access denied → 403"]);
  const a = ACCOUNTS[accountId];
  return json(200, { id: a.id, name: a.name, type: a.type, ownerId: a.ownerId, advisorId: a.advisorId, currency: "USD" }, [...trace, "AccountAccessGuard: allowed", "AccountsController.findOne()"]);
}

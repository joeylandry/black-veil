import type { ApiRequest, ApiResponse } from "../types";

/**
 * Restoration IV (SWE): a deterministic simulation of the positions-service HTTP API. Responses depend on the
 * participant's own resultMap decisions (task "mapping"), exactly as the real service's output would depend on
 * its MyBatis mapping. No network, no real service.
 */

const SQL_ROWS: Record<string, Record<string, string | number>[]> = {
  "A-10442": [
    { account_id: "A-10442", symbol: "NRTH", net_quantity: 1250, avg_cost: 47.9312, as_of_date: "2026-11-13" },
    { account_id: "A-10442", symbol: "GRNB", net_quantity: 410.5, avg_cost: 98.1044, as_of_date: "2026-11-13" },
    { account_id: "A-10442", symbol: "CSTB", net_quantity: 2000, avg_cost: 50.0021, as_of_date: "2026-11-13" },
  ],
  "A-10450": [{ account_id: "A-10450", symbol: "ASPN", net_quantity: 75, avg_cost: 139.5, as_of_date: "2026-11-13" }],
};
const PROPS = ["accountId", "symbol", "quantity", "averageCost", "asOf"] as const;

const json = (status: number, body: unknown, trace: string[]): ApiResponse => ({
  status,
  headers: { "content-type": "application/json", "x-request-id": `req-${(trace.length * 7919 + status).toString(16)}` },
  body: JSON.stringify(body, null, 2),
  trace,
});

function header(req: ApiRequest, name: string) {
  const k = Object.keys(req.headers).find((h) => h.toLowerCase() === name.toLowerCase());
  return k ? req.headers[k] : undefined;
}

export function positionsService(req: ApiRequest, answers: Record<string, unknown>): ApiResponse {
  const trace = [`${req.method} ${req.path}`];
  const url = new URL(req.path, "http://positions-service.internal");
  const m = /^\/accounts\/([^/]+)\/positions\/?$/.exec(url.pathname);
  if (!m) return json(404, { error: "NOT_FOUND", message: `No route for ${url.pathname}` }, [...trace, "DispatcherServlet: no handler mapping"]);
  if (req.method !== "GET") return json(405, { error: "METHOD_NOT_ALLOWED", message: "Only GET is supported" }, [...trace, "PositionsController: method not allowed"]);
  const auth = header(req, "Authorization");
  if (!auth || !/^Bearer\s+\S+/.test(auth)) return json(401, { error: "UNAUTHENTICATED", message: "Bearer token required" }, [...trace, "SecurityFilterChain: no bearer token → 401"]);
  trace.push("SecurityFilterChain: token accepted", "PositionsController.getPositions()");
  const asOf = url.searchParams.get("asOf");
  if (asOf !== null && !/^\d{4}-\d{2}-\d{2}$/.test(asOf)) return json(400, { error: "INVALID_DATE", message: "asOf must be an ISO date (YYYY-MM-DD)" }, [...trace, "@DateTimeFormat conversion failed → 400"]);
  const accountId = decodeURIComponent(m[1]);
  trace.push(`PositionService.positionsFor(${accountId}, ${asOf ?? "today"})`);
  const rows = SQL_ROWS[accountId];
  if (!rows) return json(404, { error: "ACCOUNT_NOT_FOUND", message: `Account ${accountId} not found` }, [...trace, "PositionService: account lookup empty → AccountNotFoundException → 404"]);
  trace.push("PositionMapper.selectNetPositions → 1 SQL statement", `resultMap PositionRow applied to ${rows.length} rows`);
  const mapping = ((answers.mapping as { cells?: Record<string, Record<string, string>> } | undefined)?.cells ?? {}) as Record<string, Record<string, string>>;
  const unmapped: string[] = [];
  const positions = rows.map((r) =>
    Object.fromEntries(
      PROPS.map((p) => {
        const col = mapping[p]?.column;
        const value = col && col in r ? r[col] : null;
        if (value === null && !unmapped.includes(p)) unmapped.push(p);
        return [p, value];
      }),
    ),
  );
  if (unmapped.length) trace.push(`MyBatis: no column bound to ${unmapped.join(", ")} → null`);
  return json(200, { accountId, asOf: asOf ?? "2026-11-13", positions }, [...trace, "Jackson: PositionResponse serialised"]);
}

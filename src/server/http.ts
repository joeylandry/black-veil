import "server-only";
import { getCurrentUser } from "@/lib/auth/current-user";
import type { SessionUser } from "./auth";

/** JSON route handlers called by the browser: same-origin, JSON body, signed-in participant with an office. */
export async function jsonRequest(req: Request): Promise<{ user: SessionUser; body: unknown } | Response> {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host || new URL(origin).host !== host) return Response.json({ error: "Cross-site request refused." }, { status: 403 });
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) return Response.json({ error: "Expected JSON." }, { status: 415 });
  const user = await getCurrentUser();
  if (!user || !user.regionId) return Response.json({ error: "Please sign in again." }, { status: 401 });
  const text = await req.text();
  if (text.length > 450_000) return Response.json({ error: "Request too large." }, { status: 413 });
  try {
    return { user, body: JSON.parse(text) };
  } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }
}

export function errorResponse(e: unknown) {
  const status = (e as { status?: number }).status;
  const data = (e as { data?: Record<string, unknown> }).data;
  if (e instanceof Error && typeof status === "number") return Response.json({ ...data, error: e.message }, { status });
  console.error("[simulations]", e);
  return Response.json({ error: "Something went wrong. Your work is saved in this browser; try again." }, { status: 500 });
}

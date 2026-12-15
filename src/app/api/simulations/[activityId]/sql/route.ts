import { getDb } from "@/lib/db/client";
import { errorResponse, jsonRequest } from "@/server/http";
import { runSql } from "@/server/simulations";

/** Runs a read-only query against the simulation's sandbox database (never the application database). */
export async function POST(req: Request, ctx: RouteContext<"/api/simulations/[activityId]/sql">) {
  const r = await jsonRequest(req);
  if (r instanceof Response) return r;
  const { activityId } = await ctx.params;
  const body = r.body as { target?: string; query?: string };
  if (typeof body?.query !== "string" || typeof body.target !== "string") return Response.json({ error: "Invalid request." }, { status: 400 });
  try {
    return Response.json(await runSql(await getDb(), r.user, activityId, body.target, body.query));
  } catch (e) {
    return errorResponse(e);
  }
}

import { getDb } from "@/lib/db/client";
import { errorResponse, jsonRequest } from "@/server/http";
import { submit } from "@/server/simulations";

/** The single final submission: graded on the server; any score sent by the browser is ignored. */
export async function POST(req: Request, ctx: RouteContext<"/api/simulations/[activityId]/submit">) {
  const r = await jsonRequest(req);
  if (r instanceof Response) return r;
  const { activityId } = await ctx.params;
  const body = r.body as { answers?: unknown };
  try {
    const result = await submit(await getDb(), r.user, activityId, body?.answers ?? {});
    return Response.json({ ok: true, autoPoints: result.autoPoints, autoMax: result.autoMax, role: result.role });
  } catch (e) {
    return errorResponse(e);
  }
}

import { getDb } from "@/lib/db/client";
import { errorResponse, jsonRequest } from "@/server/http";
import { saveDraft, type WorkspaceState } from "@/server/simulations";

/** Autosave: stores the participant's draft under row level security, with optimistic concurrency. */
export async function PUT(req: Request, ctx: RouteContext<"/api/simulations/[activityId]/draft">) {
  const r = await jsonRequest(req);
  if (r instanceof Response) return r;
  const { activityId } = await ctx.params;
  const body = r.body as { state?: WorkspaceState; revision?: number };
  if (!body?.state || typeof body.state !== "object" || typeof body.state.answers !== "object") return Response.json({ error: "Invalid draft." }, { status: 400 });
  try {
    const saved = await saveDraft(await getDb(), r.user, activityId, { answers: body.state.answers, ui: body.state.ui }, Number(body.revision ?? 0));
    return Response.json(saved);
  } catch (e) {
    return errorResponse(e);
  }
}

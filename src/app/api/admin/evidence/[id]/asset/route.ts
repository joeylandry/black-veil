import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db/client";
import { withGameMaster } from "@/lib/db/context";
import { getAssetAdmin } from "@/server/admin";

/** Game Master preview of an uploaded evidence file, released or not. */
export async function GET(_req: Request, ctx: RouteContext<"/api/admin/evidence/[id]/asset">) {
  const user = await getCurrentUser();
  if (!user?.isGameMaster) return new Response("Not found", { status: 404 });
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const asset = await withGameMaster(await getDb(), user.id, (tx) => getAssetAdmin(tx, id));
  if (!asset) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(asset.data), {
    headers: { "Content-Type": asset.mimeType, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}

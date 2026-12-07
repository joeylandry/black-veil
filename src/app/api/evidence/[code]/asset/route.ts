import { getCurrentUser } from "@/lib/auth/current-user";
import { getReleasedAsset } from "@/server/evidence";
import { asParticipant } from "@/server/participant";

/** Streams an uploaded evidence file, only if its batch is released to the caller's office (enforced by RLS). */
export async function GET(_req: Request, ctx: RouteContext<"/api/evidence/[code]/asset">) {
  const user = await getCurrentUser();
  if (!user || !user.regionId) return new Response("Not found", { status: 404 });
  const { code } = await ctx.params;
  const asset = await asParticipant(user, (tx) => getReleasedAsset(tx, code, "original"));
  if (!asset) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(asset.data), {
    headers: { "Content-Type": asset.mimeType, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}

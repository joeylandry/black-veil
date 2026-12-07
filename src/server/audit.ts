import type { Executor } from "@/lib/db/driver";
import { adminAuditLog } from "@/lib/db/schema";

export async function audit(
  db: Executor,
  entry: { actorId: string | null; action: string; targetType?: string; targetId?: string; details?: Record<string, unknown> },
) {
  await db.insert(adminAuditLog).values({
    actorId: entry.actorId,
    action: entry.action,
    targetType: entry.targetType ?? null,
    targetId: entry.targetId ?? null,
    details: entry.details ?? {},
  });
}

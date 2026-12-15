import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { STAGES } from "@/simulations/registry";
import type { AppDb } from "./driver";
import { evidenceBatches, programStages, restorationActivities, restorationCompletions } from "./schema";

/**
 * Brings the program catalog in line with the built-in simulations (src/simulations). Idempotent; safe on every
 * start-up and in production. It
 *   - titles and describes Restorations I–VIII from their content and marks them ready;
 *   - creates or updates one restoration activity per simulation (keyed by simulation_key), keeping any
 *     Game Master changes to points and required status once created;
 *   - links evidence batches 02–08 to Restorations II–VIII for threshold release (Batch 01 stays on Restoration I;
 *     a Game Master's existing link is never replaced);
 *   - removes the Restoration IX and X shells when they hold no activities (Week 10 is the finale, not a stage);
 *   - removes the local-preview placeholder activity once nobody has completed it.
 */
export async function syncSimulationCatalog(db: AppDb) {
  for (const stage of STAGES) {
    const [row] = await db.select().from(programStages).where(eq(programStages.position, stage.position));
    if (!row) continue;
    await db
      .update(programStages)
      .set({
        title: stage.title,
        description: stage.description,
        internalLabel: stage.internalLabel,
        contentStatus: "ready",
        trackSplit: stage.activities.some((a) => a.track !== null),
        updatedAt: new Date(),
      })
      .where(eq(programStages.id, row.id));

    for (const [i, a] of stage.activities.entries()) {
      const points = stage.position === 2 ? (a.track === null ? 60 : 40) : 100;
      const values = { title: a.title, description: `${a.role} · about ${a.minutes} minutes`, track: a.track, contentStatus: "ready" as const, sortOrder: i, launchUrl: null };
      const [existing] = await db.select({ id: restorationActivities.id }).from(restorationActivities).where(eq(restorationActivities.simulationKey, a.key));
      if (existing) await db.update(restorationActivities).set({ ...values, stageId: row.id, updatedAt: new Date() }).where(eq(restorationActivities.id, existing.id));
      else await db.insert(restorationActivities).values({ ...values, stageId: row.id, simulationKey: a.key, isRequired: true, points });
    }

    if (stage.position > 1) {
      await db
        .update(evidenceBatches)
        .set({ releaseStageId: row.id })
        .where(and(eq(evidenceBatches.number, stage.position), isNull(evidenceBatches.releaseStageId)));
    }
  }

  // The preview seed's placeholder, once no one has a completion recorded on it.
  const placeholders = await db.select({ id: restorationActivities.id }).from(restorationActivities).where(and(eq(restorationActivities.title, "Preview placeholder activity"), isNull(restorationActivities.simulationKey)));
  for (const p of placeholders) {
    const [done] = await db.select({ n: sql<number>`count(*)::int` }).from(restorationCompletions).where(eq(restorationCompletions.activityId, p.id));
    if (!Number(done?.n)) await db.delete(restorationActivities).where(eq(restorationActivities.id, p.id));
  }

  // Restorations IX and X: removed when empty. The finale (Week 10) has no technical stage.
  const extra = await db.select({ id: programStages.id }).from(programStages).where(inArray(programStages.position, [9, 10]));
  for (const s of extra) {
    const [acts] = await db.select({ n: sql<number>`count(*)::int` }).from(restorationActivities).where(eq(restorationActivities.stageId, s.id));
    if (!Number(acts?.n)) await db.delete(programStages).where(eq(programStages.id, s.id));
  }
}

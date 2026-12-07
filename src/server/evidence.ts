import { and, asc, desc, eq, ilike, or, sql } from "drizzle-orm";
import type { AppDb, Executor } from "@/lib/db/driver";
import {
  evidenceAssets,
  evidenceBatches,
  evidenceItems,
  programSettings,
  programStages,
  regionalEvidenceReleases,
} from "@/lib/db/schema";
import { resolveCanon } from "@/content/canon";

/** Columns a participant may select from evidence_items. */
const participantItemColumns = {
  id: evidenceItems.id,
  code: evidenceItems.code,
  title: evidenceItems.title,
  docType: evidenceItems.docType,
  batchId: evidenceItems.batchId,
  renderer: evidenceItems.renderer,
  preparedDate: evidenceItems.preparedDate,
  classification: evidenceItems.classification,
  provenance: evidenceItems.provenance,
  sortOrder: evidenceItems.sortOrder,
};

export type EvidenceSummary = {
  id: string;
  code: string;
  title: string;
  docType: string;
  batchNumber: number;
  renderer: string;
  releasedAt: Date | null;
  hasAsset: boolean;
  content: Record<string, unknown>;
  classification: string | null;
};

export type EvidenceFilters = { q?: string; type?: string; batch?: number; sort?: "released" | "title" };

/**
 * Released evidence visible to the participant (inside withParticipant). RLS returns only items whose batch
 * is released to the caller's office; nothing else exists from the participant's point of view.
 */
export async function listReleasedEvidence(tx: Executor, filters: EvidenceFilters = {}): Promise<EvidenceSummary[]> {
  const conditions = [eq(regionalEvidenceReleases.regionId, sql`app_user_region()`)];
  if (filters.q?.trim()) {
    const q = `%${filters.q.trim().replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
    conditions.push(or(ilike(evidenceItems.title, q), ilike(evidenceItems.code, q), ilike(evidenceItems.docType, q))!);
  }
  if (filters.type) conditions.push(eq(evidenceItems.docType, filters.type));
  if (filters.batch) conditions.push(eq(evidenceBatches.number, filters.batch));
  const rows = await tx
    .select({
      id: participantItemColumns.id,
      code: participantItemColumns.code,
      title: participantItemColumns.title,
      docType: participantItemColumns.docType,
      renderer: participantItemColumns.renderer,
      content: evidenceItems.content,
      classification: participantItemColumns.classification,
      batchNumber: evidenceBatches.number,
      releasedAt: regionalEvidenceReleases.releasedAt,
      hasAsset: sql<boolean>`exists (select 1 from evidence_assets a where a.evidence_id = "evidence_items"."id" and a.kind = 'original')`,
    })
    .from(evidenceItems)
    .innerJoin(evidenceBatches, eq(evidenceBatches.id, evidenceItems.batchId))
    .innerJoin(regionalEvidenceReleases, eq(regionalEvidenceReleases.batchId, evidenceItems.batchId))
    .where(and(...conditions))
    .orderBy(
      ...(filters.sort === "title"
        ? [asc(evidenceItems.title)]
        : [desc(regionalEvidenceReleases.releasedAt), asc(evidenceBatches.number), asc(evidenceItems.sortOrder)]),
    );
  return rows;
}

export async function listEvidenceTypes(tx: Executor) {
  const rows = await tx.selectDistinct({ docType: evidenceItems.docType }).from(evidenceItems).orderBy(asc(evidenceItems.docType));
  return rows.map((r) => r.docType);
}

export type EvidenceDocument = EvidenceSummary & {
  provenance: string | null;
  preparedDate: string | null;
};

/** One released document with its full content, or null if it is not released to the caller's office. */
export async function getReleasedEvidence(tx: Executor, code: string): Promise<EvidenceDocument | null> {
  const [row] = await tx
    .select({
      ...participantItemColumns,
      content: evidenceItems.content,
      batchNumber: evidenceBatches.number,
      releasedAt: regionalEvidenceReleases.releasedAt,
      hasAsset: sql<boolean>`exists (select 1 from evidence_assets a where a.evidence_id = "evidence_items"."id" and a.kind = 'original')`,
    })
    .from(evidenceItems)
    .innerJoin(evidenceBatches, eq(evidenceBatches.id, evidenceItems.batchId))
    .innerJoin(regionalEvidenceReleases, eq(regionalEvidenceReleases.batchId, evidenceItems.batchId))
    .where(and(eq(evidenceItems.code, code.toUpperCase()), eq(regionalEvidenceReleases.regionId, sql`app_user_region()`)))
    .limit(1);
  return row ?? null;
}

export async function getReleasedAsset(tx: Executor, code: string, kind: "original" | "thumbnail") {
  const [row] = await tx
    .select({ mimeType: evidenceAssets.mimeType, data: evidenceAssets.data })
    .from(evidenceAssets)
    .innerJoin(evidenceItems, eq(evidenceItems.id, evidenceAssets.evidenceId))
    .where(and(eq(evidenceItems.code, code.toUpperCase()), eq(evidenceAssets.kind, kind)))
    .limit(1);
  return row ?? null;
}

export type BatchTab = { number: number; released: boolean; uploading: boolean };

/**
 * Batch tabs for the archive. Only the batch number and the caller's own release state are exposed; the
 * "uploading" flag is set for an unreleased batch whose linked restoration stage is currently active.
 * Must not touch the system connection: on the single-connection local database that would deadlock.
 * No names, counts or metadata of unreleased evidence are ever returned.
 */
export async function getBatchTabs(tx: Executor, uploadingNumbers: Set<number>): Promise<BatchTab[]> {
  const mine = await tx
    .select({ number: evidenceBatches.number, status: regionalEvidenceReleases.status })
    .from(evidenceBatches)
    .leftJoin(
      regionalEvidenceReleases,
      and(eq(regionalEvidenceReleases.batchId, evidenceBatches.id), eq(regionalEvidenceReleases.regionId, sql`app_user_region()`)),
    )
    .orderBy(asc(evidenceBatches.number));
  return mine.map((b) => ({
    number: b.number,
    released: b.status === "released",
    uploading: b.status !== "released" && uploadingNumbers.has(b.number),
  }));
}

/**
 * Batch numbers whose linked restoration stage is active (read with the system connection, outside any
 * participant transaction). Only numbers leave this function.
 */
export async function getUploadingBatchNumbers(system: AppDb) {
  const rows = await system
    .select({ number: evidenceBatches.number })
    .from(evidenceBatches)
    .innerJoin(programStages, eq(programStages.id, evidenceBatches.releaseStageId))
    .where(eq(programStages.status, "active"));
  return new Set(rows.map((r) => r.number));
}

/** Story canon for filling {{victim}}-style tokens in documents. Read with the system connection. */
export async function getCanon(system: AppDb) {
  const [row] = await system.select({ storyCanon: programSettings.storyCanon }).from(programSettings).limit(1);
  return resolveCanon(row?.storyCanon);
}

export function batchLabel(n: number) {
  return `Batch ${String(n).padStart(2, "0")}`;
}

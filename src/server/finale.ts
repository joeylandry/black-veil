import "server-only";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { AppDb, Executor } from "@/lib/db/driver";
import { finaleConfiguration, finaleSubmissions, type FinaleStatus, profiles } from "@/lib/db/schema";
import { audit } from "./audit";
import { consumeRateLimit } from "./rate-limit";
import { syncScoreEvents } from "./scores";

/**
 * The Final Investigation (program week 10): story and gameplay only — no technical work. Everything a
 * participant sees here is written by the Game Masters in Admin → Finale from established canon; the code
 * supplies no story content, clues or answers of its own.
 *
 * Visibility: not_configured / draft → hidden; open → introduction and questions, one submission each;
 * closed → read-only; revealed → the Game Masters' reveal text and each participant's marks.
 * Accepted answers are never sent to participants. Finale points are recorded once per participant per
 * scoring configuration (source 'finale'), never for speed.
 */

export const finaleQuestion = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,40}$/),
  prompt: z.string().min(1).max(2000),
  kind: z.enum(["text", "choice"]),
  options: z.array(z.string().min(1).max(200)).max(12).default([]),
  points: z.number().min(0).max(1000),
  /** Game Masters only. Empty: marked by a Game Master. */
  accepted: z.array(z.string().min(1).max(300)).max(20).default([]),
});
export const finaleSettings = z.object({
  title: z.string().max(120).default("The Final Investigation"),
  intro: z.string().max(20000).default(""),
  questions: z.array(finaleQuestion).max(30).default([]),
  reveal: z.string().max(40000).default(""),
});
export type FinaleQuestion = z.infer<typeof finaleQuestion>;
export type FinaleSettings = z.infer<typeof finaleSettings>;

export class FinaleError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export function parseSettings(raw: unknown): FinaleSettings {
  const r = finaleSettings.safeParse(raw ?? {});
  return r.success ? r.data : finaleSettings.parse({});
}

const VISIBLE: FinaleStatus[] = ["open", "closed", "revealed"];

export async function finaleStatus(db: AppDb | Executor): Promise<FinaleStatus> {
  const [c] = await db.select({ status: finaleConfiguration.status }).from(finaleConfiguration).limit(1);
  return c?.status ?? "not_configured";
}

export const isFinaleVisible = (s: FinaleStatus) => VISIBLE.includes(s);

/** What a participant may see now. Never includes accepted answers; the reveal only once revealed. */
export async function finaleForParticipant(db: AppDb, profileId: string) {
  const [c] = await db.select().from(finaleConfiguration).limit(1);
  if (!c || !isFinaleVisible(c.status)) return null;
  const s = parseSettings(c.settings);
  const [mine] = await db.select().from(finaleSubmissions).where(eq(finaleSubmissions.profileId, profileId));
  const revealed = c.status === "revealed";
  return {
    status: c.status,
    title: s.title,
    intro: s.intro,
    questions: s.questions.map((q) => ({ id: q.id, prompt: q.prompt, kind: q.kind, options: q.options, points: q.points })),
    reveal: revealed ? s.reveal : null,
    submission: mine
      ? { answers: mine.answers, submittedAt: mine.submittedAt, marks: revealed ? mine.marks : null, points: revealed ? Number(mine.points) : null }
      : null,
  };
}

const norm = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Marks the questions that have accepted answers; the rest stay null for a Game Master. */
export function autoMark(questions: FinaleQuestion[], answers: Record<string, string>) {
  const marks: Record<string, number | null> = {};
  for (const q of questions) {
    if (!q.accepted.length) {
      marks[q.id] = null;
      continue;
    }
    const a = norm(answers[q.id] ?? "");
    marks[q.id] = a && q.accepted.some((x) => norm(x) === a) ? q.points : 0;
  }
  return marks;
}

const total = (marks: Record<string, number | null>) => Object.values(marks).reduce<number>((n, v) => n + (v ?? 0), 0);

export async function submitFinale(db: AppDb, user: { id: string; regionId: string | null }, raw: unknown) {
  if (!user.regionId) throw new FinaleError("Only participants can take part in the Final Investigation.", 403);
  if (!(await consumeRateLimit(db, `finale:${user.id}`, 6, 60))) throw new FinaleError("Too many attempts. Wait a moment and try again.", 429);
  return db.transaction(async (tx) => {
    const [c] = await tx.select().from(finaleConfiguration).limit(1);
    if (!c || c.status !== "open") throw new FinaleError("The Final Investigation is not open for answers.", 403);
    const s = parseSettings(c.settings);
    const input = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const answers: Record<string, string> = {};
    for (const q of s.questions) {
      const v = typeof input[q.id] === "string" ? (input[q.id] as string).slice(0, 4000) : "";
      if (q.kind === "choice" && v && !q.options.includes(v)) throw new FinaleError("Choose one of the listed options.");
      answers[q.id] = v;
    }
    const marks = autoMark(s.questions, answers);
    const inserted = await tx.insert(finaleSubmissions).values({ profileId: user.id, answers, marks, points: total(marks) }).onConflictDoNothing().returning({ id: finaleSubmissions.profileId });
    if (!inserted.length) throw new FinaleError("You have already submitted your answers.", 409);
    await syncScoreEvents(tx, { profileId: user.id });
  });
}

/* ─────────────────────────────── Game Master ─────────────────────────────── */

export async function getFinaleAdmin(tx: Executor) {
  const [c] = await tx.select().from(finaleConfiguration).limit(1);
  const subs = await tx
    .select({ s: finaleSubmissions, name: profiles.fullName, email: profiles.email, regionId: profiles.regionId })
    .from(finaleSubmissions)
    .innerJoin(profiles, eq(profiles.id, finaleSubmissions.profileId))
    .orderBy(finaleSubmissions.submittedAt);
  return { status: c?.status ?? ("not_configured" as FinaleStatus), notes: c?.notes ?? null, settings: parseSettings(c?.settings), submissions: subs };
}

export async function updateFinaleConfig(tx: Executor, actorId: string, input: { status: FinaleStatus; notes: string | null; settings: FinaleSettings }) {
  const s = finaleSettings.parse(input.settings);
  const ids = new Set<string>();
  for (const q of s.questions) {
    if (ids.has(q.id)) throw new FinaleError(`Question id “${q.id}” is used twice.`);
    ids.add(q.id);
    if (q.kind === "choice" && q.options.length < 2) throw new FinaleError(`Question “${q.id}” needs at least two options.`);
  }
  if (isFinaleVisible(input.status) && (!s.intro.trim() || !s.questions.length)) throw new FinaleError("Write an introduction and at least one question before opening the Final Investigation.");
  if (input.status === "revealed" && !s.reveal.trim()) throw new FinaleError("Write the reveal before revealing.");
  const [before] = await tx.select({ status: finaleConfiguration.status }).from(finaleConfiguration).limit(1);
  const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(finaleSubmissions);
  if (Number(n) > 0) {
    // Questions answered by participants must keep their ids.
    const old = (await tx.select({ settings: finaleConfiguration.settings }).from(finaleConfiguration).limit(1))[0];
    const oldIds = parseSettings(old?.settings).questions.map((q) => q.id);
    if (oldIds.some((id) => !ids.has(id))) throw new FinaleError("Participants have already answered: questions cannot be removed or renamed now.");
  }
  await tx.update(finaleConfiguration).set({ status: input.status, notes: input.notes, settings: s, updatedAt: new Date(), updatedBy: actorId });
  if ((before?.status === "revealed") !== (input.status === "revealed")) await syncScoreEvents(tx, { actorId });
  await audit(tx, { actorId, action: "finale.update", targetType: "finale_configuration", details: { from: before?.status ?? null, to: input.status, questions: s.questions.length } });
}

export async function markFinale(tx: Executor, actorId: string, profileId: string, raw: Record<string, number | null>) {
  const [c] = await tx.select().from(finaleConfiguration).limit(1);
  const s = parseSettings(c?.settings);
  const [sub] = await tx.select().from(finaleSubmissions).where(eq(finaleSubmissions.profileId, profileId));
  if (!sub) throw new FinaleError("Submission not found.", 404);
  const marks: Record<string, number | null> = {};
  for (const q of s.questions) {
    const v = raw[q.id];
    if (v === null || v === undefined || Number.isNaN(v)) marks[q.id] = sub.marks[q.id] ?? null;
    else if (v < 0 || v > q.points) throw new FinaleError(`Mark “${q.id}” between 0 and ${q.points}.`);
    else marks[q.id] = Math.round(v * 2) / 2;
  }
  const points = total(marks);
  await tx.update(finaleSubmissions).set({ marks, points, markedBy: actorId, markedAt: new Date() }).where(eq(finaleSubmissions.profileId, profileId));
  await syncScoreEvents(tx, { profileId, actorId });
  await audit(tx, { actorId, action: "finale.mark", targetType: "profile", targetId: profileId, details: { points } });
}

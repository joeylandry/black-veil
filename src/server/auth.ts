import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import type { AppDb } from "@/lib/db/driver";
import { authTokens, profiles, regionalAccessCodes, regions, userRoles, type Track } from "@/lib/db/schema";
import { hashAccessCode, hashToken, newToken } from "@/lib/auth/crypto";
import { consumeRateLimit } from "./rate-limit";

export const TOKEN_TTL_MINUTES = 30;

export const registrationSchema = z.object({
  accessCode: z.string().trim().min(4, "Enter your regional access code.").max(64),
  fullName: z
    .string()
    .trim()
    .min(2, "Enter your full name.")
    .max(120, "That name is too long.")
    .regex(/^[^<>{}]+$/, "Use letters, spaces and ordinary punctuation."),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(254),
  track: z.enum(["swe", "sa"], { error: "Choose your track." }),
});

export const signInSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(254),
});

export type IssuedToken = { token: string; purpose: "register" | "sign_in"; email: string };
export type RegistrationResult =
  | { ok: true; issued: IssuedToken | null }
  | { ok: false; error: string; field?: "accessCode" | "fullName" | "email" | "track" | "form" };

async function issueToken(db: AppDb, profileId: string, purpose: "register" | "sign_in") {
  const token = newToken();
  await db.insert(authTokens).values({
    profileId,
    tokenHash: hashToken(token),
    purpose,
    expiresAt: new Date(Date.now() + TOKEN_TTL_MINUTES * 60 * 1000),
  });
  return token;
}

async function findProfileByEmail(db: AppDb, email: string) {
  const [row] = await db.select().from(profiles).where(sql`lower(${profiles.email}) = ${email.toLowerCase()}`).limit(1);
  return row ?? null;
}

/**
 * New participant registration. The office is assigned from the access code — never from client input.
 * An already-registered email gets a sign-in link instead, and the response does not reveal which happened.
 */
export async function registerParticipant(
  db: AppDb,
  input: { accessCode: unknown; fullName: unknown; email: unknown; track: unknown },
  clientKey: string,
): Promise<RegistrationResult> {
  if (!(await consumeRateLimit(db, `register:${clientKey}`, 10, 15 * 60))) {
    return { ok: false, field: "form", error: "Too many attempts. Please wait a few minutes and try again." };
  }
  const parsed = registrationSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, field: issue.path[0] as "accessCode" | "fullName" | "email" | "track", error: issue.message };
  }
  const { accessCode, fullName, email, track } = parsed.data;
  if (!(await consumeRateLimit(db, `register-email:${email}`, 5, 60 * 60))) {
    return { ok: false, field: "form", error: "Too many attempts for this email. Please try again later." };
  }

  const [code] = await db
    .select()
    .from(regionalAccessCodes)
    .where(and(eq(regionalAccessCodes.codeHash, hashAccessCode(accessCode)), eq(regionalAccessCodes.status, "active")))
    .limit(1);
  if (!code) {
    return { ok: false, field: "accessCode", error: "That access code was not recognised. Check it with your program coordinator." };
  }

  const existing = await findProfileByEmail(db, email);
  if (existing?.status === "active") {
    return { ok: true, issued: { token: await issueToken(db, existing.id, "sign_in"), purpose: "sign_in", email } };
  }
  if (existing?.status === "disabled") return { ok: true, issued: null };

  let profileId: string;
  if (existing) {
    // Unverified registration: the latest attempt wins until the email is verified.
    await db
      .update(profiles)
      .set({ fullName, regionId: code.regionId, track, accessCodeId: code.id, updatedAt: new Date() })
      .where(eq(profiles.id, existing.id));
    profileId = existing.id;
  } else {
    const [created] = await db
      .insert(profiles)
      .values({ email, fullName, regionId: code.regionId, track, accessCodeId: code.id, status: "pending" })
      .returning({ id: profiles.id });
    profileId = created.id;
  }
  return { ok: true, issued: { token: await issueToken(db, profileId, "register"), purpose: "register", email } };
}

/** Returning participant sign-in. Unknown or unverified emails get the same response but no link. */
export async function requestSignIn(
  db: AppDb,
  input: { email: unknown },
  clientKey: string,
): Promise<{ ok: true; issued: IssuedToken | null } | { ok: false; error: string }> {
  if (!(await consumeRateLimit(db, `signin:${clientKey}`, 10, 15 * 60))) {
    return { ok: false, error: "Too many attempts. Please wait a few minutes and try again." };
  }
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { email } = parsed.data;
  if (!(await consumeRateLimit(db, `signin-email:${email}`, 5, 60 * 60))) {
    return { ok: false, error: "Too many sign-in requests for this email. Please try again later." };
  }
  const profile = await findProfileByEmail(db, email);
  if (!profile || profile.status !== "active") return { ok: true, issued: null };
  return { ok: true, issued: { token: await issueToken(db, profile.id, "sign_in"), purpose: "sign_in", email } };
}

/**
 * Consumes a one-time sign-in or registration token. Registration tokens activate the pending profile.
 * Returns the profile id and session epoch, or null if the token is unknown, used, or expired.
 */
export async function consumeAuthToken(db: AppDb, token: string) {
  if (!token || token.length > 200) return null;
  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(authTokens)
      .set({ consumedAt: new Date() })
      .where(and(eq(authTokens.tokenHash, hashToken(token)), isNull(authTokens.consumedAt), gt(authTokens.expiresAt, new Date())))
      .returning();
    if (!row) return null;
    const [profile] = await tx.select().from(profiles).where(eq(profiles.id, row.profileId));
    if (!profile || profile.status === "disabled") return null;
    const now = new Date();
    await tx
      .update(profiles)
      .set(
        row.purpose === "register" && profile.status === "pending"
          ? { status: "active", verifiedAt: now, lastSignInAt: now, updatedAt: now }
          : { lastSignInAt: now },
      )
      .where(eq(profiles.id, profile.id));
    if (profile.status === "pending" && row.purpose !== "register") return null;
    return { profileId: profile.id, epoch: profile.sessionEpoch };
  });
}

export type SessionUser = {
  id: string;
  email: string;
  fullName: string;
  regionId: string | null;
  regionLabel: string | null;
  track: Track | null;
  isGameMaster: boolean;
  sessionEpoch: number;
};

/** Loads an active profile for a verified session. */
export async function loadSessionUser(db: AppDb, profileId: string, epoch: number): Promise<SessionUser | null> {
  const [row] = await db
    .select({
      id: profiles.id,
      email: profiles.email,
      fullName: profiles.fullName,
      regionId: profiles.regionId,
      regionLabel: regions.label,
      track: profiles.track,
      status: profiles.status,
      sessionEpoch: profiles.sessionEpoch,
    })
    .from(profiles)
    .leftJoin(regions, eq(regions.id, profiles.regionId))
    .where(eq(profiles.id, profileId));
  if (!row || row.status !== "active" || row.sessionEpoch !== epoch) return null;
  const roles = await db.select().from(userRoles).where(eq(userRoles.profileId, profileId));
  return {
    id: row.id,
    email: row.email,
    fullName: row.fullName,
    regionId: row.regionId,
    regionLabel: row.regionLabel,
    track: row.track,
    isGameMaster: roles.some((r) => r.role === "game_master"),
    sessionEpoch: row.sessionEpoch,
  };
}

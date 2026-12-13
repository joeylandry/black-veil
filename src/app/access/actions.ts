"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db/client";
import { devLinksEnabled, sendAuthEmail } from "@/lib/email";
import { clientKey, siteOrigin } from "@/lib/site-url";
import { registerParticipant, requestSignIn, type IssuedToken } from "@/server/auth";
import { timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { setSession } from "@/lib/auth/session";
import { profiles } from "@/lib/db/schema";
import { ensureDemoAccounts } from "@/lib/db/seed";
import { DEMO_ACCOUNTS, DEMO_PASSWORD, demoLoginsEnabled } from "@/lib/demo-logins";

export type AccessFormState = { error?: string; field?: string; values?: Record<string, string> };

async function deliver(issued: IssuedToken | null) {
  if (!issued) return;
  const url = `${await siteOrigin()}/auth/confirm?token=${encodeURIComponent(issued.token)}`;
  await sendAuthEmail(issued.email, url, issued.purpose);
  if (devLinksEnabled()) {
    // Local development only: there is no email provider, so the check-email page shows the link.
    (await cookies()).set("bv_dev_link", url, { httpOnly: true, sameSite: "lax", path: "/access", maxAge: 600 });
  }
}

export async function registerAction(_prev: AccessFormState, formData: FormData): Promise<AccessFormState> {
  const values = {
    accessCode: String(formData.get("accessCode") ?? ""),
    fullName: String(formData.get("fullName") ?? ""),
    email: String(formData.get("email") ?? ""),
    track: String(formData.get("track") ?? ""),
  };
  const db = await getDb();
  const result = await registerParticipant(db, values, await clientKey());
  if (!result.ok) return { error: result.error, field: result.field, values: { fullName: values.fullName, email: values.email, track: values.track } };
  try {
    await deliver(result.issued);
  } catch (error) {
    console.error("[auth] email delivery failed", error);
    return { error: "We could not send the verification email. Please try again shortly.", field: "form", values };
  }
  redirect(`/access/check-email?for=register`);
}

export async function signInAction(_prev: AccessFormState, formData: FormData): Promise<AccessFormState> {
  const email = String(formData.get("email") ?? "");
  const db = await getDb();
  const result = await requestSignIn(db, { email }, await clientKey());
  if (!result.ok) return { error: result.error, field: "signInEmail", values: { signInEmail: email } };
  try {
    await deliver(result.issued);
  } catch (error) {
    console.error("[auth] email delivery failed", error);
    return { error: "We could not send the sign-in email. Please try again shortly.", values: { signInEmail: email } };
  }
  redirect(`/access/check-email?for=sign_in`);
}

/**
 * DEMO / LOCAL PREVIEW ONLY: email + password sign-in for the fixed demo accounts. Refuses everywhere else.
 * Sets the same signed session cookie as the email-link flow, so roles and database permissions apply as usual.
 */
export async function demoSignInAction(_prev: AccessFormState, formData: FormData): Promise<AccessFormState> {
  if (!demoLoginsEnabled()) return { error: "Demo logins are not available here.", field: "demo" };
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const account = DEMO_ACCOUNTS.find((a) => a.email === email);
  const a = Buffer.from(password);
  const b = Buffer.from(DEMO_PASSWORD);
  if (!account || a.length !== b.length || !timingSafeEqual(a, b)) {
    return { error: "That email and password do not match a demo login.", field: "demo", values: { demoEmail: email } };
  }
  const db = await getDb();
  await ensureDemoAccounts(db);
  const [profile] = await db.select().from(profiles).where(eq(profiles.email, account.email));
  if (!profile || profile.status !== "active") return { error: "This demo login is disabled.", field: "demo", values: { demoEmail: email } };
  await setSession(profile.id, profile.sessionEpoch);
  redirect(account.gameMaster ? "/admin" : "/");
}

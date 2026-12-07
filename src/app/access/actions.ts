"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db/client";
import { devLinksEnabled, sendAuthEmail } from "@/lib/email";
import { clientKey, siteOrigin } from "@/lib/site-url";
import { registerParticipant, requestSignIn, type IssuedToken } from "@/server/auth";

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
  };
  const db = await getDb();
  const result = await registerParticipant(db, values, await clientKey());
  if (!result.ok) return { error: result.error, field: result.field, values: { fullName: values.fullName, email: values.email } };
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

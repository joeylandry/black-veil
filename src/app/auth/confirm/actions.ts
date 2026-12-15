"use server";

import { redirect } from "next/navigation";
import { getDb } from "@/lib/db/client";
import { setSession } from "@/lib/auth/session";
import { consumeAuthToken } from "@/server/auth";

export async function confirmAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const result = await consumeAuthToken(await getDb(), token);
  if (!result) redirect("/auth/confirm?expired=1");
  await setSession(result.profileId, result.epoch);
  redirect("/boot");
}

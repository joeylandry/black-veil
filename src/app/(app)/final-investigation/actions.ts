"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireParticipant } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db/client";
import { FinaleError, submitFinale } from "@/server/finale";

export async function submitFinaleAction(fd: FormData) {
  const user = await requireParticipant();
  const answers: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (k.startsWith("q:") && typeof v === "string") answers[k.slice(2)] = v;
  try {
    await submitFinale(await getDb(), user, answers);
  } catch (e) {
    if (e instanceof FinaleError) redirect(`/final-investigation?error=${encodeURIComponent(e.message)}`);
    throw e;
  }
  revalidatePath("/final-investigation");
  redirect("/final-investigation?notice=submitted");
}

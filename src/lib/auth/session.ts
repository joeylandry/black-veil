import "server-only";
import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { sign } from "./crypto";

const COOKIE = "bv_session";
const TTL_SECONDS = 60 * 60 * 24 * 30;

type Payload = { p: string; e: number; x: number };

function encode(payload: Payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body)}`;
}

function decode(token: string): Payload | null {
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;
  const a = Buffer.from(signature);
  const b = Buffer.from(sign(body));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Payload;
    if (typeof payload.p !== "string" || typeof payload.e !== "number" || Date.now() > payload.x) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function setSession(profileId: string, epoch: number) {
  (await cookies()).set(COOKIE, encode({ p: profileId, e: epoch, x: Date.now() + TTL_SECONDS * 1000 }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: TTL_SECONDS,
  });
}

export async function clearSession() {
  (await cookies()).delete(COOKIE);
}

export async function readSession(): Promise<{ profileId: string; epoch: number } | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const payload = decode(token);
  return payload ? { profileId: payload.p, epoch: payload.e } : null;
}

import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";
import { DEMO_SESSION_SECRET, demoMode } from "../demo";

const DEV_SECRET = "local-preview-only-secret-do-not-use-in-production";

/** Server secret used for code hashing and session signing. Required in production. */
export function serverSecret(name: "SESSION_SECRET" | "ACCESS_CODE_PEPPER" = "SESSION_SECRET"): string {
  const value = process.env[name] || (name === "ACCESS_CODE_PEPPER" ? process.env.SESSION_SECRET : undefined);
  if (value) return value;
  if (demoMode()) return DEMO_SESSION_SECRET;
  if (process.env.NODE_ENV === "production") {
    throw new Error(`${name} is not set. See .env.example.`);
  }
  return DEV_SECRET;
}

/** Codes are compared case-insensitively, ignoring spaces and hyphens ("bv 7kq4 m2xd" = "BV-7KQ4-M2XD"). */
export function normalizeAccessCode(code: string) {
  return code.trim().toUpperCase().replace(/[\s\-‐-―]+/g, "");
}

/**
 * Regional access codes are stored only as an HMAC of the normalised code. Codes are generated with high
 * entropy, so a keyed hash (rather than a slow password hash) is appropriate and allows indexed lookup.
 */
export function hashAccessCode(code: string) {
  return createHmac("sha256", serverSecret("ACCESS_CODE_PEPPER")).update(normalizeAccessCode(code)).digest("hex");
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I

/** e.g. "BV-7KQ4-M2XD" — about 50 bits of entropy. */
export function generateAccessCode() {
  const pick = () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  const group = () => Array.from({ length: 4 }, pick).join("");
  return `BV-${group()}-${group()}`;
}

export function codeHint(code: string) {
  return normalizeAccessCode(code).slice(-2);
}

export function newToken() {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function sign(payload: string) {
  return createHmac("sha256", serverSecret()).update(payload).digest("base64url");
}

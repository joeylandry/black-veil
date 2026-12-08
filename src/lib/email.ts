import "server-only";
import { demoMode } from "./demo";

/** Demo mode never sends email, even when a provider key is present. */
export function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY) && !demoMode();
}

/** Local development without an email provider, or demo mode: links are shown on screen instead of sent. */
export function devLinksEnabled() {
  return demoMode() || (!emailConfigured() && process.env.NODE_ENV !== "production");
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/**
 * Sends the passwordless sign-in / verification email through Resend. Without RESEND_API_KEY in development,
 * logs the link instead. In production without a key, throws: sign-in cannot work without email delivery.
 */
export async function sendAuthEmail(to: string, url: string, purpose: "register" | "sign_in") {
  const subject = purpose === "register" ? "Verify your email — The Black Veil" : "Your sign-in link — The Black Veil";
  const intro =
    purpose === "register"
      ? "Confirm your email address to complete registration for the Fidelity LEAP Investigative Initiative."
      : "Use this link to sign in to the Fidelity LEAP Investigative Initiative.";
  if (!emailConfigured()) {
    if (process.env.NODE_ENV === "production" && !demoMode()) throw new Error("RESEND_API_KEY is not configured.");
    console.log(`[dev] ${purpose} link for ${to}: ${url}`);
    return;
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM || "The Black Veil <onboarding@resend.dev>",
      to,
      subject,
      html: `<div style="font-family:Arial,sans-serif;color:#1b1b1b"><p>${intro}</p><p><a href="${escapeHtml(url)}">Continue to The Black Veil</a></p><p style="color:#666">This link expires in 30 minutes and can be used once. If you did not request it, you can ignore this email.</p></div>`,
      text: `${intro}\n\n${url}\n\nThis link expires in 30 minutes and can be used once.`,
    }),
  });
  if (!response.ok) throw new Error(`Email delivery failed (${response.status}).`);
}

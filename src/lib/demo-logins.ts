import "server-only";
import { devLinksEnabled } from "./email";
import { demoMode } from "./demo";

export { DEMO_ACCOUNTS, DEMO_PASSWORD } from "./demo";

/** Demo logins work in demo mode (Vercel previews) and in local preview (no DATABASE_URL, no email provider). */
export function demoLoginsEnabled() {
  return demoMode() || (devLinksEnabled() && !process.env.DATABASE_URL);
}

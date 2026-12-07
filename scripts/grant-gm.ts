/**
 * Creates (or promotes) a Game Master account.
 *   npm run gm:grant -- someone@example.com "Full Name"
 * The account signs in with the ordinary email sign-in. Game Masters have no office unless one is set in Admin.
 */
import { eq, sql } from "drizzle-orm";
import { createDriver } from "@/lib/db/driver";
import { adminAuditLog, profiles, userRoles } from "@/lib/db/schema";

const [email, ...nameParts] = process.argv.slice(2);
if (!email || !email.includes("@")) {
  console.error('Usage: npm run gm:grant -- someone@example.com "Full Name"');
  process.exit(1);
}
const normalized = email.trim().toLowerCase();
const driver = await createDriver();
const db = driver.db;
let [profile] = await db.select().from(profiles).where(sql`lower(${profiles.email}) = ${normalized}`);
if (!profile) {
  [profile] = await db
    .insert(profiles)
    .values({ email: normalized, fullName: nameParts.join(" ") || normalized, status: "active", verifiedAt: new Date() })
    .returning();
} else if (profile.status !== "active") {
  await db.update(profiles).set({ status: "active", verifiedAt: new Date() }).where(eq(profiles.id, profile.id));
}
await db.insert(userRoles).values({ profileId: profile.id, role: "game_master" }).onConflictDoNothing();
await db.insert(adminAuditLog).values({ action: "role.grant_game_master", targetType: "profile", targetId: profile.id, details: { via: "cli" } });
console.log(`${normalized} is a Game Master.`);
await driver.close();

import { createDriver } from "@/lib/db/driver";
import { runMigrations } from "@/lib/db/migrate";
import { refreshEvidenceContent, seedBase, seedLocalPreview } from "@/lib/db/seed";

const args = new Set(process.argv.slice(2));
const driver = await createDriver();
await runMigrations(driver.migrator);
await seedBase(driver.db);
console.log("Base data seeded (offices, stage shells, batches, Batch 01 and Batch 02 artifacts).");
if (args.has("--refresh-content")) {
  await refreshEvidenceContent(driver.db);
  console.log("Batch 01 and Batch 02 artifact content refreshed from src/content.");
}
if (args.has("--demo")) await seedLocalPreview(driver.db, { log: true });
await driver.close();

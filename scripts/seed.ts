import { createDriver } from "@/lib/db/driver";
import { runMigrations } from "@/lib/db/migrate";
import { refreshBatchOneContent, seedBase, seedLocalPreview } from "@/lib/db/seed";

const args = new Set(process.argv.slice(2));
const driver = await createDriver();
await runMigrations(driver.migrator);
await seedBase(driver.db);
console.log("Base data seeded (offices, stage shells, batches, Batch 01 artifacts).");
if (args.has("--refresh-content")) {
  await refreshBatchOneContent(driver.db);
  console.log("Batch 01 artifact content refreshed from src/content.");
}
if (args.has("--demo")) await seedLocalPreview(driver.db, { log: true });
await driver.close();

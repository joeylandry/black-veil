import { createDriver } from "@/lib/db/driver";
import { runMigrations } from "@/lib/db/migrate";

const driver = await createDriver();
const ran = await runMigrations(driver.migrator);
console.log(ran.length ? `Applied: ${ran.join(", ")}` : "Database is up to date.");
console.log(`(${driver.kind === "postgres" ? "DATABASE_URL" : "local embedded database"})`);
await driver.close();

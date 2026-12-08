import path from "node:path";

/** Prebuilt demo database (see scripts/demo-snapshot.ts). Not committed; created during the build in demo mode. */
export function demoSnapshotPath() {
  return path.join(process.cwd(), "db", "demo-snapshot.tar.gz");
}

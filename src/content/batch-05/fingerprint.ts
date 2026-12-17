import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { AGREEMENT, BUREAU_MEMO, CLASSIFICATION, CLOSURE_MEMO, GATHERING, PLAN, REGISTER, SIGNED_AS } from "./documents";

/**
 * A fingerprint of everything that decides how the Batch 05 files look: the wording, the typesetting, the 1924
 * base map, the pen and the writers, and the letter skeletons. build.ts records it in db/evidence/batch-05/manifest.json;
 * `npm run evidence:check` compares, so an edit that was not followed by a rebuild is caught.
 */
export function batch05Fingerprint(root = process.cwd()) {
  const text = JSON.stringify({ CLASSIFICATION, GATHERING, BUREAU_MEMO, CLOSURE_MEMO, AGREEMENT, SIGNED_AS, PLAN, REGISTER });
  const h = createHash("sha256").update(text);
  for (const file of ["templates.ts", "hand.ts", "writers.ts"]) h.update(readFileSync(path.join(root, "scripts/batch-05", file), "utf8"));
  h.update(readFileSync(path.join(root, "scripts/batch-05/assets/boston-elevated-1924.jpg")));
  const hands = path.join(root, "scripts/batch-05/assets/hands");
  for (const file of readdirSync(hands).filter((f) => f.endsWith(".svg")).sort()) h.update(file).update(readFileSync(path.join(hands, file)));
  return h.digest("hex").slice(0, 16);
}

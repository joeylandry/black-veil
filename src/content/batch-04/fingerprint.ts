import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { ARTICLE_DISAPPEARANCE, ARTICLE_MASSACRE, BANKER_FIRM, CLASSIFICATION, HOUSE, HOUSE_BOOK, INVITATION, ORIGINAL_MEMBERS } from "./documents";

/**
 * A fingerprint of everything that decides how the Batch 04 (1924) files look: the wording and the typesetting.
 * build.ts records it in db/evidence/batch-04/manifest.json; `npm run evidence:check` compares, so an edit
 * that was not followed by a rebuild is caught.
 */
export function batch04Fingerprint(root = process.cwd()) {
  const text = JSON.stringify({ CLASSIFICATION, HOUSE, BANKER_FIRM, ORIGINAL_MEMBERS, HOUSE_BOOK, INVITATION, ARTICLE_MASSACRE, ARTICLE_DISAPPEARANCE });
  const templates = readFileSync(path.join(root, "scripts/batch-04/templates.ts"), "utf8");
  return createHash("sha256").update(text).update(templates).digest("hex").slice(0, 16);
}

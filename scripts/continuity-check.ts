/**
 * Batch 01 continuity check: `npm run evidence:check`.
 *
 * Cross-checks the nine Batch 01 artifacts against each other and against the canonical room list, and
 * scans every participant-facing string for Game-Master-only story facts. Exits non-zero on any failure.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { DEFAULT_CANON, applyCanonDeep } from "../src/content/canon";
import { BATCH_01, EMPLOYEES, ENGAGEMENTS, EVENT, REGISTRY_GUESTS, REGISTRY_MEMBERS, SERVICE_RESPONSIBILITIES, TEMPORARY_STAFF } from "../src/content/batch-01/documents";
import { ROOMS, floorPlan } from "../src/content/batch-01/floor-plan";

const failures: string[] = [];
const passes: string[] = [];
const check = (ok: boolean, label: string, detail = "") => (ok ? passes : failures).push(ok ? label : `${label}${detail ? ` — ${detail}` : ""}`);
const dupes = (xs: string[]) => xs.filter((x, i) => xs.indexOf(x) !== i);

/* ── Inventory ── */
const codes = BATCH_01.map((d) => d.code);
check(codes.join() === ["001", "002", "003", "004", "005", "006", "007", "008", "009"].map((n) => `BV-${n}`).join(), "Batch 01 is exactly BV-001 … BV-009, in order", codes.join(", "));
const titles: Record<string, string> = {
  "BV-001": "Police Incident Report",
  "BV-002": "Preliminary Medical Examiner's Report",
  "BV-003": "Masquerade Programme",
  "BV-004": "Guest and Membership Registry",
  "BV-005": "Black Veil Floor Plan",
  "BV-006": "Register of Employees",
  "BV-007": "Register of Special Engagements",
  "BV-008": "Butler's Office: Masquerade Staff and Service Orders",
  "BV-009": "Masquerade Photograph",
};
for (const d of BATCH_01) check(d.title === titles[d.code], `${d.code} title`, `“${d.title}” ≠ “${titles[d.code]}”`);

/* ── Classification rules ── */
const expectedClass: Record<string, string | null> = {
  "BV-003": "BLACK VEIL INTERNAL",
  "BV-004": "BLACK VEIL CONFIDENTIAL",
  "BV-006": "BLACK VEIL CONFIDENTIAL",
  "BV-007": "BLACK VEIL CONFIDENTIAL",
};
for (const d of BATCH_01) check(d.classification === (expectedClass[d.code] ?? null), `${d.code} classification`, `${d.classification}`);

/* ── People ── */
const registry = [...REGISTRY_MEMBERS, ...REGISTRY_GUESTS];
check(registry.length === 100, "Registry has 100 entries", String(registry.length));
check(dupes(registry.map((r) => r.name)).length === 0, "Registry names are unique", dupes(registry.map((r) => r.name)).join(", "));
for (const required of ["{{victim}}", "{{wife}}", "Charles Whitlock", "Edmund Vale"]) check(registry.some((r) => r.name === required), `Registry lists ${required}`);
check(!registry.some((r) => /Ashford/.test(r.name)), "Richard Ashford (a contracted vendor) is not a member or guest");
const staffNames = ["Arthur Pembroke", "Margaret Bell", "Walter Briggs", "Frederick Cole", "George Mercer", "Samuel Price", "Alice Turner"];
check(EMPLOYEES.length === 7 && staffNames.every((n) => EMPLOYEES.some((e) => e.name === n)), "Register of Employees lists the seven household staff", EMPLOYEES.map((e) => e.name).join(", "));
check(ENGAGEMENTS.length === 9, "Nine special engagements", String(ENGAGEMENTS.length));
check(ENGAGEMENTS.some((e) => e.contractor === "Richard Ashford" && /Jewel/.test(e.occupation)), "Richard Ashford is engaged as the jeweler");
check(ENGAGEMENTS.some((e) => e.contractor === "Vincent Moreau"), "Vincent Moreau is engaged (mask maker)");
check(TEMPORARY_STAFF.length === 25, "Twenty-five temporary staff", String(TEMPORARY_STAFF.length));
const everyone = [...registry.map((r) => r.name), ...EMPLOYEES.map((e) => e.name), ...ENGAGEMENTS.map((e) => e.contractor), ...TEMPORARY_STAFF.map((t) => t.name)];
check(dupes(everyone).length === 0, "No person appears twice across registry, employees, engagements and temporary staff", dupes(everyone).join(", "));
const staffSet = new Set<string>([...EMPLOYEES.map((e) => e.name), ...TEMPORARY_STAFF.map((t) => t.name)]);
for (const r of SERVICE_RESPONSIBILITIES) {
  for (const name of r.name.split(" and ")) check(staffSet.has(name), `Service order names a listed staff member: ${name}`);
}

/* ── Rooms ── */
const principal = floorPlan.floors.find((f) => f.id === "principal")!;
const upper = floorPlan.floors.find((f) => f.id === "upper")!;
const planLabels = new Set([...principal.rooms, ...upper.rooms].map((r) => r.label));
const planAnnotations = new Set(principal.annotations.map((a) => a.text));
for (const room of Object.values(ROOMS)) check(planLabels.has(room) || planAnnotations.has(room), `Room “${room}” appears on the floor plan`);
const allText = JSON.stringify(BATCH_01.filter((d) => d.code !== "BV-005").map((d) => d.content));
const roomish = /\b(?:the |The )?((?:[A-Z][a-z'’]+ )*(?:Room|Hall|Ballroom|Bar|Station|Pantry|Kitchen|Library|Office|Conservatory|Staircase|Entrance|Suite|Corridor))\b/g;
const known = new Set([...planLabels, ...planAnnotations, "Butler's Office", "Medical Examiner", "Boston Police"]);
const mentioned = new Set([...allText.matchAll(roomish)].map((m) => m[1]));
const unknownRooms = [...mentioned].filter((r) => ![...known].some((k) => k.endsWith(r) || r.endsWith(k)));
check(unknownRooms.length === 0, "Every room named in the documents exists on the floor plan", unknownRooms.join(", "));
const staffStations = TEMPORARY_STAFF.map((t) => t.station);
for (const station of staffStations) {
  const named = Object.values(ROOMS).filter((r) => station.includes(r));
  if (/Room|Hall|Ballroom|Bar|Station|Conservatory|Entrance/.test(station)) check(named.length > 0, `Staff station uses a canonical room: ${station}`);
}

/* ── Times & dates ── */
check(allText.includes(EVENT.reportTime), `Police report time ${EVENT.reportTime} is used`);
check(allText.includes(EVENT.toastTime) || /midnight/i.test(allText), "Midnight toast is referenced");
const times = [...allText.matchAll(/\b(\d{1,2}:\d{2})\s*(A\.M\.|P\.M\.|Midnight)/g)].map((m) => `${m[1]} ${m[2]}`);
const amTimes = times.filter((t) => t.endsWith("A.M."));
check(amTimes.every((t) => t === EVENT.reportTime), "No after-midnight time contradicts the 12:18 A.M. report", amTimes.join(", "));
check(!/November 1, 1926[^"]*toast|toast[^"]*November 1, 1926 at (?!12)/.test(allText), "Toast is placed at midnight, October 31 → November 1");
check(new Date("1926-10-31T12:00:00Z").getUTCDay() === 0 && /Sunday/.test(EVENT.eventDateLong), "October 31, 1926 is a Sunday");
for (const d of BATCH_01) if (d.preparedDate) check(d.preparedDate >= "1926-10-01" && d.preparedDate <= "1926-11-30", `${d.code} prepared date is in the event period`, d.preparedDate);

/* ── Canon & GM-only facts ── */
const rendered = JSON.stringify(applyCanonDeep(BATCH_01, DEFAULT_CANON));
const leftover = rendered.match(/\{\{[^}]+\}\}/g);
check(!leftover, "Every story-name token is resolvable", (leftover ?? []).join(", "));
const forbidden: [RegExp, string][] = [
  [/\bBanker\b/i, "the Banker"],
  [/\bCassie\b|\bCastello\b/i, "Cassie / Castello"],
  [/\bKit\b/, "Kit (1924 figure)"],
  [/\bAinsworth\b/i, "unapproved surname Ainsworth"],
  [/\bArcher\b/i, "rejected surname Archer"],
  [/Keeper of Records/i, "1924 Keeper of Records"],
  [/\b1924\b/, "1924 backstory"],
  [/massacre|betray/i, "1924 betrayal"],
  [/accomplice|mastermind|conspira|red herring/i, "solution language"],
  [/\bWeek\s*\d/i, "“Week” label"],
];
for (const [re, label] of forbidden) {
  const doc = BATCH_01.find((d) => re.test(JSON.stringify(applyCanonDeep(d, DEFAULT_CANON))));
  check(!doc, `No GM-only content: ${label}`, doc ? `found in ${doc.code}` : "");
}
const sentences = rendered.split(/(?<=[.!?])\s+|","/);
check(!sentences.some((s) => /necklace/i.test(s) && /poison|toxic|agent/i.test(s)), "Necklace is never connected to the poisoning");
check(!/champagne[^.]*(was|confirmed)[^.]*poison/i.test(rendered), "Champagne is not stated to be poisoned");

/* ── Participant-facing source never shows “Week NN” ── */
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|css)$/.test(f) ? [p] : [];
  });
}
const participantFiles = [...walk("src/app/(app)"), ...walk("src/app/access"), ...walk("src/components")];
const weekHits = participantFiles.filter((f) => /\bWeek\s*\d/.test(readFileSync(f, "utf8")));
check(weekHits.length === 0, "No “Week NN” label in participant-facing source", weekHits.join(", "));
const gmDocImports = walk("src").filter((f) => /docs\/gm/.test(readFileSync(f, "utf8")));
check(gmDocImports.length === 0, "GM-only docs are never imported by application code", gmDocImports.join(", "));

console.log(`\nBatch 01 continuity check: ${passes.length} passed, ${failures.length} failed.\n`);
for (const f of failures) console.log(`  ✗ ${f}`);
if (process.argv.includes("--verbose")) for (const p of passes) console.log(`  ✓ ${p}`);
process.exit(failures.length ? 1 : 0);

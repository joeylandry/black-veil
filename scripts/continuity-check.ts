/**
 * Evidence continuity check: `npm run evidence:check`.
 *
 * Batch 01: cross-checks the nine artifacts against each other and against the canonical room list, and
 * scans every participant-facing string for Game-Master-only story facts.
 * Batch 02: checks the twenty original members, the established names, the 1924 dates and places, that no
 * later revelation leaks, and that the built files match the current wording. Exits non-zero on any failure.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { DEFAULT_CANON, applyCanonDeep } from "../src/content/canon";
import { BATCH_01, EMPLOYEES, ENGAGEMENTS, EVENT, REGISTRY_GUESTS, REGISTRY_MEMBERS, SERVICE_RESPONSIBILITIES, TEMPORARY_STAFF } from "../src/content/batch-01/documents";
import { ROOMS, floorPlan } from "../src/content/batch-01/floor-plan";
import {
  ARTICLE_DISAPPEARANCE,
  ARTICLE_MASSACRE,
  BANKER_FIRM,
  BATCH_02,
  HOUSE,
  HOUSE_BOOK,
  INVITATION,
  ORIGINAL_MEMBERS,
} from "../src/content/batch-02/documents";
import { batchTwoFingerprint } from "../src/content/batch-02/fingerprint";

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

/* ══════════════════════════════ Batch 02 — the 1924 collection ══════════════════════════════ */
const b2codes = BATCH_02.map((d) => d.code);
check(b2codes.join() === "BV-010,BV-011,BV-012,BV-013", "Batch 02 is exactly BV-010 … BV-013, in order", b2codes.join(", "));
const b2titles: Record<string, string> = {
  "BV-010": "The Black Veil: Membership Register & House Rules",
  "BV-011": "The Original Masquerade Invitation",
  "BV-012": "The Black Veil Masquerade Massacre",
  "BV-013": "The Disappearance of Cassie Castello",
};
for (const d of BATCH_02) check(d.title === b2titles[d.code], `${d.code} title`, d.title);
// Only what the house itself produced is classified: the house book (it holds the register, as BV-004 does)
// CONFIDENTIAL, the invitation (printed matter sent to members, as the BV-003 programme is) INTERNAL, the
// newspapers nothing. The invitation prints its classification on the card itself.
const b2class: Record<string, string | null> = { "BV-010": "BLACK VEIL CONFIDENTIAL", "BV-011": "BLACK VEIL INTERNAL", "BV-012": null, "BV-013": null };
for (const d of BATCH_02) check(d.classification === b2class[d.code], `${d.code} classification`, `${d.classification}`);
check(INVITATION.classification === b2class["BV-011"], "The invitation card prints its own classification");
for (const d of BATCH_02) check(!!d.preparedDate && d.preparedDate >= "1924-01-01" && d.preparedDate <= "1924-12-31", `${d.code} is dated 1924`, `${d.preparedDate}`);
check(BATCH_02.find((d) => d.code === "BV-012")?.preparedDate === "1924-11-01" && /November 1, 1924/.test(ARTICLE_MASSACRE.dayDate), "BV-012 is dated November 1, 1924");
check(BATCH_02.find((d) => d.code === "BV-013")?.preparedDate === "1924-11-02" && /November 2, 1924/.test(ARTICLE_DISAPPEARANCE.dayDate), "BV-013 is dated November 2, 1924");
const weekday = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
check(INVITATION.date.startsWith(weekday("1924-10-31")), "Invitation weekday matches October 31, 1924", `${INVITATION.date} (${weekday("1924-10-31")})`);
check(ARTICLE_MASSACRE.dayDate.startsWith(weekday("1924-11-01")), "BV-012 weekday is right", ARTICLE_MASSACRE.dayDate);
check(ARTICLE_DISAPPEARANCE.dayDate.startsWith(weekday("1924-11-02")), "BV-013 weekday is right", ARTICLE_DISAPPEARANCE.dayDate);
check(/Friday/.test(ARTICLE_DISAPPEARANCE.body.join(" ")) && !/Thursday/.test(JSON.stringify(BATCH_02_TEXT())), "The masquerade night is Friday throughout");

/* the register */
const members = ORIGINAL_MEMBERS;
check(members.length === 20, "The original register has exactly 20 members, the Proprietress included", String(members.length));
check(members.every((m, i) => m.no === i + 1), "Register numbers run 1 … 20");
check(dupes(members.map((m) => m.name)).length === 0, "Register names are unique", dupes(members.map((m) => m.name)).join(", "));
check(members[0].name === "Cassie Castello" && /^Proprietress\b/.test(members[0].association), "No. 1 is Cassie Castello, Proprietress");
check(members.filter((m) => /Proprietress/.test(m.association)).length === 1, "Only Cassie carries a title of the house");
const member = (name: string) => members.find((m) => m.name === name);
check(!!member("Kit Kessler") && !/Keeper|Records|Black Veil/i.test(member("Kit Kessler")!.association), "Kit Kessler is an ordinary entry (no title of the house)");
check(!!member("Charles Whitlock") && !/Right|Black Veil/i.test(member("Charles Whitlock")!.association), "Charles Whitlock is an ordinary member (no title of the house)");
check(!!member("Edmund Vale") && /Law/.test(member("Edmund Vale")!.association), "Edmund Vale, attorney, is listed with his legal practice");
const banker = member(BANKER_FIRM.banker.name), brother = member(BANKER_FIRM.brother.name);
check(!!banker && !!brother && banker.association.endsWith(BANKER_FIRM.firm) && brother.association.endsWith(BANKER_FIRM.firm), "The Banker and his brother are listed under the same firm");
check((BANKER_FIRM.banker.title as string) !== BANKER_FIRM.brother.title, "The Banker and his brother have distinct titles");
check(banker?.name.split(" ").at(-1) === brother?.name.split(" ").at(-1), "The Banker and his brother share a surname");
const longest = Math.max(...members.map((m) => m.association.length));
check((banker?.association.length ?? 99) < longest && (brother?.association.length ?? 99) < longest, "The Harrow entries are no longer than other entries (nothing sets them apart)");
check(!members.some((m) => /Ashford|Johnson|Eleanor|\{\{/.test(m.name)), "No 1926 name (Ashford, Johnson, Eleanor) in the 1924 register");
const later = new Set([...registry.map((r) => r.name), ...EMPLOYEES.map((e) => e.name), ...ENGAGEMENTS.map((e) => e.contractor), ...TEMPORARY_STAFF.map((t) => t.name)]);
const shared = members.map((m) => m.name).filter((n) => later.has(n));
check(shared.sort().join() === "Charles Whitlock,Edmund Vale", "Only Charles Whitlock and Edmund Vale also appear in the Batch 01 records", shared.join(", "));
const surname = (n: string) => n.split(" ").at(-1)!;
const laterSurnames = new Set([...later].map(surname));
const sharedSurnames = members.filter((m) => !["Charles Whitlock", "Edmund Vale"].includes(m.name) && laterSurnames.has(surname(m.name)));
check(sharedSurnames.length === 0, "No new member shares a surname with a Batch 01 person", sharedSurnames.map((m) => m.name).join(", "));
check(/shall not exceed twenty/.test(HOUSE_BOOK.articles[0].rules[0]), "The rules limit membership to twenty");
const ruleTopics = HOUSE_BOOK.articles.map((a) => a.heading).join(" | ");
for (const t of ["Membership", "Guests", "Conduct", "Confidence", "Business", "Household", "Engagements", "Suspension", "Records"]) check(ruleTopics.includes(t), `The rules cover: ${t}`);
const b2rooms = HOUSE_BOOK.articles.flatMap((a) => a.rules).join(" ").match(/the (Library|Kitchen|Butler's Pantry|Service Hall)/g) ?? [];
check(b2rooms.every((r) => planLabels.has(r.replace(/^the /, "")) || [...planLabels].some((k) => k.includes(r.replace(/^the /, "")))), "Rooms named in the rules exist on the BV-005 floor plan", b2rooms.join(", "));

/* setting */
const b2text = JSON.stringify(BATCH_02_TEXT());
check(b2text.includes(HOUSE.street) && /Boston/.test(b2text), "Batch 02 is set at 118 Northern Avenue, Boston");
check(!/Manchester|New Hampshire|Merrimack/i.test(b2text), "No Manchester, N.H. setting carried over");
check(!/Seaport/i.test(b2text), "No anachronistic “Seaport District” (not a 1924 name)");
check(!/\b19(2[5-9]|[3-9]\d)\b|\b20\d\d\b/.test(b2text), "No date later than 1924");

/* what must not be revealed */
const b2forbidden: [RegExp, string][] = [
  [/betray|ambush|double-cross/i, "Kit's betrayal"],
  [/surviv|still alive|is alive and|in hiding|Montreal/i, "Cassie's or the Banker's survival"],
  [/staged|feign|new name|false identit|assumed (name|identity)|vanish(ed)? by design/i, "the staged disappearance"],
  [/assassin|hitman|hired gun|the List\b|conspira/i, "the later assassinations or conspiracy"],
  [/jewel|Ashford/i, "the Banker's later identity"],
  [/Right-Hand|Keeper/i, "a title for Whitlock or Kit"],
  [/financing|financier|backer|new money/i, "the source of later financing"],
  [/1926|reopen|new management/i, "the 1926 reopening"],
  [/necklace|poison|Margaret Bell|\bMaid\b/i, "the 1926 murder"],
];
for (const [re, label] of b2forbidden) {
  const hit = b2text.match(re);
  check(!hit, `Batch 02 does not reveal ${label}`, hit ? `“${hit[0]}”` : "");
}
const kitEntry = members.find((m) => m.name === "Kit Kessler");
const withoutKitEntry = kitEntry ? b2text.replace(JSON.stringify(kitEntry), "") : b2text;
check(!!kitEntry && !/\bKit\b|Kessler/.test(withoutKitEntry), "Kit appears only in his own register entry");
const papers = JSON.stringify([ARTICLE_MASSACRE, ARTICLE_DISAPPEARANCE]);
const namedInPapers = members.slice(1).filter((m) => papers.includes(surname(m.name)));
check(namedInPapers.length === 0, "The newspapers name no member but Cassie", namedInPapers.map((m) => m.name).join(", "));
check(!/\b\d+ (dead|killed|bodies)|(dead|killed) number(ed)? \d/i.test(papers), "The newspapers give no casualty count");
for (const p of ["police", "Castello", "closed"]) check(new RegExp(p, "i").test(JSON.stringify(ARTICLE_MASSACRE)), `BV-012 reports: ${p}`);
check(/MISSING/i.test(ARTICLE_DISAPPEARANCE.headline), "BV-013 headline asks murdered or missing");

/* the built files */
for (const d of BATCH_02) {
  const slug = d.code.toLowerCase();
  for (const ext of ["jpg", "pdf"]) {
    const f = `db/evidence/batch-02/${slug}.${ext}`;
    let size = 0;
    try { size = statSync(f).size; } catch { /* missing */ }
    check(size > 50_000, `${d.code} ${ext.toUpperCase()} is built`, f);
  }
}
let manifest: { fingerprint?: string } = {};
try { manifest = JSON.parse(readFileSync("db/evidence/batch-02/manifest.json", "utf8")); } catch { /* missing */ }
check(manifest.fingerprint === batchTwoFingerprint(), "Batch 02 files are built from the current wording (else: npm run evidence:build:02)");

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

console.log(`\nEvidence continuity check (Batch 01 and 02): ${passes.length} passed, ${failures.length} failed.\n`);
for (const f of failures) console.log(`  ✗ ${f}`);
if (process.argv.includes("--verbose")) for (const p of passes) console.log(`  ✓ ${p}`);
process.exit(failures.length ? 1 : 0);

function BATCH_02_TEXT() {
  return { HOUSE, HOUSE_BOOK, INVITATION, ARTICLE_MASSACRE, ARTICLE_DISAPPEARANCE, titles: BATCH_02.map((d) => d.title) };
}

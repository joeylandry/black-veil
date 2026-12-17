/**
 * Evidence continuity check: `npm run evidence:check`.
 *
 * Batch 01: cross-checks the nine artifacts against each other and against the canonical room list, and
 * scans every participant-facing string for Game-Master-only story facts.
 * Batch 04 (the 1924 collection): checks the twenty original members, the established names, the 1924 dates and places, that no
 * later revelation leaks, and that the built files match the current wording.
 * Batch 02: the supplemental investigation — exhibits, amounts, exact kitchen times, the glass-and-champagne
 * sequence across every document, and that nothing clears or accuses anyone.
 * Batch 03: private affairs — the hotel's books (dates, times, one room, no overnight stay), the statements
 * against Batch 01–02 (staff, rooms, times, Harris's first statement), the letters against the commissions
 * and the private meeting at The Black Veil, story-name tokens, and that nothing solves the case.
 * Batch 05: closing the house — dates and weekdays, classifications, the approved texts word for word, the Bureau
 * (never “FBI”), twenty signers in twenty hands, the register's names, and that nothing later is revealed.
 * Exits non-zero on any failure.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { DEFAULT_CANON, applyCanonDeep } from "../src/content/canon";
import { BATCH_01, EMPLOYEES, ENGAGEMENTS, EVENT, REGISTRY_GUESTS, REGISTRY_MEMBERS, SERVICE_RESPONSIBILITIES, TEMPORARY_STAFF } from "../src/content/batch-01/documents";
import { ROOMS, floorPlan } from "../src/content/batch-01/floor-plan";
import {
  ARTICLE_DISAPPEARANCE,
  ARTICLE_MASSACRE,
  BANKER_FIRM,
  BATCH_04,
  HOUSE,
  HOUSE_BOOK,
  INVITATION,
  ORIGINAL_MEMBERS,
} from "../src/content/batch-04/documents";
import { batch04Fingerprint } from "../src/content/batch-04/fingerprint";
import { BATCH_02, CASH_BOOK_LINES, COMMISSIONS, KITCHEN_BOOK_ENTRIES, KITCHEN_TIMES, PROPERTY } from "../src/content/batch-02/documents";
import { PROGRAMME_SCHEDULE, PROPRIETOR_GLASS_ORDER } from "../src/content/batch-01/documents";
import { BATCH_03, HOTEL, PRIVATE_MEETING, VENDOME_VISITS } from "../src/content/batch-03/documents";
import { AGREEMENT, BATCH_05, BUREAU_MEMO, CLOSURE_MEMO, GATHERING, PLAN, REGISTER, SIGNED_AS } from "../src/content/batch-05/documents";
import { batch05Fingerprint } from "../src/content/batch-05/fingerprint";
import { WRITERS } from "./batch-05/writers";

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

/* ══════════════════════════ Batch 04 — the 1924 collection ═══════════════════════════════════════════ */
const r24codes = BATCH_04.map((d) => d.code);
check(r24codes.join() === "BV-010,BV-011,BV-012,BV-013", "Batch 04 is exactly BV-010 … BV-013, in order", r24codes.join(", "));
const r24titles: Record<string, string> = {
  "BV-010": "The Black Veil: Membership Register & House Rules",
  "BV-011": "The Original Masquerade Invitation",
  "BV-012": "The Black Veil Masquerade Massacre",
  "BV-013": "The Disappearance of Cassie Castello",
};
for (const d of BATCH_04) check(d.title === r24titles[d.code], `${d.code} title`, d.title);
// Only what the house itself produced is classified: the house book (it holds the register, as BV-004 does)
// CONFIDENTIAL, the invitation (printed matter sent to members, as the BV-003 programme is) INTERNAL, the
// newspapers nothing. The invitation prints its classification on the card itself.
const r24class: Record<string, string | null> = { "BV-010": "BLACK VEIL CONFIDENTIAL", "BV-011": "BLACK VEIL INTERNAL", "BV-012": null, "BV-013": null };
for (const d of BATCH_04) check(d.classification === r24class[d.code], `${d.code} classification`, `${d.classification}`);
check(INVITATION.classification === r24class["BV-011"], "The invitation card prints its own classification");
for (const d of BATCH_04) check(!!d.preparedDate && d.preparedDate >= "1924-01-01" && d.preparedDate <= "1924-12-31", `${d.code} is dated 1924`, `${d.preparedDate}`);
check(BATCH_04.find((d) => d.code === "BV-012")?.preparedDate === "1924-11-01" && /November 1, 1924/.test(ARTICLE_MASSACRE.dayDate), "BV-012 is dated November 1, 1924");
check(BATCH_04.find((d) => d.code === "BV-013")?.preparedDate === "1924-11-02" && /November 2, 1924/.test(ARTICLE_DISAPPEARANCE.dayDate), "BV-013 is dated November 2, 1924");
const weekday = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
check(INVITATION.date.startsWith(weekday("1924-10-31")), "Invitation weekday matches October 31, 1924", `${INVITATION.date} (${weekday("1924-10-31")})`);
check(ARTICLE_MASSACRE.dayDate.startsWith(weekday("1924-11-01")), "BV-012 weekday is right", ARTICLE_MASSACRE.dayDate);
check(ARTICLE_DISAPPEARANCE.dayDate.startsWith(weekday("1924-11-02")), "BV-013 weekday is right", ARTICLE_DISAPPEARANCE.dayDate);
check(/Friday/.test(ARTICLE_DISAPPEARANCE.body.join(" ")) && !/Thursday/.test(JSON.stringify(BATCH_04_TEXT())), "The masquerade night is Friday throughout");

/* the register */
const members = ORIGINAL_MEMBERS;
check(members.length === 20, "The original register has exactly 20 members, the Proprietress included", String(members.length));
check(members.every((m, i) => m.no === i + 1), "Register numbers run 1 … 20");
check(dupes(members.map((m) => m.name)).length === 0, "Register names are unique", dupes(members.map((m) => m.name)).join(", "));
check(members[0].name === "Cassie Castello" && /^Proprietress\b/.test(members[0].association), "No. 1 is Cassie Castello, Proprietress");
check(members[1].name === "Johnson" && /^Keeper of Records, The Black Veil$/.test(members[1].association), "No. 2 is Johnson, Keeper of Records (directly under the Proprietress)");
check(members[1].admitted === members[0].admitted, "Johnson is admitted with the Proprietress, at the founding");
check(members.filter((m) => /Black Veil/.test(m.association)).map((m) => m.name).join() === "Cassie Castello,Johnson", "Only Cassie and Johnson carry a title of the house");
check(!/order of their admission/i.test(JSON.stringify(HOUSE_BOOK.register)), "The register has no “in the order of their admission” line");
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
check(!members.some((m) => /Ashford|Eleanor|\{\{/.test(m.name)), "No 1926 name (Ashford, Eleanor) or story-name token in the 1924 register");
check(!members.some((m) => m.name !== "Johnson" && /Johnson/.test(m.name)), "Johnson appears in the register only as the Keeper of Records");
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
const r24rooms = HOUSE_BOOK.articles.flatMap((a) => a.rules).join(" ").match(/the (Library|Kitchen|Butler's Pantry|Service Hall)/g) ?? [];
check(r24rooms.every((r) => planLabels.has(r.replace(/^the /, "")) || [...planLabels].some((k) => k.includes(r.replace(/^the /, "")))), "Rooms named in the rules exist on the BV-005 floor plan", r24rooms.join(", "));

/* setting */
const r24text = JSON.stringify(BATCH_04_TEXT());
check(r24text.includes(HOUSE.street) && /Boston/.test(r24text), "Batch 04 is set at 118 Northern Avenue, Boston");
check(!/Manchester|New Hampshire|Merrimack/i.test(r24text), "No Manchester, N.H. setting carried over");
check(!/Seaport/i.test(r24text), "No anachronistic “Seaport District” (not a 1924 name)");
check(!/\b19(2[5-9]|[3-9]\d)\b|\b20\d\d\b/.test(r24text), "No date later than 1924");

/* what must not be revealed */
const r24forbidden: [RegExp, string][] = [
  [/betray|ambush|double-cross/i, "Kit's betrayal"],
  [/surviv|still alive|is alive and|in hiding|Montreal/i, "Cassie's or the Banker's survival"],
  [/staged|feign|new name|false identit|assumed (name|identity)|vanish(ed)? by design/i, "the staged disappearance"],
  [/assassin|hitman|hired gun|the List\b|conspira/i, "the later assassinations or conspiracy"],
  [/jewel|Ashford/i, "the Banker's later identity"],
  [/Right-Hand/i, "a title for Whitlock"],
  [/financing|financier|backer|new money/i, "the source of later financing"],
  [/1926|reopen|new management/i, "the 1926 reopening"],
  [/necklace|poison|Margaret Bell|\bMaid\b/i, "the 1926 murder"],
];
for (const [re, label] of r24forbidden) {
  const hit = r24text.match(re);
  check(!hit, `Batch 04 does not reveal ${label}`, hit ? `“${hit[0]}”` : "");
}
const keeperEntry = members.find((m) => m.name === "Johnson");
check(!!keeperEntry && !/Keeper/i.test(r24text.replace(JSON.stringify(keeperEntry), "")), "“Keeper” appears only in Johnson's register entry");
const kitEntry = members.find((m) => m.name === "Kit Kessler");
const withoutKitEntry = kitEntry ? r24text.replace(JSON.stringify(kitEntry), "") : r24text;
check(!!kitEntry && !/\bKit\b|Kessler/.test(withoutKitEntry), "Kit appears only in his own register entry");
const papers = JSON.stringify([ARTICLE_MASSACRE, ARTICLE_DISAPPEARANCE]);
const namedInPapers = members.slice(1).filter((m) => papers.includes(surname(m.name)));
check(namedInPapers.length === 0, "The newspapers name no member but Cassie", namedInPapers.map((m) => m.name).join(", "));
check(!/\b\d+ (dead|killed|bodies)|(dead|killed) number(ed)? \d/i.test(papers), "The newspapers give no casualty count");
for (const p of ["police", "Castello", "closed"]) check(new RegExp(p, "i").test(JSON.stringify(ARTICLE_MASSACRE)), `BV-012 reports: ${p}`);
check(/MISSING/i.test(ARTICLE_DISAPPEARANCE.headline), "BV-013 headline asks murdered or missing");

/* the built files */
for (const d of BATCH_04) {
  const slug = d.code.toLowerCase();
  for (const ext of ["jpg", "pdf"]) {
    const f = `db/evidence/batch-04/${slug}.${ext}`;
    let size = 0;
    try { size = statSync(f).size; } catch { /* missing */ }
    check(size > 50_000, `${d.code} ${ext.toUpperCase()} is built`, f);
  }
}
let manifest: { fingerprint?: string } = {};
try { manifest = JSON.parse(readFileSync("db/evidence/batch-04/manifest.json", "utf8")); } catch { /* missing */ }
check(manifest.fingerprint === batch04Fingerprint(), "Batch 04 files are built from the current wording (else: npm run evidence:build:1924)");


/* ══════════════════════════════ Batch 02 — the supplemental investigation ══════════════════════════════ */
const b2 = (code: string) => BATCH_02.find((d) => d.code === code)!;
const b2text = (code: string) => JSON.stringify(applyCanonDeep(b2(code).content, DEFAULT_CANON));
const b2all = JSON.stringify(applyCanonDeep(BATCH_02, DEFAULT_CANON));
const b2codes = BATCH_02.map((d) => d.code);
check(b2codes.join() === "BV-014,BV-015,BV-016,BV-017,BV-018,BV-019,BV-020", "Batch 02 is exactly BV-014 … BV-020, in order", b2codes.join(", "));
const b2titles: Record<string, string> = {
  "BV-014": "Supplemental Police Investigation Report",
  "BV-015": "Statement of Arthur Pembroke, Butler",
  "BV-016": "Ashford & Company: Commissions and Event Account",
  "BV-017": "Statement of Frederick Cole and Kitchen Service Book",
  "BV-018": "Statement of William Harris Concerning an Altercation",
  "BV-019": "Supplemental Medical Examiner's Report",
  "BV-020": "Police Property and Evidence Inventory",
};
for (const d of BATCH_02) check(d.title === b2titles[d.code], `${d.code} title`, d.title);
for (const d of BATCH_02) check(d.classification === null, `${d.code} carries no Black Veil classification (police, medical and tradesmen's papers)`, `${d.classification}`);

/* dates */
const b2dates: Record<string, [string, RegExp]> = {
  "BV-014": ["1926-11-02", /November 2, 1926/],
  "BV-015": ["1926-11-02", /November 2, 1926/],
  "BV-017": ["1926-11-03", /November 3, 1926/],
  "BV-018": ["1926-11-03", /November 3, 1926/],
  "BV-019": ["1926-11-04", /Report","November 4, 1926/],
  "BV-020": ["1926-11-04", /Nov\. 4, 1926/],
};
for (const [code, [iso, re]] of Object.entries(b2dates)) {
  check(b2(code).preparedDate === iso, `${code} is dated ${iso}`, `${b2(code).preparedDate}`);
  check(re.test(b2text(code)), `${code} shows its own date`);
}
check(/1926-10-(2\d|3[01])/.test(b2("BV-016").preparedDate ?? ""), "BV-016 papers are dated before the masquerade", `${b2("BV-016").preparedDate}`);
check(!/\b1924\b|\b192[7-9]\b|\b19[3-9]\d\b/.test(b2all), "Batch 02 carries no year but 1926");
check(!/November 1, 1926[^"]*midnight toast|toast[^"]*November 1, 1926/.test(b2all), "The toast is never dated November 1");

/* amounts */
const moreauFee = ENGAGEMENTS.find((e) => e.contractor === "Vincent Moreau")!.fee as number;
check(moreauFee === 720 && COMMISSIONS.masks.total === 720, "Moreau's mask commission is $720 in BV-007 and BV-016", `BV-007 $${moreauFee}`);
check(Math.round(COMMISSIONS.masks.count * COMMISSIONS.masks.each * 100) === COMMISSIONS.masks.total * 100, "100 masks at the unit price make $720");
check(COMMISSIONS.masks.count === 100 && COMMISSIONS.masks.count === registry.length, "One hundred masks: one for every name in the BV-004 registry (all expected attendees)");
check(!/principal company|\b36 masks|thirty-six/i.test(b2all), "Masks are not described as for a “principal company” or 36");
check(COMMISSIONS.necklace.price === 1850 && /1850/.test(JSON.stringify(b2("BV-016").content)), "Eleanor's necklace is $1,850");
const feeOf = (n: string) => ENGAGEMENTS.find((e) => e.contractor === n)!.fee as number;
const cash = (re: RegExp) => CASH_BOOK_LINES.find((l) => re.test(l.particulars))?.amount;
check(cash(/Fontaine/) === 125 && feeOf("Albert Fontaine") === 125, "Orchestra (Fontaine) $125 in BV-007 and the cash book");
check(cash(/Whitcomb/) === 110 && feeOf("Charles Whitcomb") === 110, "Florist (Whitcomb) $110");
check(cash(/Foster/) === 65 && feeOf("Henry Foster") === 65, "Photographer (Foster) $65");
check(cash(/Carver/) === 35 && feeOf("Joseph Carver") === 35, "Piano (Carver) $35");
check(cash(/Moreau/) === 720 && cash(/necklace/) === 1850, "The cash book carries the masks ($720) and the necklace ($1,850)");
check(CASH_BOOK_LINES.length === 6, "The cash-book folio has only the six established expenditures", String(CASH_BOOK_LINES.length));
check(CASH_BOOK_LINES.find((l) => /necklace/.test(l.particulars))?.account === "Proprietor (private)", "The necklace is charged to the Proprietor's own account");
const papers16 = (b2("BV-016").content.parts as { kind: string; total?: number; date?: string; to?: string[] }[]);
check(papers16.filter((p) => p.kind === "bill").map((p) => p.total).join() === "1850,720", "BV-016 holds two separate commissions: the necklace and the masks");
check(papers16.every((p) => p.kind !== "bill" || /October (2\d|30), 1926/.test(p.date ?? "")), "Both commissions were billed before October 31");
check(/Mrs\. \{\{wife\}\}/.test(JSON.stringify(papers16[0])) && /Mr\. \{\{victim\}\}/.test(JSON.stringify(papers16[0])), "The necklace is for Eleanor, charged to Johnson");
check(/The Black Veil/.test(JSON.stringify(papers16[1].to)), "The masks are billed to The Black Veil");

/* kitchen book: exact, ordered times that fit the programme */
const toMin = (t: string) => {
  const m = t.match(/^(\d{1,2}):(\d{2}) ([AP])\.M\.$/);
  if (!m) return NaN;
  const h = Number(m[1]) % 12 + (m[3] === "P" ? 12 : 24);
  return h * 60 + Number(m[2]);
};
check(KITCHEN_BOOK_ENTRIES.every((e) => !Number.isNaN(toMin(e.time))), "Every kitchen-book entry has an exact time", KITCHEN_BOOK_ENTRIES.filter((e) => Number.isNaN(toMin(e.time))).map((e) => e.time).join(", "));
check(KITCHEN_BOOK_ENTRIES.every((e, i, a) => i === 0 || toMin(e.time) > toMin(a[i - 1].time)), "Kitchen-book times run in order");
check(!/before midnight|after midnight|late evening|around the toast|about \d/i.test(JSON.stringify(KITCHEN_BOOK_ENTRIES)), "No vague times in the kitchen book");
const k = (re: RegExp) => KITCHEN_BOOK_ENTRIES.find((e) => re.test(e.entry));
const prog = (re: RegExp) => toMin(PROGRAMME_SCHEDULE.find((s) => re.test(s.item))!.time.replace("12:00 Midnight", "12:00 A.M."));
check(toMin(k(/Dinner ready/)!.time) < prog(/^Dinner$/) && toMin(k(/Dinner served/)!.time) >= prog(/^Dinner$/), "Dinner is ready before, and served at, the programme's 8:00");
check(toMin(k(/Began refreshments/)!.time) < prog(/Evening Reception/) && toMin(k(/Refreshments up/)!.time) <= prog(/Evening Reception/), "Evening refreshments are prepared before the 11:30 Evening Reception");
check(KITCHEN_BOOK_ENTRIES.filter((e) => /glasses/.test(e.entry)).length >= 3, "Glassware requests are recorded");
check(k(/Pembroke in Kitchen for Johnson's glass/)?.time === KITCHEN_TIMES.pembrokeAsks, "Kitchen book: Pembroke asks for “Johnson's glass” by name");
const supplied = k(/Johnson's glass given to Mr\. Pembroke/);
check(supplied?.time === KITCHEN_TIMES.glassSupplied && /empty/.test(supplied.entry), "Kitchen book: Johnson's glass is supplied to Pembroke, empty (the kitchen poured nothing)");
check(toMin(KITCHEN_TIMES.pembrokeAsks) < toMin(KITCHEN_TIMES.glassSupplied) && toMin(KITCHEN_TIMES.glassSupplied) < prog(/Toast/), "The glass is asked for, then supplied, before the midnight toast");
check(toMin(KITCHEN_TIMES.wordOfIllness) > prog(/Toast/), "The kitchen hears of the emergency after the toast");
check(toMin(k(/F\. Cole/)!.time) > toMin(KITCHEN_TIMES.glassSupplied), "Cole gets his tray after Pembroke has the glass (he waits at the door, as he says)");
check(/quarter before twelve|quarter to twelve/.test(b2text("BV-015")) && Math.abs(toMin(KITCHEN_TIMES.pembrokeAsks) - toMin("11:45 P.M.")) <= 3, "Statements' “a quarter before twelve” matches the kitchen book");
check(!/kitchen[^.]*(cleared|not responsible|above suspicion)/i.test(b2all), "The kitchen is not cleared");

/* the glass and champagne sequence, in every relevant document */
const orders08 = JSON.stringify(applyCanonDeep(PROPRIETOR_GLASS_ORDER, DEFAULT_CANON));
const sequence: [string, string, RegExp[]][] = [
  ["BV-008", orders08, [/own glass/, /Proprietor's device/, /apart from the house glass/, /from the Kitchen/, /Principal Refreshment Bar/, /fresh bottle/, /himself/, /together/]],
  ["BV-014", b2text("BV-014"), [/glass of his own/, /Proprietor's device/, /kept apart/, /from the Kitchen/, /Principal Refreshment Bar/, /fresh bottle/, /filled the glass himself/, /together/, /not out of his hands/]],
  ["BV-015", b2text("BV-015"), [/glass of his own/, /engraved with his device/, /kept apart/, /went to the Kitchen and asked/, /brought it to me/, /Principal Refreshment Bar/, /fresh bottle/, /filled the Proprietor's glass/, /carried them myself/, /standing together/, /did not set the tray down or leave/, /do not know how the Proprietor came to be poisoned/]],
  ["BV-017", b2text("BV-017"), [/asked for Johnson's glass/, /device/, /not kept with the other glasses/, /Principal Refreshment Bar/, /saw to the Proprietor's glass himself/, /did not see every bottle or every glass/]],
];
for (const [code, text, needs] of sequence) {
  const missing = needs.filter((re) => !re.test(text));
  check(missing.length === 0, `${code} keeps the glass sequence`, missing.map(String).join(", "));
}
check(!/Mrs\.[^.]*(served|poured)[^.]*(separately|later|afterward)/i.test(b2all), "Eleanor is never served separately");
check(!/every bottle and|all the bottles|each bottle myself/i.test(b2text("BV-015")), "Pembroke does not claim to have handled every bottle or glass");
check(/Johnson's glass/.test(b2text("BV-015")) && /Johnson's glass/.test(b2text("BV-017")), "The household name “Johnson's glass” is used by the butler, the footman and the kitchen");

/* people */
const b2people = ["Arthur Pembroke", "Frederick Cole", "Alice Turner", "Richard Moore", "David Young", "William Harris"];
for (const n of b2people) check(staffSet.has(n) && b2all.includes(n), `Batch 02 names ${n}, a listed staff member`);
for (const [abbr, full] of [["W. Briggs", "Walter Briggs"], ["D. Young", "David Young"], ["C. Hill", "Charles Hill"], ["J. Clark", "Joseph Clark"], ["F. Cole", "Frederick Cole"], ["A. Turner", "Alice Turner"], ["A. Pembroke", "Arthur Pembroke"], ["W. Harris", "William Harris"]] as const)
  if (b2all.includes(abbr)) check(staffSet.has(full), `Initials ${abbr} belong to a listed staff member`);
check(/54 years/.test(b2text("BV-015")), "Pembroke is 54");
check(TEMPORARY_STAFF.find((t) => t.name === "William Harris")?.station === `${ROOMS.ballroom}, South` && /Ballroom, on the south side/.test(b2text("BV-018")), "Harris's own station matches BV-008 (Grand Ballroom, South)");
check(b2all.includes(EVENT.officer) && b2all.includes(EVENT.examiner) && b2all.includes(EVENT.reportNumber) && b2all.includes(EVENT.meCase), "Same officer, examiner, case and ME numbers as Batch 01");
const tokenDocs = BATCH_02.filter((d) => JSON.stringify(d.content).includes("{{industrialist}}")).map((d) => d.code);
check(tokenDocs.join() === "BV-014,BV-018", "The Industrialist is named (canon token) only in BV-014 and BV-018", tokenDocs.join(", "));
check(!/\{\{[^}]+\}\}/.test(b2all), "Every Batch 02 story-name token is resolvable");
check(!/Ashford/.test(b2text("BV-014") + b2text("BV-015") + b2text("BV-017") + b2text("BV-018") + b2text("BV-019")), "Ashford appears only in his own papers and the property list");
check(!/attend|present at|was there|among the guests/i.test(JSON.stringify(papers16[0])), "Ashford's papers do not restate his attendance");

/* the quarrel */
const harris = b2text("BV-018");
check(/could not make out what was said/.test(harris) && /do not know what the quarrel was about/.test(harris), "Harris does not claim to know what was said or what the quarrel was about");
check(/Proprietor's Office/.test(harris) && /raised his voice/.test(harris) && /looked very angry/.test(harris), "Harris reports raised voices in the office and an angry man leaving");
check(toMin("11:15 P.M.") < prog(/Toast/) && /between a quarter past and half past eleven/.test(harris), "The quarrel is placed before the toast");

/* rooms */
const b2rooms = new Set([...b2all.matchAll(roomish)].map((m) => m[1]));
const b2known = new Set([...known, "Police Headquarters", "Chief Inspector's Office"]);
const b2unknown = [...b2rooms].filter((r) => ![...b2known].some((kk) => kk.endsWith(r) || r.endsWith(kk)));
check(b2unknown.length === 0, "Every room named in Batch 02 exists on the floor plan", b2unknown.join(", "));

/* the poison and the medical findings */
const me = b2text("BV-019");
check((b2all.match(/vesper\w*/gi) ?? []).every((w) => w === "Vesperine"), "The poison is always spelled “Vesperine”");
check(/Vesperine was found in the stomach contents/.test(me), "The Medical Examiner finds Vesperine in post-mortem specimens");
check(/acute poisoning by Vesperine/.test(me), "Cause of death: acute poisoning by Vesperine");
check(/Vesperine was not found in the sample of wine/.test(me) && /does not show what the decedent's glass contained/.test(me), "The wine sample does not establish Vesperine and is inconclusive as to the glass");
check(/does not show how, or in what, the poison was taken/.test(me) && /no evidence as to the person/.test(me), "Method and responsibility are left open");
check(!/spectro|chromatograph|mass spec|blood level|mg\b|milligram|DNA|fingerprint/i.test(me), "No modern laboratory methods in the 1926 medical report");
check(/Vesperine/.test(me) && !/Vesperine/.test(b2all.replace(me, "")), "Vesperine is named only by the Medical Examiner");

/* the exhibits */
check(PROPERTY.map((p) => p.no).join() === "1,2,3,4,5,6,7,8,9,10,11,12", "The property register runs 1 … 12");
const prop = (n: number) => PROPERTY.find((p) => p.no === n)!;
check(/Proprietor's device/.test(prop(1).article) && /Bottle, champagne/.test(prop(2).article) && /remaining in No\. 2/.test(prop(3).article) && /Tray/.test(prop(4).article) && /Principal Refreshment Bar/.test(prop(4).from), "Exhibits 1–4: the glass, the bottle, the remaining wine, the tray from the principal bar");
const kb = (b2("BV-017").content.parts as { kind: string; folio?: string }[]).find((p) => p.kind === "kitchen-book")!;
check(prop(5).article.includes(`folio ${kb.folio}`), "Exhibit 5 is the kitchen-book folio reproduced in BV-017");
check(prop(6).article.startsWith(BATCH_01.find((d) => d.code === "BV-008")!.title), "Exhibit 6 is BV-008");
check(prop(7).article.startsWith(BATCH_01.find((d) => d.code === "BV-004")!.title) && prop(7).article.includes(`${Math.ceil(registry.length / 20)} folios`), "Exhibit 7 is BV-004 (five folios of twenty)");
check(prop(8).article.startsWith(BATCH_01.find((d) => d.code === "BV-007")!.title), "Exhibit 8 is BV-007");
const bills = papers16 as unknown as { kind: string; billNo?: string; folio?: string }[];
check(prop(9).article.includes(bills[0].billNo!) && prop(9).article.includes(`folio ${bills[2].folio}`), "Exhibit 9 is the Ashford bill and the cash-book folio in BV-016");
check(prop(10).article.includes(bills[1].billNo!) && /Moreau/.test(prop(10).article), "Exhibit 10 is the Moreau bill in BV-016");
check(/Pembroke \(Nov\. 2\)/.test(prop(11).article) && /Cole \(Nov\. 3\)/.test(prop(11).article) && /Harris \(Nov\. 3\)/.test(prop(11).article), "Exhibit 11 lists exactly the three statements, with their dates");
check(prop(12).article.includes(EVENT.meCase), "Exhibit 12 is the Medical Examiner's supplementary report (BV-019)");
check(PROPERTY.filter((p) => /Med\. Ex\./.test(p.disposition)).map((p) => p.no).join() === "3", "Only the wine (No. 3) is recorded as sent for examination — the only test any document reports");
check(/sample of the wine was delivered to the Medical Examiner on November 1/.test(b2text("BV-014")) && /On November 1 the police delivered a sealed bottle of wine/.test(me), "The wine sample's delivery date agrees (November 1)");

/* what must stay unresolved */
const b2forbidden: [RegExp, string][] = [
  [/\bcleared\b|exonerat|\binnocent\b|ruled out|eliminated|above suspicion/i, "anyone or anything cleared"],
  [/\bguilty\b|culprit|murderer|accomplice|mastermind|conspira|red herring|\bsuspect(s|ed)? (is|was)\b/i, "an accusation or solution language"],
  [/\bBanker\b|\bCassie\b|Castello|\bKit\b|Keeper of Records|massacre|betray|Whitlock|Harrow/i, "the 1924 story or the Banker"],
  [/Manchester|New Hampshire/i, "the old Manchester setting"],
  [/Ainsworth|Archer/i, "an unapproved surname"],
  [/chain of custody|evidence management|workflow|protocol|stakeholder|procurement|security clearance|participant|\buser\b|operations team/i, "modern terminology"],
  [/Margaret Bell|lady's maid|dressing room|clasp/i, "the necklace's later role"],
];
for (const [re, label] of b2forbidden) {
  const hit = b2all.match(re);
  check(!hit, `Batch 02 does not carry ${label}`, hit ? `“${hit[0]}”` : "");
}
const b2sentences = b2all.split(/(?<=[.!?])\s+|","/);
check(!b2sentences.some((x) => /necklace/i.test(x) && /poison|Vesperine|toxic/i.test(x)), "The necklace is never connected to the poisoning");
check(!b2sentences.some((x) => /\bmasks?\b/i.test(x) && /poison|Vesperine|toxic/i.test(x)), "The masks are never connected to the poisoning");
check(!/champagne[^.]*(was|confirmed)[^.]*poison/i.test(b2all), "Champagne is not stated to be poisoned");
check(!/bottle[^.]*(clean|harmless|free of)/i.test(b2all), "The bottle is not declared harmless");


/* ══════════════════════════════ Batch 03 — private affairs ══════════════════════════════ */
const b3 = (code: string) => BATCH_03.find((d) => d.code === code)!;
const b3raw = (code: string) => JSON.stringify(b3(code).content);
const b3text = (code: string) => JSON.stringify(applyCanonDeep(b3(code).content, DEFAULT_CANON));
const b3all = JSON.stringify(applyCanonDeep(BATCH_03, DEFAULT_CANON));
const b3codes = BATCH_03.map((d) => d.code);
check(b3codes.join() === "BV-021,BV-022,BV-023,BV-024,BV-025,BV-026,BV-027,BV-028", "Batch 03 is exactly BV-021 … BV-028, in order", b3codes.join(", "));
const allCodes = [...BATCH_01, ...BATCH_02, ...BATCH_03, ...BATCH_04, ...BATCH_05].map((d) => d.code);
check(dupes(allCodes).length === 0, "No evidence ID is used twice across Batches 01–05", dupes(allCodes).join(", "));
const codeSequence = [...BATCH_01, ...BATCH_04, ...BATCH_02, ...BATCH_03, ...BATCH_05].map((d) => d.code);
check(codeSequence.every((c, i) => c === `BV-${String(i + 1).padStart(3, "0")}`), "BV codes run 001 … 033 without a gap (Batch 04 keeps 010 … 013)", codeSequence.join(", "));
const b3titles: Record<string, string> = {
  "BV-021": "Hotel Vendome Guest Register: Selected Entries, 1925–1926",
  "BV-022": "Private Letter from Eleanor to Her Sister",
  "BV-023": "Statement of Alice Turner, Kitchen Maid",
  "BV-024": "The Black Veil: Highly Confidential Investigative Dossier",
  "BV-025": "Supplemental Statement of William Harris",
  "BV-026": "The Black Veil: Record of a Private Meeting",
  "BV-027": "Private Letter from Charles Whitlock",
  "BV-028": "Letter from Richard Ashford to Charles Whitlock",
};
for (const d of BATCH_03) check(d.title === b3titles[d.code], `${d.code} title`, d.title);
check(!BATCH_03.some((d) => /\{\{/.test(d.title)), "Batch 03 titles carry no story-name token (titles are shown unfilled)");
const b3class: Record<string, string> = { "BV-024": "BLACK VEIL HIGHLY CONFIDENTIAL", "BV-026": "BLACK VEIL CONFIDENTIAL" };
for (const d of BATCH_03)
  check(d.classification === (b3class[d.code] ?? null), `${d.code} classification: only the house's own papers are classified (the dossier, and its register like BV-004)`, `${d.classification}`);

/* names: Johnson is the Proprietor's first name; the drafts' "John H. Johnson" must not leak through */
const b3rawAll = JSON.stringify(BATCH_03);
check(!/John H\.|\bMr\.? Johnson\b|Mrs\.? Johnson\b|Eleanor Johnson|Johnson's (wife|room)/.test(b3rawAll), "No document treats Johnson as a surname");
check(!/\{\{[^}]+\}\}/.test(b3all), "Every Batch 03 story-name token is resolvable");
const industrialistDocs = BATCH_03.filter((d) => JSON.stringify(d.content).includes("{{industrialist}}")).map((d) => d.code);
check(industrialistDocs.join() === "BV-024,BV-025", "The Industrialist (canon token) is named in the dossier and in Harris's further statement only", industrialistDocs.join(", "));
check(!/Industrialist/.test(b3rawAll), "The Industrialist is never called by his role, only by his name (canon token)");

/* the hotel's books */
check(b3("BV-021").renderer === "hotel-extract" && b3raw("BV-021").includes(JSON.stringify(HOTEL)), "BV-021 is on the hotel's paper");
check(!BATCH_03.some((d) => d.code !== "BV-021" && /Vendome/.test(JSON.stringify(d.content))), "The hotel appears in BV-021 only");
const MONTHS = ["Jan.", "Feb.", "Mar.", "Apr.", "May", "June", "July", "Aug.", "Sept.", "Oct.", "Nov.", "Dec."];
const visitDate = ([y, d]: (typeof VENDOME_VISITS)[number]) => {
  const [mon, day] = d.split(" ");
  return `${y}-${String(MONTHS.indexOf(mon) + 1).padStart(2, "0")}-${day.padStart(2, "0")}`;
};
const visitIso = VENDOME_VISITS.map(visitDate);
check(VENDOME_VISITS.length >= 30, "The register extract is a substantial list (30 or more evenings)", String(VENDOME_VISITS.length));
check(visitIso.every((d) => !Number.isNaN(Date.parse(d)) && new Date(`${d}T12:00:00Z`).toISOString().startsWith(d)), "Every hotel date is a real date", visitIso.join(" "));
check(visitIso.every((d, i) => i === 0 || d > visitIso[i - 1]), "The hotel entries are in date order, one evening each");
check(visitIso[0].startsWith("1925-") && visitIso.at(-1)!.startsWith("1926-10-") && visitIso.at(-1)! < "1926-10-31", "The visits run from 1925 into October 1926, all before the masquerade", `${visitIso[0]} … ${visitIso.at(-1)}`);
check(!visitIso.includes("1926-10-24"), "No hotel visit on October 24, 1926, the day of the meeting at The Black Veil");
const pm = (t: string) => { const [h, m] = t.split(".").map(Number); return h * 60 + m; };
check(VENDOME_VISITS.every(([, , , a, l]) => pm(a) >= 7 * 60 && pm(l) > pm(a) && pm(l) < 12 * 60), "Every visit is an evening one, left before midnight: no overnight stay");
check(new Set((b3("BV-021").content.entries as { room: string }[]).map((e) => e.room)).size === 1, "Every visit is to the same room");
check(VENDOME_VISITS.every(([, , n]) => /^(Mr\. )?(\{\{victim\}\}|J\. A\.|\{\{victimFirst\}\} A\.)$/.test(n)), "Every name entered is the Proprietor's own or an abbreviation of it (J. A.)");
check(VENDOME_VISITS.some(([, , n]) => n.includes("{{victim}}")) && VENDOME_VISITS.some(([, , n]) => /J\. A\./.test(n)), "The register shows both the full name and abbreviations");
check(!/(Mrs|Miss|lady|woman)\b/i.test(b3text("BV-021")), "The register does not identify the other party");
const bv021 = b3text("BV-021");
check(/^Selected Entries$/.test(String(b3("BV-021").content.title)) && b3("BV-021").content.subtitle === "April 1925 to October 1926", "BV-021 is headed only \"Selected Entries, April 1925 to October 1926\"");
check(!/Police|Callahan|Detective|certif|request|Black Veil|gentleman|overnight|Extract|Register of Arrivals|Room Book|Office of Records/i.test(bv021) && !bv021.includes(EVENT.reportNumber) && b3("BV-021").preparedDate === null, "BV-021 says nothing of who copied the entries, for whom or when (no police request, no certificate, no clerk's note)");
check(PRIVATE_MEETING.date.startsWith(weekday("1926-10-24")) && /October 24, 1926/.test(PRIVATE_MEETING.date) && b3("BV-026").preparedDate === "1926-10-24", "The private meeting's weekday is right (Sunday, October 24, 1926), and the register is of that day");
check(b3("BV-026").renderer === "private-rooms" && b3("BV-026").content.house === "The Black Veil" && b3("BV-026").content.address === "118 Northern Avenue · Boston", "BV-026 is The Black Veil's own appointment slip, under the house's heading and address (as BV-003)");
check(/118 Northern Avenue/.test(JSON.stringify(BATCH_01.find((d) => d.code === "BV-003")!.content)), "The slip's address is the house's address on the programme (BV-003)");
check((Object.values(ROOMS) as string[]).includes(PRIVATE_MEETING.room) && b3text("BV-026").includes(PRIVATE_MEETING.room), "The meeting's room is a room of The Black Veil (BV-005)", PRIVATE_MEETING.room);
check(/4\.30 P\.M\./.test(b3text("BV-026")) && /Approx\. 35 minutes/.test(b3text("BV-026")) && /Coffee, two servings/.test(b3text("BV-026")) && /Paid in cash/.test(b3text("BV-026")) && /Not stated/.test(b3text("BV-026")), "BV-026 holds the approved particulars");
check(/arrived separately/.test(b3text("BV-026")) && /Ashford departed first/.test(b3text("BV-026")) && /Whitlock remained/.test(b3text("BV-026")), "BV-026 remarks: separate arrivals, Ashford leaves first");
check(!/Vendome|Parlour|certif|Police|Callahan/i.test(b3text("BV-026")), "BV-026 carries nothing of the hotel or the police");

/* people against the earlier records */
check(EMPLOYEES.some((e) => e.name === "Alice Turner" && e.appointment === "Kitchen Maid"), "Alice Turner is the Kitchen Maid of BV-006");
check(registry.some((r) => r.name === "Charles Whitlock"), "Charles Whitlock is in the BV-004 registry");
check(ENGAGEMENTS.some((e) => e.contractor === "Richard Ashford"), "Richard Ashford is the jeweler of BV-007");
check(PRIVATE_MEETING.names.join() === "Mr. Charles Whitlock,Mr. Richard Ashford", "The house's register names Whitlock and Ashford");
const ashfordBill = (BATCH_02.find((d) => d.code === "BV-016")!.content.parts as { kind: string; firm?: string; address?: string }[]).find((p) => p.kind === "bill" && p.firm === COMMISSIONS.necklace.maker)!;
const head28 = b3("BV-028").content.letterhead as { firm: string; address: string };
check(head28.firm === ashfordBill.firm && head28.address === ashfordBill.address, "Ashford writes on his firm's paper, as on his bill in BV-016 (firm and address)");
check(b3("BV-028").preparedDate === "1926-10-30" && /OCT 30 1926/.test(JSON.stringify(ashfordBill)), "Ashford's letter is dated October 30, 1926, the day his bill was paid");
check(/necklace/.test(b3text("BV-028")) && /in cash/.test(b3text("BV-028")) && /1924/.test(b3text("BV-028")), "Ashford's letter: the necklace, a cash sum, and 1924");
check(/jewels/.test(b3text("BV-027")) && !/necklace/.test(b3text("BV-027")), "Whitlock's 1925 letter speaks of jewels, not of the necklace (commissioned only in August 1926)");
check(b3("BV-027").preparedDate!.startsWith("1925-10") && b3("BV-022").preparedDate === "1925-10-12", "Whitlock's and Eleanor's letters are of October 1925");
check((b3("BV-022").content.date as string).startsWith(weekday("1925-10-12")), "Eleanor's letter's weekday is right (Monday, October 12, 1925)");
check(/\b1924\b/.test(b3text("BV-022")) && /another woman/.test(b3text("BV-022")) && /account/.test(b3text("BV-022")), "Eleanor's letter: another woman, the accounts, and 1924");

/* the statements */
const alice = b3text("BV-023"), harris2 = b3text("BV-025");
check(alice.includes(EVENT.officer) && harris2.includes(EVENT.officer) && alice.includes(EVENT.reportNumber) && harris2.includes(EVENT.reportNumber), "Both statements are taken by Det. Callahan under the Batch 01 case number");
check(b3("BV-023").renderer === "statement" && b3("BV-025").renderer === "statement", "Both statements use the police statement form of Batch 02");
check(/November 7, 1926/.test(alice) && /November 8, 1926/.test(harris2), "Statements dated November 7 and 8, 1926");
const threat = "You are not going to get away with this.";
check(alice.includes(threat) && harris2.includes(threat), "The same words are reported by Alice Turner (Mrs. ___) and William Harris (the gentleman)");
check(/half past ten/.test(alice) && toMin("10:30 P.M.") > toMin(k(/Last course up/)!.time) && toMin("10:30 P.M.") < prog(/Evening Reception/), "Alice's half past ten falls after dinner was cleared and before the Evening Reception");
check(alice.includes(ROOMS.serviceHall) && alice.includes(ROOMS.diningRoom), "Alice was in the Service Hall, beside the Dining Room (BV-005)");
check(/do not know what the disagreement was about/.test(alice) && /did not hear what he answered/.test(alice), "Alice does not know what the disagreement concerned");
check(/statement of November 3/.test(harris2) && /November 3, 1926/.test(b2text("BV-018")), "Harris's further statement refers to his statement of November 3 (BV-018)");
check(harris2.includes(ROOMS.mainCorridor) && harris2.includes(ROOMS.office) && harris2.includes(ROOMS.grandHall) && /south side of the Grand Ballroom/.test(harris2), "Harris's places agree with BV-018 (south Ballroom, Main Corridor, Proprietor's Office, toward the Grand Hall)");
check(/While the door was shut I could not make out what was said/.test(harris2) && /when he opened it/.test(harris2), "Harris's new words were spoken with the door open, so BV-018 (door shut, nothing made out) still holds");
check(/cannot say what the quarrel was about/.test(harris2), "Harris still cannot say what the quarrel was about");
check(/31 years/.test(harris2) && /31 years/.test(b2text("BV-018")), "Harris's age agrees with BV-018");

/* the dossier */
const dossier = b3text("BV-024");
check(/Prepared October 1926/.test(dossier) && b3("BV-024").preparedDate!.startsWith("1926-10"), "The dossier is of October 1926");
check(!("footer" in b3("BV-024").content) && !/private files|my (own )?(private |personal )?files|prepared for/i.test(dossier), "The dossier carries no line filing it under the Proprietor's own name (he would not write that of his own file)");
check(!("marking" in b3("BV-024").content) && (dossier.match(/HIGHLY CONFIDENTIAL/gi) ?? []).length === 0, "The dossier's heading carries no marking: its classification is shown once, at the foot");
check(/Summary of Findings/.test(dossier) && /Consequences of Disclosure/.test(dossier) && /Further Action/.test(dossier), "The dossier has its three approved parts");

/* rooms and places */
const b3rooms = new Set([...b3all.matchAll(roomish)].map((m) => m[1]));
const b3known = new Set([...known, "Police Headquarters"]);
const b3unknown = [...b3rooms].filter((r) => ![...b3known].some((kk) => kk.endsWith(r) || r.endsWith(kk)));
check(b3unknown.length === 0, "Every Black Veil room named in Batch 03 exists on the floor plan", b3unknown.join(", "));

/* what must stay unresolved */
const b3forbidden: [RegExp, string][] = [
  [/(?<!room had been )\bcleared\b|exonerat|\binnocent\b|ruled out|eliminated|above suspicion/i, "anyone cleared"],
  [/\bguilty\b|culprit|murder(er|ed)|killed him|accomplice|mastermind|conspira|red herring/i, "an accusation or solution language"],
  [/\bBanker\b|\bCassie\b|Castello|\bKit\b|Kessler|Keeper of Records|massacre|betray|Harrow|brother/i, "the 1924 story, the Banker or his brother"],
  [/poison|Vesperine|toxic|clasp|Margaret Bell|lady's maid|dressing room/i, "how the death was caused or the necklace's role in it"],
  [/Ainsworth|Archer/i, "an unapproved surname"],
  [/Manchester|New Hampshire|Seaport/i, "the wrong setting"],
  [/chain of custody|forensic|surveillance|workflow|protocol|stakeholder|procurement|security clearance|participant|\buser\b|\bOK\b|okay/i, "modern terminology"],
];
for (const [re, label] of b3forbidden) {
  const hit = b3all.match(re);
  check(!hit, `Batch 03 does not carry ${label}`, hit ? `“${hit[0]}”` : "");
}
check(!/\b192[7-9]\b|\b19[3-9]\d\b/.test(b3all), "Batch 03 carries no year after 1926");
const years1924 = BATCH_03.filter((d) => /\b1924\b/.test(JSON.stringify(d.content))).map((d) => d.code);
check(years1924.join() === "BV-022,BV-028", "1924 is mentioned only in Eleanor's and Ashford's letters, and never explained", years1924.join(", "));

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

/* ══════════════════════════════ Batch 05 — closing the house ══════════════════════════════ */
const b5 = (code: string) => BATCH_05.find((d) => d.code === code)!;
const b5codes = BATCH_05.map((d) => d.code);
check(b5codes.join() === "BV-029,BV-030,BV-031,BV-032,BV-033", "Batch 05 is exactly BV-029 … BV-033, in order", b5codes.join(", "));
const b5titles: Record<string, string> = {
  "BV-029": "Bureau of Investigation Memorandum: 118 Northern Avenue",
  "BV-030": "The Proprietress's Memorandum on Closing the House",
  "BV-031": "Private Agreement of Membership",
  "BV-032": "Plan of the Final Gathering",
  "BV-033": "Master Register of New Names and Destinations",
};
for (const d of BATCH_05) check(d.title === b5titles[d.code], `${d.code} title`, d.title);
const b5class: Record<string, string | null> = {
  "BV-029": null,
  "BV-030": "BLACK VEIL CONFIDENTIAL",
  "BV-031": "BLACK VEIL INTERNAL",
  "BV-032": "BLACK VEIL HIGHLY CONFIDENTIAL",
  "BV-033": "BLACK VEIL HIGHLY CONFIDENTIAL",
};
for (const d of BATCH_05) check(d.classification === b5class[d.code], `${d.code} classification`, `${d.classification}`);
check(CLOSURE_MEMO.classification === b5class["BV-030"] && AGREEMENT.classification === b5class["BV-031"] && PLAN.classification === b5class["BV-032"] && REGISTER.classification === b5class["BV-033"], "Each house artifact prints its own classification");
for (const d of BATCH_05) check(d.renderer === "asset" && d.content.file === `${d.code.toLowerCase()}.jpg`, `${d.code} is shown from its built image`);

/* dates */
const b5dates: Record<string, [string, string]> = {
  "BV-029": ["1924-10-14", BUREAU_MEMO.date],
  "BV-030": ["1924-10-18", CLOSURE_MEMO.date],
  "BV-031": ["1924-10-20", AGREEMENT.date],
  "BV-032": ["1924-10-22", ""],
  "BV-033": ["1924-10-24", REGISTER.closed],
};
const longDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
for (const [code, [iso, printed]] of Object.entries(b5dates)) {
  check(b5(code).preparedDate === iso, `${code} is dated ${iso}`, `${b5(code).preparedDate}`);
  if (printed) check(printed.includes(longDate(iso)), `${code} prints the date it is filed under`, printed);
}
check(b5dates["BV-029"][0] < b5dates["BV-030"][0] && b5dates["BV-033"][0] < "1924-10-31", "The Bureau's memo comes first, and every paper is dated before the masquerade (October 31)");
check(GATHERING.dayDate.startsWith(weekday(GATHERING.date)) && GATHERING.dayDate.includes(longDate(GATHERING.date)), "The final gathering's weekday is right (Saturday, November 29, 1924)", GATHERING.dayDate);
check(PLAN.instructions.join(" ").includes("Saturday, the 29th of November, 1924") && PLAN.instructions.join(" ").includes(GATHERING.hour), "The plan gives the gathering's day and hour");
check(/annotation|Oct\. 20/.test(CLOSURE_MEMO.annotation) && AGREEMENT.date === "October 20, 1924", "The memorandum was read to the members the day the agreement was signed");
check(/September 26, 1924/.test(BUREAU_MEMO.paragraphs[0]) && BUREAU_MEMO.received[1] === "Oct 17 1924", "The Bureau's dates run in order (letter Sept. 26, report Oct. 14, received Oct. 17)");

/* the owner-approved texts, exactly as approved (a change needs the owner: update the fingerprint with them) */
const approved = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex").slice(0, 16);
check(approved(CLOSURE_MEMO.paragraphs) === "b6f129c5f29d5f87", "BV-030 keeps the approved text word for word");
check(approved([AGREEMENT.preamble, AGREEMENT.articles, AGREEMENT.closing, AGREEMENT.signedLine]) === "714e807f0dcb0a9b", "BV-031 keeps the approved text word for word");
check(CLOSURE_MEMO.subject === "Closure of the Establishment and Dispersal of Membership" && CLOSURE_MEMO.signature === HOUSE.proprietress, "BV-030's subject and signature are as approved");

/* the Bureau */
const b5bureau = JSON.stringify(BUREAU_MEMO);
check(!/\bFBI\b|Federal Bureau/i.test(JSON.stringify([BATCH_05, BUREAU_MEMO, CLOSURE_MEMO, AGREEMENT, PLAN, REGISTER])), "No “FBI” (the name dates from 1935): Bureau of Investigation only");
check(/Department of Justice/.test(b5bureau) && /Bureau of Investigation/.test(b5bureau), "BV-029 is a Department of Justice, Bureau of Investigation paper");
check(!/Banker|Harrow|Kessler|\bKit\b|Whitlock|Johnson|Vale|Hoyt/.test(b5bureau), "The Bureau names no member (it has no list), only the house and its proprietress");

/* the signers and their hands */
const signerNos = Object.keys(SIGNED_AS).map(Number).sort((a, b) => a - b);
check(signerNos.join() === ORIGINAL_MEMBERS.map((m) => m.no).join(), "BV-031 is signed by every original member, and only by them", signerNos.join(", "));
check(ORIGINAL_MEMBERS.every((m) => SIGNED_AS[m.no] === m.name.replace(/^(Mrs\.|Dr\.|Mr\.)\s+/, "")), "Every member signs the name in the Register of Members");
const skeletons = Object.values(WRITERS).map((h) => h.skeleton);
check(Object.keys(WRITERS).length === 20 && dupes(skeletons).length === 0, "Twenty writers, each drawn from a letter skeleton of his own (no two signatures share a hand)", dupes(skeletons).join(", "));
check(WRITERS[1].skeleton === "traced-12", "The Proprietress's hand is the hand of her signature on BV-010");
const handFonts = readdirSync("scripts/batch-05/assets/fonts").filter((f) => /saint|delafield|script|hand|apple|brush|signature/i.test(f));
check(handFonts.length === 0, "No handwriting font in Batch 05: every hand is drawn stroke by stroke", handFonts.join(", "));

/* the register */
check(REGISTER.lines.map((l) => l.no).join() === ORIGINAL_MEMBERS.slice(1).map((m) => m.no).join(), "The register has one line for each member but the Proprietress, in register order");
const visible = REGISTER.lines.filter((l) => l.story !== "withheld");
check(REGISTER.lines.filter((l) => l.story === "withheld").every((l) => !l.assumed && !l.destination), "Under the stain there is nothing to read (no name or destination is written there)");
check(REGISTER.lines.find((l) => l.no === 7)?.story === "withheld", "The Banker's new name is not given (No. 7 lies under the stain)");
check(dupes(visible.map((l) => l.assumed)).length === 0 && dupes(visible.map((l) => l.destination)).length === 0, "No two members share a new name or a destination");
const earlier = JSON.stringify(applyCanonDeep([BATCH_01, BATCH_02, BATCH_03, BATCH_04, REGISTRY_MEMBERS, REGISTRY_GUESTS, EMPLOYEES, TEMPORARY_STAFF, ORIGINAL_MEMBERS], DEFAULT_CANON));
const clashes = visible.map((l) => l.assumed.split(" ").pop()!).filter((s) => new RegExp(`\\b${s}\\b`).test(earlier));
check(clashes.length === 0, "No new name shares a surname with anyone in Batches 01–04", clashes.join(", "));
const instr = REGISTER.lines.map((l) => l.instructions).join(" ");
check(!/Johnson|Keeper/i.test(instr), "No instruction routes anything through Johnson");

/* what must not be revealed (participant-facing wording only; the story team's notes are not printed) */
const r05text = JSON.stringify({
  BUREAU_MEMO, CLOSURE_MEMO, AGREEMENT, SIGNED_AS, PLAN,
  REGISTER: { ...REGISTER, lines: REGISTER.lines.map(({ no, assumed, destination, instructions }) => ({ no, assumed, destination, instructions })) },
  titles: BATCH_05.map((d) => d.title),
});
const r05forbidden: [RegExp, string][] = [
  [/betray|ambush|double-cross|informer\b/i, "the betrayal or the betrayer"],
  [/staged|feign|fake|vanish(ed)? by design|disappear/i, "that the masquerade was staged"],
  [/surviv|still alive|is alive and|in hiding|spared|Montreal/i, "who survived"],
  [/assassin|hitman|hired gun|massacre|murder|the List\b/i, "the massacre or the later assassinations"],
  [/jewel|Ashford|Jeweler/i, "the Banker's later identity"],
  [/Right-Hand/i, "a title for Whitlock"],
  [/1926|reopen|new management/i, "the 1926 reopening"],
  [/necklace|poison|Margaret Bell|\bmaid\b|brother/i, "the maid, the necklace or the brother"],
  [/Seaport/i, "an anachronism (“Seaport” is not a 1924 name)"],
];
for (const [re, label] of r05forbidden) {
  const hit = r05text.match(re);
  check(!hit, `Batch 05 does not reveal ${label}`, hit ? `“${hit[0]}”` : "");
}
check(!/\b19(2[5-9]|[3-9]\d)\b|\b20\d\d\b/.test(r05text), "No date later than 1924 in Batch 05");
check(!/Cassie'?s fate|shot|wounded/i.test(r05text), "Batch 05 says nothing of the Proprietress's fate");
check(!BATCH_05.some((d) => /storyNote|reserved|withheld|provisional/i.test(JSON.stringify(d))), "No story-team status reaches the archive entries");

/* the built files */
for (const d of BATCH_05) {
  for (const ext of ["jpg", "pdf"]) {
    const f = `db/evidence/batch-05/${d.code.toLowerCase()}.${ext}`;
    let size = 0;
    try { size = statSync(f).size; } catch { /* missing */ }
    check(size > 50_000, `${d.code} ${ext.toUpperCase()} is built`, f);
  }
}
let manifest05: { fingerprint?: string } = {};
try { manifest05 = JSON.parse(readFileSync("db/evidence/batch-05/manifest.json", "utf8")); } catch { /* missing */ }
check(manifest05.fingerprint === batch05Fingerprint(), "Batch 05 files are built from the current wording and hands (else: npm run evidence:build:05)");

console.log(`\nEvidence continuity check (Batches 01–05): ${passes.length} passed, ${failures.length} failed.\n`);
for (const f of failures) console.log(`  ✗ ${f}`);
if (process.argv.includes("--verbose")) for (const p of passes) console.log(`  ✓ ${p}`);
process.exit(failures.length ? 1 : 0);

function BATCH_04_TEXT() {
  return { HOUSE, HOUSE_BOOK, INVITATION, ARTICLE_MASSACRE, ARTICLE_DISAPPEARANCE, titles: BATCH_04.map((d) => d.title) };
}

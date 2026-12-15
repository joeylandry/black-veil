/**
 * Evidence continuity check: `npm run evidence:check`.
 *
 * Batch 01: cross-checks the nine artifacts against each other and against the canonical room list, and
 * scans every participant-facing string for Game-Master-only story facts.
 * Batch 02: checks the twenty original members, the established names, the 1924 dates and places, that no
 * later revelation leaks, and that the built files match the current wording.
 * Batch 03: the supplemental investigation — exhibits, amounts, exact kitchen times, the glass-and-champagne
 * sequence across every document, and that nothing clears or accuses anyone. Exits non-zero on any failure.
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
import { BATCH_03, CASH_BOOK_LINES, COMMISSIONS, KITCHEN_BOOK_ENTRIES, KITCHEN_TIMES, PROPERTY } from "../src/content/batch-03/documents";
import { PROGRAMME_SCHEDULE, PROPRIETOR_GLASS_ORDER } from "../src/content/batch-01/documents";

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
  [/Right-Hand/i, "a title for Whitlock"],
  [/financing|financier|backer|new money/i, "the source of later financing"],
  [/1926|reopen|new management/i, "the 1926 reopening"],
  [/necklace|poison|Margaret Bell|\bMaid\b/i, "the 1926 murder"],
];
for (const [re, label] of b2forbidden) {
  const hit = b2text.match(re);
  check(!hit, `Batch 02 does not reveal ${label}`, hit ? `“${hit[0]}”` : "");
}
const keeperEntry = members.find((m) => m.name === "Johnson");
check(!!keeperEntry && !/Keeper/i.test(b2text.replace(JSON.stringify(keeperEntry), "")), "“Keeper” appears only in Johnson's register entry");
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


/* ══════════════════════════════ Batch 03 — the supplemental investigation ══════════════════════════════ */
const b3 = (code: string) => BATCH_03.find((d) => d.code === code)!;
const b3text = (code: string) => JSON.stringify(applyCanonDeep(b3(code).content, DEFAULT_CANON));
const b3all = JSON.stringify(applyCanonDeep(BATCH_03, DEFAULT_CANON));
const b3codes = BATCH_03.map((d) => d.code);
check(b3codes.join() === "BV-014,BV-015,BV-016,BV-017,BV-018,BV-019,BV-020", "Batch 03 is exactly BV-014 … BV-020, in order", b3codes.join(", "));
const allCodes = [...BATCH_01, ...BATCH_02, ...BATCH_03].map((d) => d.code);
check(dupes(allCodes).length === 0, "No evidence ID is used twice across Batches 01–03", dupes(allCodes).join(", "));
const b3titles: Record<string, string> = {
  "BV-014": "Supplemental Police Investigation Report",
  "BV-015": "Statement of Arthur Pembroke, Butler",
  "BV-016": "Ashford & Company: Commissions and Event Account",
  "BV-017": "Statement of Frederick Cole and Kitchen Service Book",
  "BV-018": "Statement of William Harris Concerning an Altercation",
  "BV-019": "Supplemental Medical Examiner's Report",
  "BV-020": "Police Property and Evidence Inventory",
};
for (const d of BATCH_03) check(d.title === b3titles[d.code], `${d.code} title`, d.title);
for (const d of BATCH_03) check(d.classification === null, `${d.code} carries no Black Veil classification (police, medical and tradesmen's papers)`, `${d.classification}`);

/* dates */
const b3dates: Record<string, [string, RegExp]> = {
  "BV-014": ["1926-11-02", /November 2, 1926/],
  "BV-015": ["1926-11-02", /November 2, 1926/],
  "BV-017": ["1926-11-03", /November 3, 1926/],
  "BV-018": ["1926-11-03", /November 3, 1926/],
  "BV-019": ["1926-11-04", /Report","November 4, 1926/],
  "BV-020": ["1926-11-04", /Nov\. 4, 1926/],
};
for (const [code, [iso, re]] of Object.entries(b3dates)) {
  check(b3(code).preparedDate === iso, `${code} is dated ${iso}`, `${b3(code).preparedDate}`);
  check(re.test(b3text(code)), `${code} shows its own date`);
}
check(/1926-10-(2\d|3[01])/.test(b3("BV-016").preparedDate ?? ""), "BV-016 papers are dated before the masquerade", `${b3("BV-016").preparedDate}`);
check(!/\b1924\b|\b192[7-9]\b|\b19[3-9]\d\b/.test(b3all), "Batch 03 carries no year but 1926");
check(!/November 1, 1926[^"]*midnight toast|toast[^"]*November 1, 1926/.test(b3all), "The toast is never dated November 1");

/* amounts */
const moreauFee = ENGAGEMENTS.find((e) => e.contractor === "Vincent Moreau")!.fee as number;
check(moreauFee === 720 && COMMISSIONS.masks.total === 720, "Moreau's mask commission is $720 in BV-007 and BV-016", `BV-007 $${moreauFee}`);
check(Math.round(COMMISSIONS.masks.count * COMMISSIONS.masks.each * 100) === COMMISSIONS.masks.total * 100, "100 masks at the unit price make $720");
check(COMMISSIONS.masks.count === 100 && COMMISSIONS.masks.count === registry.length, "One hundred masks: one for every name in the BV-004 registry (all expected attendees)");
check(!/principal company|\b36 masks|thirty-six/i.test(b3all), "Masks are not described as for a “principal company” or 36");
check(COMMISSIONS.necklace.price === 1850 && /1850/.test(JSON.stringify(b3("BV-016").content)), "Eleanor's necklace is $1,850");
const feeOf = (n: string) => ENGAGEMENTS.find((e) => e.contractor === n)!.fee as number;
const cash = (re: RegExp) => CASH_BOOK_LINES.find((l) => re.test(l.particulars))?.amount;
check(cash(/Fontaine/) === 125 && feeOf("Albert Fontaine") === 125, "Orchestra (Fontaine) $125 in BV-007 and the cash book");
check(cash(/Whitcomb/) === 110 && feeOf("Charles Whitcomb") === 110, "Florist (Whitcomb) $110");
check(cash(/Foster/) === 65 && feeOf("Henry Foster") === 65, "Photographer (Foster) $65");
check(cash(/Carver/) === 35 && feeOf("Joseph Carver") === 35, "Piano (Carver) $35");
check(cash(/Moreau/) === 720 && cash(/necklace/) === 1850, "The cash book carries the masks ($720) and the necklace ($1,850)");
check(CASH_BOOK_LINES.length === 6, "The cash-book folio has only the six established expenditures", String(CASH_BOOK_LINES.length));
check(CASH_BOOK_LINES.find((l) => /necklace/.test(l.particulars))?.account === "Proprietor (private)", "The necklace is charged to the Proprietor's own account");
const papers16 = (b3("BV-016").content.parts as { kind: string; total?: number; date?: string; to?: string[] }[]);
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
check(/quarter before twelve|quarter to twelve/.test(b3text("BV-015")) && Math.abs(toMin(KITCHEN_TIMES.pembrokeAsks) - toMin("11:45 P.M.")) <= 3, "Statements' “a quarter before twelve” matches the kitchen book");
check(!/kitchen[^.]*(cleared|not responsible|above suspicion)/i.test(b3all), "The kitchen is not cleared");

/* the glass and champagne sequence, in every relevant document */
const orders08 = JSON.stringify(applyCanonDeep(PROPRIETOR_GLASS_ORDER, DEFAULT_CANON));
const sequence: [string, string, RegExp[]][] = [
  ["BV-008", orders08, [/own glass/, /Proprietor's device/, /apart from the house glass/, /from the Kitchen/, /Principal Refreshment Bar/, /fresh bottle/, /himself/, /together/]],
  ["BV-014", b3text("BV-014"), [/glass of his own/, /Proprietor's device/, /kept apart/, /from the Kitchen/, /Principal Refreshment Bar/, /fresh bottle/, /filled the glass himself/, /together/, /not out of his hands/]],
  ["BV-015", b3text("BV-015"), [/glass of his own/, /engraved with his device/, /kept apart/, /went to the Kitchen and asked/, /brought it to me/, /Principal Refreshment Bar/, /fresh bottle/, /filled the Proprietor's glass/, /carried them myself/, /standing together/, /did not set the tray down or leave/, /do not know how the Proprietor came to be poisoned/]],
  ["BV-017", b3text("BV-017"), [/asked for Johnson's glass/, /device/, /not kept with the other glasses/, /Principal Refreshment Bar/, /saw to the Proprietor's glass himself/, /did not see every bottle or every glass/]],
];
for (const [code, text, needs] of sequence) {
  const missing = needs.filter((re) => !re.test(text));
  check(missing.length === 0, `${code} keeps the glass sequence`, missing.map(String).join(", "));
}
check(!/Mrs\.[^.]*(served|poured)[^.]*(separately|later|afterward)/i.test(b3all), "Eleanor is never served separately");
check(!/every bottle and|all the bottles|each bottle myself/i.test(b3text("BV-015")), "Pembroke does not claim to have handled every bottle or glass");
check(/Johnson's glass/.test(b3text("BV-015")) && /Johnson's glass/.test(b3text("BV-017")), "The household name “Johnson's glass” is used by the butler, the footman and the kitchen");

/* people */
const b3people = ["Arthur Pembroke", "Frederick Cole", "Alice Turner", "Richard Moore", "David Young", "William Harris"];
for (const n of b3people) check(staffSet.has(n) && b3all.includes(n), `Batch 03 names ${n}, a listed staff member`);
for (const [abbr, full] of [["W. Briggs", "Walter Briggs"], ["D. Young", "David Young"], ["C. Hill", "Charles Hill"], ["J. Clark", "Joseph Clark"], ["F. Cole", "Frederick Cole"], ["A. Turner", "Alice Turner"], ["A. Pembroke", "Arthur Pembroke"], ["W. Harris", "William Harris"]] as const)
  if (b3all.includes(abbr)) check(staffSet.has(full), `Initials ${abbr} belong to a listed staff member`);
check(/54 years/.test(b3text("BV-015")), "Pembroke is 54");
check(TEMPORARY_STAFF.find((t) => t.name === "William Harris")?.station === `${ROOMS.ballroom}, South` && /Ballroom, on the south side/.test(b3text("BV-018")), "Harris's own station matches BV-008 (Grand Ballroom, South)");
check(b3all.includes(EVENT.officer) && b3all.includes(EVENT.examiner) && b3all.includes(EVENT.reportNumber) && b3all.includes(EVENT.meCase), "Same officer, examiner, case and ME numbers as Batch 01");
const tokenDocs = BATCH_03.filter((d) => JSON.stringify(d.content).includes("{{industrialist}}")).map((d) => d.code);
check(tokenDocs.join() === "BV-014,BV-018", "The Industrialist is named (canon token) only in BV-014 and BV-018", tokenDocs.join(", "));
check(!/\{\{[^}]+\}\}/.test(b3all), "Every Batch 03 story-name token is resolvable");
check(!/Ashford/.test(b3text("BV-014") + b3text("BV-015") + b3text("BV-017") + b3text("BV-018") + b3text("BV-019")), "Ashford appears only in his own papers and the property list");
check(!/attend|present at|was there|among the guests/i.test(JSON.stringify(papers16[0])), "Ashford's papers do not restate his attendance");

/* the quarrel */
const harris = b3text("BV-018");
check(/could not make out what was said/.test(harris) && /do not know what the quarrel was about/.test(harris), "Harris does not claim to know what was said or what the quarrel was about");
check(/Proprietor's Office/.test(harris) && /raised his voice/.test(harris) && /looked very angry/.test(harris), "Harris reports raised voices in the office and an angry man leaving");
check(toMin("11:15 P.M.") < prog(/Toast/) && /between a quarter past and half past eleven/.test(harris), "The quarrel is placed before the toast");

/* rooms */
const b3rooms = new Set([...b3all.matchAll(roomish)].map((m) => m[1]));
const b3known = new Set([...known, "Police Headquarters", "Chief Inspector's Office"]);
const b3unknown = [...b3rooms].filter((r) => ![...b3known].some((kk) => kk.endsWith(r) || r.endsWith(kk)));
check(b3unknown.length === 0, "Every room named in Batch 03 exists on the floor plan", b3unknown.join(", "));

/* the poison and the medical findings */
const me = b3text("BV-019");
check((b3all.match(/vesper\w*/gi) ?? []).every((w) => w === "Vesperine"), "The poison is always spelled “Vesperine”");
check(/Vesperine was found in the stomach contents/.test(me), "The Medical Examiner finds Vesperine in post-mortem specimens");
check(/acute poisoning by Vesperine/.test(me), "Cause of death: acute poisoning by Vesperine");
check(/Vesperine was not found in the sample of wine/.test(me) && /does not show what the decedent's glass contained/.test(me), "The wine sample does not establish Vesperine and is inconclusive as to the glass");
check(/does not show how, or in what, the poison was taken/.test(me) && /no evidence as to the person/.test(me), "Method and responsibility are left open");
check(!/spectro|chromatograph|mass spec|blood level|mg\b|milligram|DNA|fingerprint/i.test(me), "No modern laboratory methods in the 1926 medical report");
check(/Vesperine/.test(me) && !/Vesperine/.test(b3all.replace(me, "")), "Vesperine is named only by the Medical Examiner");

/* the exhibits */
check(PROPERTY.map((p) => p.no).join() === "1,2,3,4,5,6,7,8,9,10,11,12", "The property register runs 1 … 12");
const prop = (n: number) => PROPERTY.find((p) => p.no === n)!;
check(/Proprietor's device/.test(prop(1).article) && /Bottle, champagne/.test(prop(2).article) && /remaining in No\. 2/.test(prop(3).article) && /Tray/.test(prop(4).article) && /Principal Refreshment Bar/.test(prop(4).from), "Exhibits 1–4: the glass, the bottle, the remaining wine, the tray from the principal bar");
const kb = (b3("BV-017").content.parts as { kind: string; folio?: string }[]).find((p) => p.kind === "kitchen-book")!;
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
check(/sample of the wine was delivered to the Medical Examiner on November 1/.test(b3text("BV-014")) && /On November 1 the police delivered a sealed bottle of wine/.test(me), "The wine sample's delivery date agrees (November 1)");

/* what must stay unresolved */
const b3forbidden: [RegExp, string][] = [
  [/\bcleared\b|exonerat|\binnocent\b|ruled out|eliminated|above suspicion/i, "anyone or anything cleared"],
  [/\bguilty\b|culprit|murderer|accomplice|mastermind|conspira|red herring|\bsuspect(s|ed)? (is|was)\b/i, "an accusation or solution language"],
  [/\bBanker\b|\bCassie\b|Castello|\bKit\b|Keeper of Records|massacre|betray|Whitlock|Harrow/i, "the 1924 story or the Banker"],
  [/Manchester|New Hampshire/i, "the old Manchester setting"],
  [/Ainsworth|Archer/i, "an unapproved surname"],
  [/chain of custody|evidence management|workflow|protocol|stakeholder|procurement|security clearance|participant|\buser\b|operations team/i, "modern terminology"],
  [/Margaret Bell|lady's maid|dressing room|clasp/i, "the necklace's later role"],
];
for (const [re, label] of b3forbidden) {
  const hit = b3all.match(re);
  check(!hit, `Batch 03 does not carry ${label}`, hit ? `“${hit[0]}”` : "");
}
const b3sentences = b3all.split(/(?<=[.!?])\s+|","/);
check(!b3sentences.some((x) => /necklace/i.test(x) && /poison|Vesperine|toxic/i.test(x)), "The necklace is never connected to the poisoning");
check(!b3sentences.some((x) => /\bmasks?\b/i.test(x) && /poison|Vesperine|toxic/i.test(x)), "The masks are never connected to the poisoning");
check(!/champagne[^.]*(was|confirmed)[^.]*poison/i.test(b3all), "Champagne is not stated to be poisoned");
check(!/bottle[^.]*(clean|harmless|free of)/i.test(b3all), "The bottle is not declared harmless");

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

console.log(`\nEvidence continuity check (Batches 01–03): ${passes.length} passed, ${failures.length} failed.\n`);
for (const f of failures) console.log(`  ✗ ${f}`);
if (process.argv.includes("--verbose")) for (const p of passes) console.log(`  ✓ ${p}`);
process.exit(failures.length ? 1 : 0);

function BATCH_02_TEXT() {
  return { HOUSE, HOUSE_BOOK, INVITATION, ARTICLE_MASSACRE, ARTICLE_DISAPPEARANCE, titles: BATCH_02.map((d) => d.title) };
}

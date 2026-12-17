/**
 * Batch 05 — closing the house, October 1924. Five player-facing artifacts, BV-029 … BV-033, that show the
 * original Black Veil (Batch 04) preparing to close under federal scrutiny: to disperse, to take new names, and
 * to meet once more, later, to be paid. Released with Restoration V ("Week Five" in the owner's brief).
 *
 *   BV-029  Bureau of Investigation memorandum, Boston field office, October 14, 1924
 *   BV-030  The Proprietress's memorandum on closing the house, October 18, 1924 (owner-approved text)
 *   BV-031  Private Agreement of Membership, October 20, 1924 (owner-approved text), signed by all twenty
 *   BV-032  Plan of the final gathering: a city plan of the harbor, with the place of payment marked, October 22, 1924
 *   BV-033  The Proprietress's master register of new names and destinations, October 24, 1924
 *
 * The owner's brief numbered these BV-014 … BV-018. Those codes belong to Batch 02, so they continue the sequence
 * at BV-029 (codes are never reused or renumbered).
 *
 * This file is the single source of the artifacts' wording. `scripts/batch-05/build.ts` typesets it into the
 * finished PDFs and images in db/evidence/batch-05/, and `npm run db:seed` loads those images as the artifacts'
 * files. Change the text here, then rebuild (`npm run evidence:build:05`).
 *
 * Player-facing only. These documents establish that the plan existed: closure, dispersal, new names, a payout at
 * a later gathering. Nothing here may carry who betrayed the plan, that the masquerade was staged, who survived or
 * was spared, the Banker's later identity (the Jeweler), Cassie's fate, the maid or the brother's part, or that
 * Johnson knew where the members would be. `npm run evidence:check` enforces that.
 *
 * Owner decisions (December 2026): the payment is made in a vault beneath Commonwealth Pier, at eleven o'clock
 * on the night of Saturday, November 29, 1924. Everything else invented here is listed in docs/OWNER-REVIEW.md,
 * and the register's story status (which lines are placeholders and which are held back) is in REGISTER below.
 */
import type { SeedEvidence } from "@/content/batch-01/documents";
import { HOUSE, ORIGINAL_MEMBERS } from "@/content/batch-04/documents";

/** Classification printed inside each artifact the house produced (the established form, as in Batches 01–04). */
export const CLASSIFICATION = {
  closure: "BLACK VEIL CONFIDENTIAL",
  agreement: "BLACK VEIL INTERNAL",
  plan: "BLACK VEIL HIGHLY CONFIDENTIAL",
  register: "BLACK VEIL HIGHLY CONFIDENTIAL",
} as const;

/** The final gathering: where and when the members are paid (owner decision, December 2026). */
export const GATHERING = {
  place: "Commonwealth Pier",
  where: "a vault beneath the pier shed, at its north end",
  date: "1924-11-29",
  dayDate: "Saturday, November 29, 1924",
  hour: "eleven o'clock in the evening",
} as const;

/* ═══════════════════════════════ BV-029 — Bureau of Investigation ═══════════════════════════════ */

/**
 * A field-office report to the Director, in the 1924 form: the Department of Justice's Bureau of Investigation
 * (the name "FBI" dates from 1935 and is never used). Liquor itself was the Prohibition Unit's business (Treasury);
 * the Bureau's interest is conspiracy and the money. The agents, informant and file number are fictional.
 */
export const BUREAU_MEMO = {
  department: "Department of Justice",
  bureau: "Bureau of Investigation",
  office: "Boston, Massachusetts",
  fileNo: "Boston File No. 61-118",
  date: "October 14, 1924",
  stamp: "CONFIDENTIAL",
  received: ["Received", "Oct 17 1924", "Bureau of Investigation", "Department of Justice"],
  addressee: "MEMORANDUM FOR THE DIRECTOR.",
  inRe: [
    "THE BLACK VEIL, 118 Northern Avenue, South Boston, Mass.;",
    "CASSIE CASTELLO, Proprietress, et al.",
    "Conspiracy to violate the National Prohibition Act; irregular transactions in currency.",
  ],
  paragraphs: [
    "Pursuant to Bureau letter of September 26, 1924, surveillance has been continued of the premises at 118 Northern Avenue, South Boston, a brick building a short distance beyond the Northern Avenue bridge, occupied since on or about March 1, 1924, by a private club known to its patrons as THE BLACK VEIL. The premises bear no sign. The person in charge is a Miss CASSIE CASTELLO, who is described as the proprietress and is believed to reside on the upper floor.",
    "Information furnished by Informant B-7, of known reliability, and by officers of the Coast Guard on duty in Boston Harbor, is to the effect that liquor brought from vessels lying beyond the one-hour limit fixed by the recent treaty is being run into the inner harbor at night by motor boat, and put ashore at wharves on the South Boston side in the vicinity of the Fort Point Channel and Northern Avenue, whence it is removed by truck. It is not established that the persons in charge of THE BLACK VEIL are parties to these landings. Agent has, however, observed cases delivered at the rear entrance of the premises after midnight on four occasions since September 30, from trucks bearing no name.",
    "Motor cars, a number of them driven by chauffeurs, arrive at the premises between nine o'clock and midnight on most evenings, and persons in evening dress are admitted at the front door after being recognized. It is stated that admission is by membership only; that the membership is limited to about twenty persons; and that these are drawn principally from the shipping, insurance, brokerage and banking houses of this city. A list of members has not been obtained. The registration numbers of cars observed are being traced through the Registry of Motor Vehicles.",
    "Discreet inquiry at two banks in the financial district discloses that large sums in currency have been withdrawn during the past three months from the accounts of persons believed to frequent the premises, and that drafts in round amounts have passed between these accounts, out of proportion to the ordinary business of the depositors. The purpose of these transactions has not been learned. The United States Attorney has been consulted as to subpoenas for the records of the accounts concerned.",
    "Informant states that the persons in charge of the premises are aware that inquiry is being made, and that they have of late become noticeably more guarded in their movements and in their conversation.",
    "It is recommended that surveillance be continued; that the information as to liquor be furnished to the Federal Prohibition Director for Massachusetts, for such action under search warrant as he may deem proper; and that upon receipt of the bank records the matter be presented to the United States Attorney with a view to proceedings before the Federal grand jury. It is believed that action can be taken within the next several weeks, at which time the names of all persons frequenting the premises should be disclosed.",
  ],
  close: "Respectfully,",
  signature: "L. D. Haskell",
  signer: "Special Agent in Charge.",
  reportedBy: "Surveillance by Special Agents R. M. Conant and T. J. Dwyer.",
  copies: "Copy: United States Attorney, Boston.",
  marginNote: "Expedite.",
} as const;

/* ═══════════════════════════════ BV-030 — closing the house (approved text) ═══════════════════════════════ */

/** Owner-approved wording, reproduced exactly. Typed on the house machine, signed by Cassie. */
export const CLOSURE_MEMO = {
  house: "THE BLACK VEIL",
  heading: "PRIVATE RECORDS — STRICTLY CONFIDENTIAL",
  date: "October 18, 1924",
  subject: "Closure of the Establishment and Dispersal of Membership",
  paragraphs: [
    "The present circumstances make it increasingly clear that the establishment cannot continue to operate in its current form.",
    "The attention now being directed toward our affairs presents a danger to the members, their families, and the interests which have been maintained under this roof.",
    "It is therefore my recommendation that the establishment be closed and that the membership disperse according to the arrangements already discussed.",
    "This is not to be treated as an abandonment of our agreements or obligations to one another.",
    "Each member is to be provided with the necessary means to continue elsewhere, under circumstances which will permit a fresh beginning and prevent further attention from being drawn to the affairs of this house.",
    "No member is to disclose the arrangements to persons outside the circle.",
    "The final departure instructions, including the place at which members are to assemble and receive their remaining funds, shall be communicated separately.",
    "Until that time, all records are to remain secured and all preparations are to proceed without unnecessary discussion.",
  ],
  signature: HOUSE.proprietress,
  signer: "Proprietress",
  classification: CLASSIFICATION.closure,
  /** Her pencilled note at the foot, in her own hand: the memorandum was read to the members two days later. */
  annotation: "Read to the members, Oct. 20. — C.",
} as const;

/* ═══════════════════════════════ BV-031 — the agreement (approved text) ═══════════════════════════════ */

/** Owner-approved wording, reproduced exactly. Engrossed on one sheet; signed below by all twenty members. */
export const AGREEMENT = {
  house: "THE BLACK VEIL",
  title: "Private Agreement of Membership",
  date: "October 20, 1924",
  preamble: "In view of the circumstances presently affecting the establishment and its membership, the undersigned acknowledge and agree to the following terms.",
  articles: [
    ["First.", "The establishment known as The Black Veil shall cease its present operations, and its membership shall disperse in accordance with the arrangements prepared by the Proprietress."],
    ["Second.", "Each member shall assume a new name and identity for the purpose of establishing a separate life beyond the present circle."],
    ["Third.", "No member shall disclose the identity, destination, or arrangements of another member except where specifically instructed to do so by the Proprietress."],
    ["Fourth.", "Each member shall be entitled to the financial provision agreed upon as part of the dissolution of the establishment."],
    ["Fifth.", "Members shall depart according to their individual instructions and shall not attempt to reunite until such time as further notice is received."],
    ["Sixth.", "The place and date of the final gathering, at which the remaining funds shall be distributed, shall be disclosed to the membership at a later time."],
  ] as [string, string][],
  closing: "The undersigned acknowledge that these arrangements are intended to preserve the interests and security of those involved and that the successful completion of the undertaking depends upon the discretion of every member.",
  signedLine: "Signed: Members of the Original Black Veil",
  classification: CLASSIFICATION.agreement,
} as const;

/**
 * How each of the twenty signed, by register number (BV-010). Every member signs his name as the register gives
 * it, without the courtesy titles. Johnson signs his first name only, as the register gives it: his surname is
 * still under owner review (src/content/canon.ts). Each hand is drawn by scripts/batch-05/hand.ts in the writer's hand from scripts/batch-05/writers.ts.
 */
export const SIGNED_AS: Record<number, string> = Object.fromEntries(
  ORIGINAL_MEMBERS.map((m) => [m.no, m.name.replace(/^(Mrs\.|Dr\.|Mr\.)\s+/, "")]),
);

/* ═══════════════════════════════ BV-032 — the plan of the final gathering ═══════════════════════════════ */

/**
 * A printed city plan of the inner harbor and the South Boston waterfront, drawn in the manner of Boston's
 * printed maps of the period (a fictional publisher's sheet, corrected to 1923), with the Proprietress's
 * annotations in ink: her route on foot from the South Station over the Northern Avenue bridge to the pier, a
 * ring at the north end of the Commonwealth Pier shed, the same ring on the plan's enlarged inset of the pier,
 * and the date, the hour and the conditions written in the open water of the harbor. It is her own master; the
 * members were to receive their notices by hand later (Agreement, Sixth). Drawn by scripts/batch-05/map.ts.
 */
export const PLAN = {
  printed: {
    title: "Plan of the Inner Harbor",
    subtitle: "and South Boston Waterfront",
    city: "City of Boston",
    note: "Compiled from the surveys of the Harbor and Land Commissioners, with corrections to 1923",
    publisher: "Dwight & Ober, Map Publishers, 30 Cornhill, Boston",
    scale: "Scale of Feet",
  },
  heading: "The final gathering",
  marks: {
    place: "V.",
    pier: "Commonwealth Pier",
    placeNote: "below — north end of the shed",
  },
  instructions: [
    "Saturday, the 29th of November, 1924,",
    `at ${GATHERING.hour}.`,
    "Each to come singly, on foot, by Northern Avenue, to the small door by the freight gates at the pier head, and show his card.",
    "Taken below; paid in currency the sum assigned to him.",
    "No motor cars. No companions. Nothing written down.",
    "Notices by hand when the time comes — not before.",
  ],
  initials: "C. C.",
  key: "V. — the vault.",
  classification: CLASSIFICATION.plan,
} as const;

/* ═══════════════════════════════ BV-033 — the master register ═══════════════════════════════ */

/**
 * Story status of each line, for the story team only. It is never printed on the participant image; the build
 * also writes a highlighted review proof to docs/review/ (not served).
 *   provisional  a placeholder name and destination, plausible, not canon: confirm or replace before release
 *   reserved     a placeholder for a member the later story depends on: the story team must decide this line
 *   withheld     printed under water damage, unreadable by design (nothing true is under it); decide what a
 *                later batch reveals
 */
export type StoryStatus = "provisional" | "reserved" | "withheld";

export type RegisterLine = {
  no: number;
  assumed: string;
  destination: string;
  instructions: string;
  story: StoryStatus;
  storyNote?: string;
};

/**
 * Nos. 2–20 of the Register of Members (the Proprietress keeps the register and is not entered in it). Nos. 6–9
 * lie under a water stain: their new names and destinations cannot be read. Their instructions can.
 */
export const REGISTER_LINES: RegisterLine[] = [
  { no: 2, assumed: "Henry Ladd", destination: "Philadelphia", instructions: "Night boat to New York on the evening named in his notice; on by the Pennsylvania road. Letters at the General Post Office.", story: "reserved", storyNote: "Johnson. The later story turns on what he knew; decide his line." },
  { no: 3, assumed: "Lucius Fenn", destination: "Havana", instructions: "By rail to Key West and the steamer across. To give out that he buys tobacco. Letters at the cable office.", story: "provisional" },
  { no: 4, assumed: "Martin Sewall", destination: "New York", instructions: "To take an office in a new name and practise no law for a year. Letters to a box at the Grand Central post office.", story: "reserved", storyNote: "Edmund Vale attends in 1926 under an assumed identity; this name may need to be that one." },
  { no: 5, assumed: "Mrs. Ada Tolland", destination: "Toronto", instructions: "By the evening train to Buffalo, and on across the river. A furnished flat near the university; lately widowed. Letters at the post office.", story: "provisional" },
  { no: 6, assumed: "", destination: "", instructions: "To travel alone, by the route given him, and to wait under the new name for word.", story: "withheld", storyNote: "Hollis Ware. Under the stain with Nos. 7–9." },
  { no: 7, assumed: "", destination: "", instructions: "To travel alone, by the route given him, and to wait under the new name for word.", story: "withheld", storyNote: "The Banker. His new name must not be given in this batch; it lies under the stain." },
  { no: 8, assumed: "", destination: "", instructions: "To leave a day apart from No. 7, and not by the same road.", story: "withheld", storyNote: "The Banker's brother." },
  { no: 9, assumed: "", destination: "", instructions: "To close his practice on account of his health, and to go by the route given him.", story: "withheld", storyNote: "Dr. Wendell Hoyt." },
  { no: 10, assumed: "Conrad Rossiter", destination: "Chicago", instructions: "Lake Shore Limited on the day named. Rooms at a residential hotel on the North Side; no employment until word comes.", story: "reserved", storyNote: "Kit Kessler. His part in the later story is not settled; confirm his line." },
  { no: 11, assumed: "James Corrigan", destination: "Baltimore", instructions: "By the Merchants & Miners steamer from the Boston pier. Lodgings near the harbor; to keep from the waterfront trade.", story: "provisional" },
  { no: 12, assumed: "Nathan Ross", destination: "Halifax", instructions: "Yarmouth boat, then the railway. To give out that he is in fish. Letters at the post office.", story: "provisional" },
  { no: 13, assumed: "Clement Haines", destination: "New Orleans", instructions: "By rail through Washington. A house in the Garden District, taken by the month. Letters at the Hotel Roosevelt.", story: "reserved", storyNote: "Charles Whitlock appears under his own name in 1926 (Batch 03). Decide what became of this line." },
  { no: 14, assumed: "Silas Holbrook", destination: "Portland, Maine", instructions: "By the Eastern Steamship boat. To winter in the country beyond the city; letters at the Portland post office.", story: "provisional" },
  { no: 15, assumed: "Oliver Amory", destination: "San Francisco", instructions: "To Chicago with No. 10, but not in his company; on by the Overland Limited. Letters at the Palace Hotel.", story: "provisional" },
  { no: 16, assumed: "Howard Tarbell", destination: "Cleveland", instructions: "By the Lake Shore Limited, a week after No. 10. To take a position in a machine shop under the new name.", story: "provisional" },
  { no: 17, assumed: "Philip Dorr", destination: "London", instructions: "From New York by the first sailing after his notice. Rooms in Bloomsbury; letters at the American Express, Haymarket.", story: "provisional" },
  { no: 18, assumed: "Thomas Wilde", destination: "St. Louis", instructions: "By rail through Albany. To deal in hides in a small way, or not at all. Letters at Union Station.", story: "provisional" },
  { no: 19, assumed: "Edwin Faxon", destination: "Los Angeles", instructions: "By the southern route, by way of New Orleans. Hotel employment if any is wanted; letters at the Alexandria.", story: "provisional" },
  { no: 20, assumed: "Daniel Fisk", destination: "Denver", instructions: "By rail through Chicago, three days after No. 15. To keep a livery or a garage. Letters at the post office.", story: "provisional" },
];

export const REGISTER = {
  title: "Register of New Names and Destinations",
  heading: "Master copy — kept by the Proprietress",
  custody: [
    "This is the only full copy. It does not leave my keeping and is not to be copied.",
    "Each member has been given his own line, and no other.",
  ],
  columns: ["No.", "Member", "To be known as", "Destination", "Instructions"],
  closed: "Entered and closed, October 24, 1924.",
  initials: "C. C.",
  classification: CLASSIFICATION.register,
  lines: REGISTER_LINES,
} as const;

/** Name of a register line's member, from the Register of Members (BV-010). */
export function memberName(no: number) {
  return ORIGINAL_MEMBERS.find((m) => m.no === no)!.name;
}

/** The five artifacts as archive entries. Each is shown from its finished image (db/evidence/batch-05). */
export const BATCH_05: SeedEvidence[] = [
  {
    code: "BV-029",
    title: "Bureau of Investigation Memorandum: 118 Northern Avenue",
    docType: "Memorandum",
    renderer: "asset",
    preparedDate: "1924-10-14",
    classification: null,
    content: { file: "bv-029.jpg", pdf: "bv-029.pdf", pages: 2 },
  },
  {
    code: "BV-030",
    title: "The Proprietress's Memorandum on Closing the House",
    docType: "Memorandum",
    renderer: "asset",
    preparedDate: "1924-10-18",
    classification: CLASSIFICATION.closure,
    content: { file: "bv-030.jpg", pdf: "bv-030.pdf", pages: 1 },
  },
  {
    code: "BV-031",
    title: "Private Agreement of Membership",
    docType: "Agreement",
    renderer: "asset",
    preparedDate: "1924-10-20",
    classification: CLASSIFICATION.agreement,
    content: { file: "bv-031.jpg", pdf: "bv-031.pdf", pages: 1 },
  },
  {
    code: "BV-032",
    title: "Plan of the Final Gathering",
    docType: "Map",
    renderer: "asset",
    preparedDate: "1924-10-22",
    classification: CLASSIFICATION.plan,
    content: { file: "bv-032.jpg", pdf: "bv-032.pdf", pages: 1 },
  },
  {
    code: "BV-033",
    title: "Master Register of New Names and Destinations",
    docType: "Register",
    renderer: "asset",
    preparedDate: "1924-10-24",
    classification: CLASSIFICATION.register,
    content: { file: "bv-033.jpg", pdf: "bv-033.pdf", pages: 1 },
  },
];

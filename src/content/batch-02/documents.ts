/**
 * Batch 02 — the supplemental investigation, November 2–4, 1926. Seven player-facing artifacts, BV-014 …
 * BV-020, that follow the first murder packet (Batch 01). They widen the inquiry — Johnson's own glass, the
 * bottle, the champagne service, the kitchen, the outside commissions, a quarrel in the Proprietor's Office —
 * and confirm the poison. They solve nothing.
 *
 * First built as Batch 03; promoted to Batch 02 when the 1924 collection (BV-010 … BV-013) was moved later in
 * the sequence (it is now Batch 04, src/content/batch-04). Codes and wording unchanged.
 *
 * This file is seed data, rendered as HTML by src/components/documents/renderers.tsx (text stays selectable
 * and the story-name tokens below are filled in at display time, as for Batch 01).
 *
 * Tokens: {{victim}}, {{wife}}, {{surname}}, {{victimFirst}}, {{wifeFirst}} and {{industrialist}} come from
 * the story canon (src/content/canon.ts; Admin → Settings → Story names).
 *
 * Player-facing only. Nothing here may clear or accuse Pembroke or the kitchen, say how the poison was
 * given, connect the necklace or the masks to the death, say what the office quarrel was about, or carry the
 * 1924 story. `npm run evidence:check` enforces that and cross-checks names, times, amounts and exhibits.
 */
import { EVENT, type SeedEvidence } from "@/content/batch-01/documents";
import { ROOMS } from "@/content/batch-01/floor-plan";

/** Amounts shared by BV-007, BV-016 and the continuity check. */
export const COMMISSIONS = {
  necklace: { price: 1850, maker: "Ashford & Company" },
  masks: { count: 100, each: 7.2, total: 720, maker: "Vincent Moreau" },
} as const;

/** Exact times in the kitchen book (BV-017). Statements give the same moments in round terms. */
export const KITCHEN_TIMES = {
  pembrokeAsks: "11:46 P.M.",
  glassSupplied: "11:48 P.M.",
  coleTray: "11:49 P.M.",
  wordOfIllness: "12:04 A.M.",
} as const;

const CASE = `Case No. ${EVENT.reportNumber}`;
const DETECTIVE = `${EVENT.officer}, Detective`;

/** One part of a multi-sheet artifact (BV-016, BV-017). */
export type PaperPart = { kind: string; label: string } & Record<string, unknown>;

/* ───────────────────────────── BV-015, BV-017A, BV-018 statements ───────────────────────────── */

const PEMBROKE_STATEMENT = {
  kind: "statement",
  label: "Statement",
  heading: "Statement of Arthur Pembroke",
  caseNo: CASE,
  particulars: [
    ["Age", "54 years"],
    ["Occupation", "Butler, The Black Veil, 118 Northern Avenue"],
    ["Taken at", "118 Northern Avenue, in the Butler's Office"],
    ["Date", "November 2, 1926, 10:40 A.M."],
    ["Taken by", DETECTIVE],
  ],
  paragraphs: [
    "My name is Arthur Pembroke. I am butler to the household. On the night of October 31 I had the direction of the household servants and of the men hired for the evening, and the oversight of all the refreshment service.",
    "The Proprietor has a champagne glass of his own. It is engraved with his device and is not one of the house glasses. It is kept apart from them and nobody else drinks from it. Below stairs it is called Johnson's glass. It has always been my custom to serve him in it myself.",
    "At about a quarter before twelve I went to the Kitchen and asked for the Proprietor's glass. Alice Turner, the kitchen maid, brought it to me. It was his glass, with the device on it, and it appeared to me to be in order. Frederick Cole was at the Kitchen door at the time.",
    `I carried the glass through the ${ROOMS.pantry} to the ${ROOMS.principalBar}. Richard Moore and David Young were working at the bar. I took a fresh bottle of champagne, opened it myself, and filled the Proprietor's glass, and a house glass for Mrs. {{surname}} from the same bottle. I put the two glasses on a small tray and carried them myself to the Proprietor and Mrs. {{surname}}, who were standing together in the ${ROOMS.ballroom}, and served them both. This was a few minutes before twelve.`,
    "I did not set the tray down or leave the glasses between the time I filled them and the time I served them, and nobody else handled them in that time.",
    "I left the bottle on the bar when I took the tray. I do not know who poured from it after that. On the morning of November 1 I pointed it out to the officers as the bottle I had opened.",
    "The rest of the champagne for the toast was served by Frederick Cole and the hired men according to my orders. I did not pour or carry any other glass for the toast, and I cannot say who handled each bottle or glass in the rooms.",
    "I do not know how the Proprietor came to be poisoned.",
  ],
  attestation: "I have read the above statement, consisting of one page, and it is true.",
  signature: "Arthur Pembroke",
  witness: EVENT.officer,
  witnessTitle: "Detective",
} as const;

const COLE_STATEMENT = {
  kind: "statement",
  label: "Statement of Frederick Cole",
  heading: "Statement of Frederick Cole",
  caseNo: CASE,
  particulars: [
    ["Age", "26 years"],
    ["Occupation", "Footman, The Black Veil, 118 Northern Avenue"],
    ["Taken at", "118 Northern Avenue"],
    ["Date", "November 3, 1926, 11:15 A.M."],
    ["Taken by", DETECTIVE],
  ],
  paragraphs: [
    "I am footman in the household. On the night of October 31 I was on the general champagne service. Mr. Pembroke had charge of all the service that evening and I took my orders from him.",
    "A little before a quarter to twelve I went down to the Kitchen door for a tray of clean glasses for the Grand Ballroom. While I was waiting there Mr. Pembroke came in and asked for Johnson's glass. That is the Proprietor's own glass, with his device cut on it. It is not kept with the other glasses and nobody uses it but him. Alice Turner went and got it and gave it to Mr. Pembroke. I saw it in his hand and I knew it.",
    `Mr. Pembroke went out with it through the ${ROOMS.pantry}, toward the ${ROOMS.principalBar}. Then I got my tray and took it up to the ${ROOMS.ballroom}.`,
    "A few minutes before twelve I saw Mr. Pembroke cross the Ballroom with a small tray with two glasses on it and serve the Proprietor and Mrs. {{surname}}, who were together. I was over on the other side of the room and did not see anything more than that.",
    "Mr. Pembroke always saw to the Proprietor's glass himself. I never poured it or carried it, that night or any other time.",
    "The champagne for the company was served from both bars by the bar men, and by the rest of us going round with trays. I was back and forth all evening. I did not see every bottle or every glass, and I could not say who handled any one bottle.",
  ],
  attestation: "I have read the above statement and it is true.",
  signature: "Frederick Cole",
  witness: EVENT.officer,
  witnessTitle: "Detective",
} as const;

const HARRIS_STATEMENT = {
  kind: "statement",
  label: "Statement",
  heading: "Statement of William Harris",
  caseNo: CASE,
  particulars: [
    ["Age", "31 years"],
    ["Occupation", "Waiter; residing in South Boston"],
    ["Taken at", "Police Headquarters"],
    ["Date", "November 3, 1926, 3:30 P.M."],
    ["Taken by", DETECTIVE],
  ],
  paragraphs: [
    `I am a waiter by trade. I was hired for the evening of October 31 at The Black Veil and was put on as a server in the ${ROOMS.ballroom}, on the south side.`,
    `Some time between a quarter past and half past eleven I went out of the Ballroom into the ${ROOMS.mainCorridor}, to go to the ${ROOMS.pantry} for clean glasses. When I came near the door of the ${ROOMS.office} I heard two men inside talking loud. One of them was the Proprietor. I knew his voice because he spoke to the hired men in the ${ROOMS.serviceHall} before the guests came. The other voice I did not know.`,
    "They were both angry. They were not shouting all the time, but they were going at each other hard, and twice the other man raised his voice very loud. The door was shut. I could not make out what was said and I did not hear any names.",
    `I went on slow toward the Pantry. Before I got to the end of the corridor the office door opened and a gentleman came out quick, with his mask in his hand. His face was red and he looked very angry. He went off the other way, toward the ${ROOMS.grandHall}, and did not look at me. I did not see the Proprietor come out.`,
    "I did not know the gentleman. I saw him again in the Ballroom after the Proprietor was taken ill, and when the officers were taking the names of the guests I showed him to Detective Callahan. The detective told me afterward that the gentleman's name is {{industrialist}}.",
    "I do not know what the quarrel was about.",
  ],
  attestation: "I have read the above statement and it is true.",
  signature: "William Harris",
  witness: EVENT.officer,
  witnessTitle: "Detective",
} as const;

/* ───────────────────────────── BV-017B kitchen book ───────────────────────────── */

export const KITCHEN_BOOK_ENTRIES = [
  { time: "6:15 P.M.", entry: "Dining Room glass & silver sent through to Mr. Pembroke's men.", initials: "A.T." },
  { time: "7:40 P.M.", entry: "Dinner ready for service.", initials: "W.B." },
  { time: "8:02 P.M.", entry: "Dinner served. First course up.", initials: "W.B." },
  { time: "9:24 P.M.", entry: "Last course up. Dining Room clearing.", initials: "W.B." },
  { time: "10:30 P.M.", entry: "Began refreshments for Evening Reception: sandwiches, cakes, ices.", initials: "W.B." },
  { time: "11:05 P.M.", entry: "Champagne glasses, 6 doz., to Prin. Bar, for D. Young.", initials: "A.T." },
  { time: "11:12 P.M.", entry: "Champagne glasses, 4 doz., to Sec. Station, for C. Hill.", initials: "A.T." },
  { time: "11:25 P.M.", entry: "Refreshments up for Evening Reception.", initials: "W.B." },
  { time: "11:38 P.M.", entry: `Champagne glasses, 3 doz., to J. Clark, for ${ROOMS.ballroom}.`, initials: "A.T." },
  { time: KITCHEN_TIMES.pembrokeAsks, entry: "Mr. Pembroke in Kitchen for Johnson's glass.", initials: "W.B." },
  { time: KITCHEN_TIMES.glassSupplied, entry: "Johnson's glass given to Mr. Pembroke, empty, by A. Turner. For Prin. Bar.", initials: "W.B." },
  { time: KITCHEN_TIMES.coleTray, entry: "Clean glasses, 1 tray, to F. Cole.", initials: "A.T." },
  { time: KITCHEN_TIMES.wordOfIllness, entry: "Word come down Proprietor taken ill in Ballroom. Kitchen to keep below.", initials: "W.B." },
] as const;

const KITCHEN_BOOK = {
  kind: "kitchen-book",
  label: "Kitchen Book",
  title: "Kitchen Book",
  date: "Sunday, Oct. 31st, 1926",
  columns: ["Time", "", "Init."],
  entries: KITCHEN_BOOK_ENTRIES,
  folio: "47",
} as const;

/* ───────────────────────────── BV-016 commercial papers ───────────────────────────── */

const ASHFORD_BILL = {
  kind: "bill",
  label: "Ashford & Company — bill",
  style: "jeweler",
  firm: "Ashford & Company",
  trade: ["Jewelers & Silversmiths", "Diamonds · Pearls · Platinum Work"],
  address: "46 Winter Street, Boston",
  billNo: "No. 2117",
  date: "October 29, 1926",
  to: ["Mr. {{victim}}", "118 Northern Avenue, City"],
  terms: "Terms: Net Cash",
  lines: [
    { date: "Aug. 23", text: "Commission accepted: for Mrs. {{wife}}, to be worn October 31." },
    {
      date: "Oct. 29",
      text: "To one necklace, platinum, set with diamonds, made to special order after design submitted and approved. Delivered by hand.",
      amount: COMMISSIONS.necklace.price,
    },
  ],
  total: COMMISSIONS.necklace.price,
  receipt: { stamp: "PAID", date: "OCT 30 1926", firm: "ASHFORD & CO.", initials: "R.A." },
} as const;

const MOREAU_BILL = {
  kind: "bill",
  label: "Vincent Moreau — bill",
  style: "maker",
  firm: "Vincent Moreau",
  trade: ["Masks & Theatrical Properties", "Costumes Designed for Private Entertainments"],
  address: "9 Boylston Place, Boston",
  billNo: "No. 412",
  date: "October 27, 1926",
  to: ["The Black Veil", "118 Northern Avenue, City"],
  terms: "Terms: Cash on Delivery",
  lines: [
    {
      date: "Sept. 20",
      text: `Commission: One hundred (${COMMISSIONS.masks.count}) masquerade masks, for the whole company expected October 31. Each designed and made by hand to its own pattern; silk velvet and satin, lined; ornamented with beads, gold braid and plumes, as per designs submitted.`,
    },
    {
      date: "Oct. 27",
      text: `Delivered complete, ${COMMISSIONS.masks.count} masks @ ${COMMISSIONS.masks.each.toFixed(2)}`,
      amount: COMMISSIONS.masks.total,
    },
  ],
  total: COMMISSIONS.masks.total,
  receipt: { written: "Received payment, Oct. 28, 1926.", signature: "V. Moreau" },
} as const;

/** House cash book, Masquerade account: the first folio, which runs to October 31. */
export const CASH_BOOK_LINES = [
  { date: "Oct. 28", particulars: `V. Moreau — masks, ${COMMISSIONS.masks.count}, per bill of Oct. 27`, account: "House", amount: COMMISSIONS.masks.total },
  { date: "Oct. 30", particulars: "Ashford & Co. — necklace for Mrs. {{surname}}, per bill of Oct. 29", account: "Proprietor (private)", amount: COMMISSIONS.necklace.price },
  { date: "Oct. 31", particulars: "A. Fontaine — orchestra", account: "House", amount: 125 },
  { date: "Oct. 31", particulars: "C. Whitcomb — flowers & decorations", account: "House", amount: 110 },
  { date: "Oct. 31", particulars: "H. Foster — photographs", account: "House", amount: 65 },
  { date: "Oct. 31", particulars: "J. Carver — piano", account: "House", amount: 35 },
] as const;

const CASH_BOOK = {
  kind: "cash-book",
  label: "House cash book — Masquerade account",
  house: "The Black Veil",
  title: "Masquerade — October 31, 1926",
  columns: ["Date", "Paid to", "Account", "Amount"],
  lines: CASH_BOOK_LINES,
  carriedForward: CASH_BOOK_LINES.reduce((s, l) => s + l.amount, 0),
  folio: "12",
} as const;

/* ───────────────────────────── BV-020 property register ───────────────────────────── */

export const PROPERTY = [
  {
    no: 1,
    date: "Nov. 1",
    article: "Champagne glass, saucer shape, engraved on the bowl with the Proprietor's device (monogram B V over a fan; see sketch). Unbroken. Empty.",
    from: `${ROOMS.ballroom}, the premises. Taken by Det. Callahan.`,
    disposition: "Held",
    sketch: true,
  },
  {
    no: 2,
    date: "Nov. 1",
    article: "Bottle, champagne, French label, opened. Identified by A. Pembroke as the bottle he opened for the Proprietor's glass.",
    from: `${ROOMS.principalBar}.`,
    disposition: "Held",
  },
  {
    no: 3,
    date: "Nov. 1",
    article: "Wine remaining in No. 2, about 6 oz., poured off into a clean pint bottle and sealed.",
    from: "From No. 2.",
    disposition: "Sample to Med. Ex., Nov. 1. Remainder held.",
  },
  {
    no: 4,
    date: "Nov. 1",
    article: "Tray, small, round, plated. Stated by A. Pembroke to be the tray he used.",
    from: `${ROOMS.principalBar}.`,
    disposition: "Held",
  },
  {
    no: 5,
    date: "Nov. 2",
    article: "Kitchen book of the household, folio 47 (Oct. 31, 1926).",
    from: "W. Briggs, Head Cook.",
    disposition: "Held",
  },
  {
    no: 6,
    date: "Nov. 1",
    article: "Butler's Office: Masquerade Staff and Service Orders, Oct. 31 (typed, 1 sheet).",
    from: "A. Pembroke.",
    disposition: "Held",
  },
  {
    no: 7,
    date: "Nov. 1",
    article: "Guest and Membership Registry, Masquerade of Oct. 31 (bound, 5 folios).",
    from: "The premises.",
    disposition: "Held",
  },
  {
    no: 8,
    date: "Nov. 2",
    article: "Register of Special Engagements, Oct. 31 (1 sheet).",
    from: "The premises.",
    disposition: "Held",
  },
  {
    no: 9,
    date: "Nov. 2",
    article: "Bill of Ashford & Company, No. 2117, Oct. 29, 1926, receipted; with folio 12 of the house cash book.",
    from: "House accounts, Proprietor's Office.",
    disposition: "Held",
  },
  {
    no: 10,
    date: "Nov. 2",
    article: "Bill of Vincent Moreau, No. 412, Oct. 27, 1926 (masks), receipted.",
    from: "House accounts, Proprietor's Office.",
    disposition: "Held",
  },
  {
    no: 11,
    date: "Nov. 2–3",
    article: "Statements of A. Pembroke (Nov. 2), F. Cole (Nov. 3), W. Harris (Nov. 3).",
    from: "Taken by Det. Callahan.",
    disposition: "With case papers",
  },
  {
    no: 12,
    date: "Nov. 4",
    article: `Supplementary report of the Medical Examiner, ${EVENT.meCase}.`,
    from: `${EVENT.examiner}.`,
    disposition: "With case papers",
  },
] as const;

/* ───────────────────────────── The seven artifacts ───────────────────────────── */

export const BATCH_02: SeedEvidence[] = [
  {
    code: "BV-014",
    title: "Supplemental Police Investigation Report",
    docType: "Report",
    renderer: "police-letter",
    preparedDate: "1926-11-02",
    classification: null,
    content: {
      department: "Boston Police Department",
      office: "Police Headquarters",
      caseNo: CASE,
      date: "Boston, November 2, 1926.",
      to: "To the Chief Inspector.",
      subject: `Subject: Death of {{victim}}, ${EVENT.venue}, 118 Northern Avenue. Supplementary report.`,
      salutation: "Sir:—",
      paragraphs: [
        "Referring to my report of November 1, I respectfully report as follows.",
        "The Medical Examiner has made an autopsy and retained specimens for chemical analysis. His report has not been received. The inquiry is being continued on the ground that death may have been caused by poison.",
        "The deceased drank the toast from a glass of his own, engraved with the Proprietor's device. It is not one of the house glasses, is kept apart from them, and is used by no one else. This glass was taken in charge at the premises on the morning of November 1 and is held at Headquarters. Inquiry is being made as to where it was kept, who had charge of it, and who handled it on the evening of October 31.",
        `Arthur Pembroke, butler, states that at about a quarter before twelve he obtained this glass from the Kitchen, took it to the ${ROOMS.principalBar}, opened a fresh bottle of champagne, filled the glass himself, and carried it to the deceased, serving the deceased and Mrs. {{surname}} together. He states that the glass was not out of his hands between the time he filled it and the time he served it. He has identified the bottle he used. The bottle and the wine remaining in it were taken in charge, and a sample of the wine was delivered to the Medical Examiner on November 1. Statement of Pembroke attached.`,
        `The general service of champagne was carried on from the ${ROOMS.principalBar} and the ${ROOMS.secondaryStation} by Frederick Cole, footman, and temporary men hired for the evening, under the direction of the butler. A list of these men has been obtained. The household staff, and as many of the temporary men as can be found, will be seen. The kitchen book for October 31 has been taken.`,
        "The bills and accounts of the house for the evening, including those of the persons specially engaged, are being obtained.",
        `William Harris, a temporary server, informed the undersigned on November 1 that some time before the toast he heard a heated dispute between the deceased and another man in the ${ROOMS.office}, and he pointed out a member of the company, {{industrialist}}, as the man he saw leave the office. Harris will be seen again and a full statement taken. {{industrialist}} will be seen.`,
        "Inquiry continuing.",
      ],
      closing: "Respectfully,",
      signature: EVENT.officer,
      signatureTitle: "Detective",
      stamp: ["Received", "Nov 2 1926", "Chief Inspector's Office"],
      annotation: "Harris & Cole — stmts. 11/3",
    },
  },
  {
    code: "BV-015",
    title: "Statement of Arthur Pembroke, Butler",
    docType: "Statement",
    renderer: "statement",
    preparedDate: "1926-11-02",
    classification: null,
    content: PEMBROKE_STATEMENT as unknown as Record<string, unknown>,
  },
  {
    code: "BV-016",
    title: "Ashford & Company: Commissions and Event Account",
    docType: "Accounts",
    renderer: "papers",
    preparedDate: "1926-10-30",
    classification: null,
    content: { parts: [ASHFORD_BILL, MOREAU_BILL, CASH_BOOK] },
  },
  {
    code: "BV-017",
    title: "Statement of Frederick Cole and Kitchen Service Book",
    docType: "Statement",
    renderer: "papers",
    preparedDate: "1926-11-03",
    classification: null,
    content: { parts: [COLE_STATEMENT, KITCHEN_BOOK] },
  },
  {
    code: "BV-018",
    title: "Statement of William Harris Concerning an Altercation",
    docType: "Statement",
    renderer: "statement",
    preparedDate: "1926-11-03",
    classification: null,
    content: HARRIS_STATEMENT as unknown as Record<string, unknown>,
  },
  {
    code: "BV-019",
    title: "Supplemental Medical Examiner's Report",
    docType: "Report",
    renderer: "medical-report",
    preparedDate: "1926-11-04",
    classification: null,
    content: {
      letterhead: ["Commonwealth of Massachusetts", "Office of the Medical Examiner", "Suffolk County"],
      heading: "Supplementary Report",
      fields: [
        ["Case No.", EVENT.meCase],
        ["Decedent", "{{victim}}"],
        ["Date of Death", EVENT.incidentDate],
        ["Autopsy", `${EVENT.incidentDate}, on the written authority of the District Attorney`],
        ["Report", "November 4, 1926"],
        ["Examiner", EVENT.examiner],
      ],
      sections: [
        {
          heading: "Autopsy",
          text: "The body is that of a well-nourished man. There is no wound or mark of violence. The brain and its membranes are congested. The lungs are congested and edematous. The heart shows no disease. The stomach holds about four ounces of fluid with an odor of wine; its lining is reddened. The liver and kidneys are congested. No natural disease was found sufficient to account for death.",
        },
        {
          heading: "Specimens",
          text: "The stomach and its contents, portions of the liver and kidneys, and blood were placed in clean glass jars, sealed, and delivered to the chemist for analysis. On November 1 the police delivered a sealed bottle of wine, stated to be from the bottle from which the decedent's glass was filled. A sample was taken from it for analysis.",
        },
        {
          heading: "Chemical Analysis",
          text: "The chemist reports that Vesperine was found in the stomach contents and in the liver, in quantity sufficient to cause death. Vesperine was not found in the sample of wine. That result applies only to the wine submitted. It does not show what the decedent's glass contained when he drank from it.",
        },
        {
          heading: "Opinion",
          text: "Cause of death: acute poisoning by Vesperine. The examination does not show how, or in what, the poison was taken, and affords no evidence as to the person by whom it was given. Those questions are for the police.",
        },
      ],
      footnote: "Copies to the District Attorney, Suffolk County, and to Police Headquarters.",
      signature: EVENT.examiner,
      signatureTitle: "Medical Examiner",
    },
  },
  {
    code: "BV-020",
    title: "Police Property and Evidence Inventory",
    docType: "Inventory",
    renderer: "property-register",
    preparedDate: "1926-11-04",
    classification: null,
    content: {
      department: "Boston Police Department",
      title: "Record of Property Taken",
      caseNo: EVENT.reportNumber,
      matter: "Death of {{victim}}, 118 Northern Avenue, Nov. 1, 1926",
      columns: ["No.", "Date", "Article", "Where or from whom obtained", "Disposition"],
      entries: PROPERTY,
      sketchCaption: "Mark on bowl of No. 1",
      certification: "Correct to date.",
      date: "Nov. 4, 1926",
      signature: EVENT.officer,
      signatureTitle: "Detective",
    },
  },
];

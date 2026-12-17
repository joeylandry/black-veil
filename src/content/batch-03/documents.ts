/**
 * Batch 03 — private affairs, 1925–1926. Eight player-facing artifacts, BV-021 … BV-028, that turn the inquiry
 * from the champagne service (Batch 02) to the people around the Proprietor: two extracts from the Hotel
 * Vendome's books, two private letters and a third recovered among Charles Whitlock's papers, a kitchen maid's
 * statement, William Harris's further statement, and a dossier from the Proprietor's own files.
 *
 * Built from the owner's approved drafts (December 2026). Wording is adjusted only where the drafts would
 * contradict the established record or the period:
 *   - Johnson is the Proprietor's FIRST name in the canon ({{victimFirst}}; surname pending, beginning with A).
 *     The drafts' "John H. Johnson" / "Mr. Johnson" are therefore written as the canon tokens: the hotel's
 *     abbreviations are "J. A." and "Mr. {{victimFirst}} A.", and servants say "the Proprietor" and
 *     "Mrs. {{surname}}", as in Batch 02.
 *   - The Industrialist has no name yet: {{industrialist}}, as in BV-014 and BV-018.
 *   - Harris's further statement agrees with his first (BV-018): he was in the Main Corridor, not in the
 *     Ballroom, and the door was shut while the men argued; the words he now gives were spoken when the door
 *     opened. The gentleman went off toward the Grand Hall, as he said before.
 *   - Alice Turner's "adjoining room" is the Dining Room, which opens off the Service Hall (BV-005).
 *
 * This file is seed data, rendered as HTML by src/components/documents/renderers.tsx; the story-name tokens
 * are filled in at display time. Player-facing only: nothing here names a killer, says how the poison was
 * given, connects the necklace to the death, names the Banker or the brother, or tells the 1924 night.
 * `npm run evidence:check` enforces that and cross-checks names, dates, rooms and the hotel's books.
 */
import { EVENT, type SeedEvidence } from "@/content/batch-01/documents";
import { ROOMS } from "@/content/batch-01/floor-plan";

const CASE = `Case No. ${EVENT.reportNumber}`;
const DETECTIVE = `${EVENT.officer}, Detective`;

/* ───────────────────────────── Hotel Vendome (BV-021, BV-026) ───────────────────────────── */

/** One letterhead and one certifying office for both extracts: they come from the same hotel. */
export const HOTEL = {
  name: "Hotel Vendome",
  address: "Commonwealth Avenue at Dartmouth Street",
  city: "Boston, Massachusetts",
  office: "Office of Records",
  certifiedBy: "F. W. Doherty",
  certifierTitle: "Chief Clerk",
  room: "316",
} as const;

/**
 * The evening visits, in the order they stand in the hotel's books: [year, date, name as written at the desk,
 * arrived, left, clerk, remarks]. Times are evening (P.M.); there is no overnight stay. The names are the
 * Proprietor's own and abbreviations of it ("J. A." — his surname begins with A in every approved form).
 */
export const VENDOME_VISITS: [year: string, date: string, name: string, arrived: string, left: string, clerk: string, remarks: string][] = [
  ["1925", "Apr. 16", "{{victim}}", "7.40", "9.25", "E.L.", ""],
  ["1925", "Apr. 30", "Mr. J. A.", "7.10", "9.50", "T.R.", ""],
  ["1925", "May 7", "J. A.", "7.05", "10.10", "T.R.", "Supper for two sent up, 9.15"],
  ["1925", "May 12", "J. A.", "8.35", "10.35", "H.M.", ""],
  ["1925", "June 4", "Mr. J. A.", "8.30", "10.30", "T.R.", ""],
  ["1925", "June 11", "Mr. {{victimFirst}} A.", "8.20", "10.20", "T.R.", ""],
  ["1925", "June 18", "Mr. J. A.", "7.05", "9.00", "H.M.", "Engaged by telephone"],
  ["1925", "July 21", "J. A.", "8.05", "9.50", "H.M.", ""],
  ["1925", "July 30", "Mr. {{victim}}", "9.05", "11.20", "E.L.", ""],
  ["1925", "Sept. 3", "J. A.", "8.20", "10.55", "H.M.", ""],
  ["1925", "Sept. 22", "Mr. {{victimFirst}} A.", "8.50", "11.15", "E.L.", ""],
  ["1925", "Oct. 8", "Mr. {{victimFirst}} A.", "7.10", "9.20", "T.R.", ""],
  ["1925", "Oct. 15", "Mr. J. A.", "9.20", "11.05", "T.R.", "Supper for two sent up"],
  ["1925", "Oct. 22", "Mr. J. A.", "8.10", "10.35", "H.M.", ""],
  ["1925", "Nov. 10", "Mr. {{victim}}", "9.00", "11.05", "E.L.", ""],
  ["1925", "Nov. 19", "Mr. {{victimFirst}} A.", "8.35", "10.15", "H.M.", ""],
  ["1925", "Dec. 3", "Mr. {{victimFirst}} A.", "7.10", "9.05", "T.R.", ""],
  ["1926", "Jan. 19", "J. A.", "8.05", "10.40", "H.M.", ""],
  ["1926", "Feb. 9", "Mr. {{victimFirst}} A.", "8.50", "11.25", "H.M.", ""],
  ["1926", "Feb. 16", "Mr. J. A.", "8.15", "11.05", "E.L.", "Engaged by telephone"],
  ["1926", "Mar. 4", "Mr. {{victim}}", "7.25", "10.00", "E.L.", ""],
  ["1926", "Mar. 18", "Mr. J. A.", "7.35", "10.20", "H.M.", ""],
  ["1926", "Mar. 25", "Mr. J. A.", "7.10", "9.55", "H.M.", "Flowers sent up"],
  ["1926", "Apr. 8", "Mr. J. A.", "7.20", "9.30", "T.R.", ""],
  ["1926", "Apr. 27", "Mr. J. A.", "9.10", "11.50", "H.M.", ""],
  ["1926", "May 11", "Mr. J. A.", "7.50", "10.20", "H.M.", ""],
  ["1926", "May 18", "J. A.", "8.15", "10.35", "H.M.", ""],
  ["1926", "May 25", "Mr. {{victimFirst}} A.", "9.20", "11.30", "E.L.", "Supper for two sent up"],
  ["1926", "June 10", "J. A.", "7.10", "9.35", "T.R.", ""],
  ["1926", "June 17", "J. A.", "8.20", "10.45", "H.M.", ""],
  ["1926", "June 24", "J. A.", "8.05", "9.40", "E.L.", ""],
  ["1926", "Sept. 2", "Mr. {{victimFirst}} A.", "8.45", "10.45", "E.L.", ""],
  ["1926", "Sept. 7", "Mr. {{victimFirst}} A.", "7.35", "9.10", "E.L.", ""],
  ["1926", "Sept. 23", "J. A.", "7.20", "9.35", "H.M.", ""],
  ["1926", "Sept. 30", "Mr. {{victimFirst}} A.", "7.20", "9.00", "T.R.", "Left by the Dartmouth Street door"],
  ["1926", "Oct. 7", "Mr. {{victim}}", "9.15", "11.55", "E.L.", ""],
  ["1926", "Oct. 12", "Mr. {{victim}}", "8.15", "10.40", "H.M.", ""],
  ["1926", "Oct. 14", "J. A.", "8.40", "10.15", "H.M.", "Supper for two sent up"],
  ["1926", "Oct. 21", "Mr. {{victimFirst}} A.", "8.25", "10.30", "H.M.", "Engaged by telephone. Paid cash"],
];

/** The private meeting of October 24, 1926 (BV-026), as entered in the parlour register. */
export const PARLOUR_MEETING = {
  date: "Sunday, October 24, 1926",
  time: "4.30 P.M.",
  parlour: "No. 3",
  names: ["Mr. Charles Whitlock", "Mr. Richard Ashford"],
} as const;

/* ───────────────────────────── The eight artifacts ───────────────────────────── */

export const BATCH_03: SeedEvidence[] = [
  {
    code: "BV-021",
    title: "Hotel Vendome Guest Register: Selected Entries, 1925–1926",
    docType: "Register",
    renderer: "hotel-extract",
    preparedDate: "1926-11-06",
    classification: null,
    content: {
      layout: "register",
      hotel: HOTEL,
      title: "Extract from the Register of Arrivals and the Room Book",
      subtitle: "Selected entries, April 1925 to October 1926",
      preface: `Made at the request of the Boston Police Department (Det. T. J. Callahan, ${CASE}). Entries are copied in the order in which they stand in the books of this hotel, the name in each case as written by the guest at the desk. Room ${HOTEL.room} was in each case engaged for the evening only. Times are P.M.`,
      columns: ["Date", "Name as entered", "Room", "Arr.", "Left", "Clerk", "Remarks"],
      entries: VENDOME_VISITS.map(([year, date, name, arrived, left, clerk, remarks]) => ({ year, date, name, room: HOTEL.room, arrived, left, clerk, remarks })),
      entriesPerPage: 21,
      notation: {
        heading: "Clerk's note",
        text: "The above entries, under the several names shown, are of one and the same gentleman, known to the clerks of this desk by sight, and believed to be Mr. {{victim}} of The Black Veil, Northern Avenue. No overnight stay is recorded against any of them.",
        initials: "H. M.",
      },
      certification: "I certify that the foregoing is a true extract from the Register of Arrivals and the Room Book of the Hotel Vendome, prepared at the request of the Boston Police Department.",
      certifiedAt: "Boston, November 6, 1926",
      signature: HOTEL.certifiedBy,
      signatureTitle: HOTEL.certifierTitle,
      stamp: [HOTEL.name, HOTEL.office, "Nov 6 1926"],
    },
  },
  {
    code: "BV-022",
    title: "Private Letter from Eleanor to Her Sister",
    docType: "Letter",
    renderer: "letter",
    preparedDate: "1925-10-12",
    classification: null,
    content: {
      hand: "eleanor",
      paper: "note",
      monogram: "E",
      date: "Monday, October 12th, 1925",
      salutation: "My dearest Sister,",
      sheets: [
        [
          "I scarcely know what to make of {{victimFirst}} any more. He has grown secretive in ways I cannot explain. I have begun to suspect there is another woman, though I have no proof, and he becomes furious whenever I ask where he has been.",
          "There is money being moved from one account to another, and when I ask him about it he tells me that it is none of my concern. I am his wife, and yet I feel as though I am the last person to know anything of his affairs.",
          "And there is still 1924. Whatever happened that night at the Veil, he has never been the same since. I know he knows more than he has told me. I have asked him plainly, and he refuses to answer.",
        ],
        [
          "Sometimes I wonder whether he is preparing to leave me altogether. I would not put it past him to arrange everything quietly, and leave me with nothing but a house full of memories and unanswered questions.",
          "I wish I knew what sort of man I had married.",
        ],
      ],
      closing: "With love,",
      signature: "Eleanor",
    },
  },
  {
    code: "BV-023",
    title: "Statement of Alice Turner, Kitchen Maid",
    docType: "Statement",
    renderer: "statement",
    preparedDate: "1926-11-07",
    classification: null,
    content: {
      kind: "statement",
      heading: "Statement of Alice Turner",
      caseNo: CASE,
      particulars: [
        ["Age", "22 years"],
        ["Occupation", "Kitchen Maid, The Black Veil, 118 Northern Avenue"],
        ["Taken at", "118 Northern Avenue"],
        ["Date", "November 7, 1926, 2:15 P.M."],
        ["Taken by", DETECTIVE],
      ],
      paragraphs: [
        `I am kitchen maid in the household. On the evening of October 31 I had gone out of the ${ROOMS.kitchen} on an errand and was in the ${ROOMS.serviceHall}, which is the passage outside the ${ROOMS.diningRoom} door.`,
        `At about half past ten I heard the Proprietor and Mrs. {{surname}} speaking loudly in the ${ROOMS.diningRoom}, which adjoins the passage. Dinner was over and the room had been cleared. I knew their voices. I could not hear everything they said, but Mrs. {{surname}} seemed very upset.`,
        "I heard her say that he had been lying to her, and that she knew he was keeping things from her. The Proprietor told her to lower her voice, and said she did not understand the matters she was speaking of.",
        "Mrs. {{surname}} then said, “You are not going to get away with this.”",
        `I did not hear what he answered. I stayed in the passage only a short time and went back to the ${ROOMS.kitchen}. I did not see either of them afterward.`,
        "I make this statement from my own recollection. I do not know what the disagreement was about.",
      ],
      attestation: "I have read the above statement and it is true.",
      signature: "Alice Turner",
      witness: EVENT.officer,
      witnessTitle: "Detective",
    },
  },
  {
    code: "BV-024",
    title: "The Black Veil: Highly Confidential Investigative Dossier",
    docType: "Dossier",
    renderer: "dossier",
    preparedDate: "1926-10-01",
    classification: "BLACK VEIL HIGHLY CONFIDENTIAL",
    content: {
      house: "The Black Veil",
      marking: "Highly Confidential",
      subject: "{{industrialist}}",
      prepared: "Prepared October 1926",
      sections: [
        {
          heading: "Summary of Findings",
          paragraphs: [
            "The subject appears to have concealed substantial personal liabilities from his business partners.",
            "Evidence indicates that funds belonging to the company may have been diverted to satisfy private obligations, including debts incurred through speculative dealings and payments to undisclosed parties.",
            "Several entries in the company's accounts do not correspond with the subject's declared financial position. At least two payments appear to have been made through intermediaries in an effort to conceal their recipient.",
            "The subject has recently become aware that these matters are under investigation, and has made inquiries concerning the source of the information.",
          ],
        },
        {
          heading: "Potential Consequences of Disclosure",
          paragraphs: [
            "Public exposure would likely result in the subject's removal from his business position, substantial financial loss, and possible criminal proceedings.",
          ],
        },
        {
          heading: "Further Action",
          paragraphs: ["Additional records are required before the information is presented to the subject or his associates."],
        },
      ],
      footer: "Prepared for the private files of {{victim}}.",
    },
  },
  {
    code: "BV-025",
    title: "Supplemental Statement of William Harris",
    docType: "Statement",
    renderer: "statement",
    preparedDate: "1926-11-08",
    classification: null,
    content: {
      kind: "statement",
      heading: "Supplementary Statement of William Harris",
      caseNo: CASE,
      particulars: [
        ["Age", "31 years"],
        ["Occupation", "Waiter; residing in South Boston"],
        ["Taken at", "Police Headquarters"],
        ["Date", "November 8, 1926, 10:00 A.M."],
        ["Taken by", DETECTIVE],
      ],
      paragraphs: [
        "I wish to add a further recollection to my statement of November 3, concerning the quarrel I heard shortly before the midnight toast.",
        `I was working on the south side of the ${ROOMS.ballroom} that evening. It was when I had gone out into the ${ROOMS.mainCorridor} for clean glasses, as I said before, that I saw the gentleman come out of the ${ROOMS.office}, the gentleman I afterward pointed out to Detective Callahan, {{industrialist}}. His face was flushed and he looked very angry.`,
        "While the door was shut I could not make out what was said. But I was close to the door by then, and when he opened it he turned back in the doorway and spoke to the Proprietor. I distinctly recall that he said:",
        "“You are not going to get away with this.”",
        "The Proprietor answered him, but I could not make out his words.",
        `The gentleman then went off along the corridor toward the ${ROOMS.grandHall}, as I said in my first statement. I did not hear any further conversation between the two men.`,
        "I cannot say what the quarrel was about.",
      ],
      attestation: "I have read the above statement and it is true.",
      signature: "William Harris",
      witness: EVENT.officer,
      witnessTitle: "Detective",
    },
  },
  {
    code: "BV-026",
    title: "Hotel Vendome: Record of a Private Meeting",
    docType: "Register",
    renderer: "hotel-extract",
    preparedDate: "1926-11-10",
    classification: null,
    content: {
      layout: "parlour",
      hotel: HOTEL,
      title: "Appointment and Private Parlour Register",
      subtitle: `Extract — ${PARLOUR_MEETING.date}`,
      columns: ["Entry", "Particulars"],
      particulars: [
        ["Time reserved", PARLOUR_MEETING.time],
        ["Parlour", PARLOUR_MEETING.parlour],
        ["Names entered", PARLOUR_MEETING.names.join(" / ")],
        ["Duration", "Approx. 35 minutes"],
        ["Refreshments", "Coffee, two servings"],
        ["Charge", "Paid in cash"],
        ["Purpose", "Not stated"],
      ],
      notation: {
        heading: "Clerk's note",
        text: "Both gentlemen arrived separately. Mr. Ashford departed first. Mr. Whitlock remained several minutes afterward.",
        initials: "T. R.",
      },
      certification: "Extract certified by the Hotel's Office of Records.",
      certifiedAt: "Boston, November 10, 1926",
      signature: HOTEL.certifiedBy,
      signatureTitle: HOTEL.certifierTitle,
      stamp: [HOTEL.name, HOTEL.office, "Nov 10 1926"],
    },
  },
  {
    code: "BV-027",
    title: "Private Letter from Charles Whitlock",
    docType: "Letter",
    renderer: "letter",
    preparedDate: "1925-10-27",
    classification: null,
    content: {
      hand: "whitlock",
      paper: "plain",
      date: "Oct. 27th 1925",
      sheets: [
        [
          "I am sick to death of {{victimFirst}} and his constant interference.",
          "He has threatened my family more than once, and each time he seems to think that because he possesses some piece of information he has the right to dictate how the rest of us shall live.",
          "I have endured his ~~threats~~ insinuations and his demands for long enough. He has made it perfectly clear that he will go on so long as he believes he can frighten me into submission.",
          "I cannot keep on living under the threat of what he may do next. The more I think upon it, the more I find myself considering other means of putting an end to the matter.",
          "The jewels sound more tempting with every passing day. There is something about them that makes me think a great deal could be settled if they were no longer in his possession.",
          "Having said all that — if it were up to me, {{victimFirst}} would simply be dead.",
        ],
      ],
      signature: "C. Whitlock",
    },
  },
  {
    code: "BV-028",
    title: "Letter from Richard Ashford to Charles Whitlock",
    docType: "Letter",
    renderer: "letter",
    preparedDate: "1926-10-30",
    classification: null,
    content: {
      hand: "ashford",
      paper: "letterhead",
      letterhead: {
        firm: "Ashford & Company",
        trade: "Jewelers & Silversmiths",
        address: "46 Winter Street, Boston",
      },
      date: "October 30th, 1926",
      marking: "Private",
      salutation: "Dear Whitlock,",
      sheets: [
        [
          "I should like to say once again that I remain grateful for everything you did for me that night in 1924. I have not forgotten it, nor shall I.",
          "As agreed, I expect the necklace to be returned to me by the following morning. Upon its return, the remaining sum shall be paid to you in cash.",
          "Until then, I urge you to keep your temper and your frustrations in check. {{victimFirst}} has a way of drawing men into rash decisions, and I would not have matters ruined by an ill-considered act.",
          "There will be time enough to settle old grievances. For now, let the evening proceed as planned.",
        ],
      ],
      closing: "Yours faithfully,",
      signature: "Richard Ashford",
      addressee: "Charles Whitlock, Esq.",
    },
  },
];

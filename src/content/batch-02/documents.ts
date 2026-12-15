/**
 * Batch 02 — the 1924 collection. Four player-facing artifacts from the original Black Veil, before the
 * 1926 reopening: Cassie Castello's house book (rules and the register of the twenty original members), the
 * 1924 masquerade invitation, and two Boston newspaper reports of November 1 and 2, 1924.
 *
 * This file is the single source of the artifacts' wording. `scripts/batch-02/build.ts` typesets it into the
 * finished PDFs and images in db/evidence/batch-02/, and `npm run db:seed` loads those images as the
 * artifacts' files. Change the text here, then rebuild (`npm run evidence:build:02`).
 *
 * Player-facing only. Nothing here may carry Kit's betrayal, Cassie's survival, the staged disappearance,
 * the Banker's survival or later identity, the brother's fate, Charles Whitlock's deeper connection, the
 * later conspiracy, or the 1926 expansion and its financing. `npm run evidence:check` enforces that.
 *
 * OWNER REVIEW: the Banker and his brother have no names anywhere in the project. "Elliot Harrow" and
 * "Francis Harrow" of "Harrow & Company" are PROVISIONAL (see docs/OWNER-REVIEW.md). They appear only in
 * BANKER_FIRM below; change them there and rebuild.
 */
import type { SeedEvidence } from "@/content/batch-01/documents";

export const HOUSE = {
  name: "The Black Veil",
  street: "118 Northern Avenue",
  city: "Boston, Massachusetts",
  established: "1924",
  establishedRoman: "MCMXXIV",
  proprietress: "Cassie Castello",
} as const;

/** The Banker and his brother: partners in one firm. Names provisional — owner review. */
export const BANKER_FIRM = {
  firm: "Harrow & Co., Bankers, State Street",
  banker: { name: "Elliot Harrow", title: "Senior Partner" },
  brother: { name: "Francis Harrow", title: "Partner, Bond Department" },
} as const;

export type RegisterEntry = { no: number; name: string; association: string; admitted: string };

const m = (no: number, name: string, association: string, admitted: string): RegisterEntry => ({ no, name, association, admitted });

/** The twenty original members, the Proprietress included, in order of admission. */
export const ORIGINAL_MEMBERS: RegisterEntry[] = [
  m(1, HOUSE.proprietress, "Proprietress, The Black Veil", "Mar. 1"),
  m(2, "Matthias Stoddard", "Treasurer, Stoddard Coastwise Steamship Co., Rowes Wharf", "Mar. 15"),
  m(3, "Edmund Vale", "Attorney & Counsellor at Law; Vale & Pryor, 30 Kilby Street", "Mar. 15"),
  m(4, "Mrs. Lavinia Hensley", "Trustee, Hensley Estate (real property), Back Bay & South Boston", "Apr. 2"),
  m(5, "Hollis Ware", "Ware, Bancroft & Co., Marine Underwriters, Kilby Street", "Apr. 2"),
  m(6, BANKER_FIRM.banker.name, `${BANKER_FIRM.banker.title}, ${BANKER_FIRM.firm}`, "Apr. 19"),
  m(7, BANKER_FIRM.brother.name, `${BANKER_FIRM.brother.title}, ${BANKER_FIRM.firm}`, "Apr. 19"),
  m(8, "Dr. Wendell Hoyt", "Physician & Surgeon, Marlborough Street", "May 6"),
  m(9, "Kit Kessler", "Kessler & Co., Public Accountants, Water Street", "May 6"),
  m(10, "Jasper Noonan", "President, Noonan Stevedoring Co., Commonwealth Pier", "May 24"),
  m(11, "Anselm Greer", "Greer & Doane, Wholesale Fish Dealers, Boston Fish Pier", "May 24"),
  m(12, "Charles Whitlock", "Whitlock & Co., Wool Merchants, Summer Street", "June 10"),
  m(13, "Tobias Merrow", "Merrow Wharf & Warehouse Co., Atlantic Avenue", "June 10"),
  m(14, "Rufus Haddon", "Haddon & Coyle, Custom House Brokers, India Street", "June 28"),
  m(15, "Morton Sayles", "Treasurer, Sayles Machine Works, South Boston", "June 28"),
  m(16, "Quentin Mears", "Mears & Talbot, Members Boston Stock Exchange", "July 15"),
  m(17, "Ezra Copeland", "Copeland & Co., Hide & Leather Importers, South Street", "July 15"),
  m(18, "Lyman Teel", "Manager, Hotel Kendrick, Park Square", "Aug. 2"),
  m(19, "Asa Quimby", "Treasurer, Quimby Trucking & Teaming Co., South Boston", "Aug. 2"),
  m(20, "Lucien Ferris", "President, Ferris Wholesale Drug Co., Broad Street", "Aug. 30"),
];

/** BV-010 — the house book. Written in Cassie's voice; the register is in her hand. */
export const HOUSE_BOOK = {
  titleLines: ["Rules of the House", "and", "Register of Members"],
  privateNotice:
    "Private. This book is the property of the House. It is kept in the Office of the Proprietress and is not to be removed from it.",
  declaration: [
    "I have established at No. 118 Northern Avenue, in the City of Boston, a private house for the entertainment of a limited company of members, and of such guests as they may bring with my consent. It is called The Black Veil. The house is mine. It is furnished, staffed, and conducted at my charge and under my sole direction, and it shall be governed by the rules set down in this book.",
    "The Black Veil is not a hotel, a restaurant, or a public resort, and it does not seek the custom of the town. It is a private society of persons known to me, who may dine, converse, and pass the evening among their own kind in comfort and in confidence. Membership is conferred by invitation. It is not to be purchased, solicited, or inherited, and the number of members is small by intention and will remain so.",
    "Those whom I admit are asked to remember that the house can continue only so long as it is trusted, and that it is trusted only so long as it is discreet. What is seen, said, or done within these walls belongs to the house and to no one else.",
    "The rules which follow are few. I expect them to be kept without exception, and I reserve to myself the sole judgment of whether they have been.",
  ],
  given: "Given under my hand at Boston, the first day of March, 1924.",
  signatureTitle: "Proprietress",
  articles: [
    {
      heading: "Of Membership",
      rules: [
        "The house consists of the Proprietress and of the Members whom she admits. The number of Members, the Proprietress included, shall not exceed twenty.",
        "No person is admitted to membership except upon the invitation of the Proprietress. A Member who wishes to see a friend admitted may mention the name to the Proprietress privately, but shall say nothing of it to the person named until she has given her decision. Her decision is final and will not be explained.",
        "Every admission is entered by the Proprietress in the Register of Members at the end of this book, and no person is a Member until his name is so entered.",
        "The subscription of each Member is fixed by the Proprietress, is payable in advance upon the first day of each quarter, and is not returnable in any case.",
      ],
    },
    {
      heading: "Of Guests",
      rules: [
        "A Member may bring a guest only with the previous consent of the Proprietress, and not more than one guest upon any evening.",
        "The name of every guest shall be given at the door and written in the Visitors' Book before the guest is received.",
        "A Member answers for the conduct of his guest within the house, and for the guest's discretion afterwards, as for his own.",
        "No person who is not a Member may be received as a guest more than three times in any year.",
      ],
    },
    {
      heading: "Of Conduct",
      rules: [
        "Members and their guests shall conduct themselves at all times as in a private house. Quarrels, loud or intemperate behaviour, and the settling of private differences within the house are not permitted.",
        "Cards may be played in the Library only, and at such stakes as the Proprietress approves. No wager shall be laid upon any matter concerning another Member.",
        "No Member shall come to the house in a condition unfit for company, nor remain in it after the Proprietress has asked him to withdraw.",
      ],
    },
    {
      heading: "Of Confidence",
      rules: [
        "No Member shall disclose to any person outside the house the names of its Members or guests, or anything said or done within it.",
        "The address of the house shall not be given to any person whom the Proprietress has not admitted or approved.",
        "No Member shall furnish, or permit any guest to furnish, any account, likeness, or photograph of the house or its company to any newspaper or other publication.",
        "The house is not to be spoken of by name upon the telephone, nor in any letter not delivered by hand.",
      ],
    },
    {
      heading: "Of Private Conversation and Business",
      rules: [
        "Conversation within the house is private. A Member shall not repeat elsewhere what he has heard here, nor make use of it to the injury of the Member who spoke.",
        "Members may meet and confer upon their own affairs within the house, but no business shall be done in the name of the house, nor any undertaking given on its behalf, except by the Proprietress.",
        "No Member shall solicit custom, subscriptions, or loans from another Member within the house.",
      ],
    },
    {
      heading: "Of the Household and the Private Rooms",
      rules: [
        "The servants of the house are engaged by the Proprietress and answer to her alone. Members shall not give them orders beyond the ordinary course of service, shall offer them no gratuity, and shall not question them concerning the house or its Members.",
        "The Office of the Proprietress, the Kitchen, the Butler's Pantry, the Service Hall and service staircase, and the private apartments of the upper floor are closed to Members and their guests, and shall not be entered without the leave of the Proprietress.",
        "Members and guests enter and leave by the front door upon Northern Avenue. The rear service entrance is reserved to the household and to tradesmen.",
      ],
    },
    {
      heading: "Of Private Engagements and Entertainments",
      rules: [
        "A Member may engage a room of the house for a private dinner or gathering upon written application to the Proprietress, naming every person to be present. No person not so named shall be admitted.",
        "Entertainments given by the house are attended by card of invitation only. The card is personal, is not transferable, and shall be presented at the door.",
        "Musicians, caterers, and all other persons employed for any entertainment are engaged by the house, and by no Member on its behalf.",
      ],
    },
    {
      heading: "Of Suspension and Removal",
      rules: [
        "The Proprietress may suspend any Member for a breach of these rules, or for conduct which in her judgment is injurious to the house, and may remove his name from the Register without notice and without giving her reasons.",
        "A Member who is suspended or removed shall forthwith return his card of membership and any key belonging to the house. He remains bound by Article IV as fully as if he were still a Member.",
        "A Member who wishes to resign shall give notice in writing to the Proprietress, and is likewise bound by Article IV after his resignation.",
      ],
    },
    {
      heading: "Of the Property, Correspondence, and Records of the House",
      rules: [
        "The books, accounts, correspondence, and papers of the house, and this book, are the property of the house. They are kept in the Office of the Proprietress and shall not be removed, copied, or examined except by her or upon her written authority.",
        "Letters addressed to Members in care of the house are received at the door and delivered unopened to the Member in person.",
        "No furniture, plate, glass, linen, or other article belonging to the house shall be taken from it.",
        "These rules may be altered by the Proprietress alone. Notice of every alteration shall be given to each Member.",
      ],
    },
  ],
  register: {
    heading: "Register of Members",
    subheading: "Members of the House, in the order of their admission",
    columns: ["No.", "Name", "Business or Profession", "Admitted, 1924"],
    entries: ORIGINAL_MEMBERS,
    closingNote: "Register closed at twenty, August 30, 1924.",
    closingInitials: "C. C.",
  },
} as const;

/**
 * BV-011 — the 1924 invitation. Adapted from the original Black Veil invitation artwork
 * (scripts/batch-02/assets/invitation-1924-original.png): the emblem, frame, title and paper are the
 * original's; the corner notes, date and particulars below the title are re-set.
 */
export const INVITATION = {
  // kept from the original artwork: "The Black Veil", "Requests the pleasure of your company at the",
  // "All Hallows' Eve Masquerade", "Discretion is a virtue"
  cornerLeft: ["Private Circular", "October 11, 1924"],
  cornerRight: ["Boston", "Mass."],
  date: "Friday, October 31, 1924",
  place: "118 Northern Avenue · Boston",
  particulars: ["Reception at half after eight o'clock", "Dinner at half after nine o'clock", "Music and dancing", "A toast at midnight"],
  host: "Miss Cassie Castello",
  hostTitle: "Proprietress",
  dress: ["Evening dress", "Masks will be worn"],
  admission: "Admission by invitation only",
} as const;

export type Story = { headline: string; body: string };

export type Article = {
  masthead: string;
  edition: string;
  ears: [string, string];
  dayDate: string;
  place: string;
  headline: string;
  decks: string[];
  body: string[];
  jump: string;
  filler: Story;
  image: { file: string; caption: string; focal: string };
  side: Story[];
  ads: { head: string; line: string }[];
};

/** BV-012 — The Boston Evening Chronicle, Saturday, November 1, 1924. */
export const ARTICLE_MASSACRE: Article = {
  masthead: "The Boston Evening Chronicle",
  edition: "Vol. LXXI · No. 259 · Final City Edition · Two Cents",
  ears: ["Weather: Fair and colder tonight; Sunday fair", "Final: Complete closing markets"],
  dayDate: "Saturday, November 1, 1924",
  place: "Boston, Massachusetts",
  headline: "Terror at the Black Veil",
  decks: [
    "Dead and Missing After Masked Ball on Northern Avenue",
    "Guests Flee Private Club in Panic Near Midnight — Police Unable to Give Number of Victims — Proprietress Not Found — Premises Closed",
  ],
  body: [
    "A Hallowe'en masquerade at The Black Veil, a private club at 118 Northern Avenue, ended a few minutes before midnight last night in violence and panic, and at a late hour this afternoon the police were still unable to say how many persons had been killed, how many had been hurt, or how many of those present had yet to be accounted for.",
    "Patrolmen from the South Boston station, answering a telephone call received shortly before twelve o'clock, found the avenue before the club crowded with men and women in evening dress, many of them still masked and some without hats or wraps, who had come out of the building in haste. Several told the officers there had been shooting inside. Others said they had heard cries and had run with the rest without learning the cause.",
    "Bodies were carried from the building before daylight and removed to the city mortuary, where they were viewed this morning by the medical examiner. The police would not say how many there were, nor give out any name, and an officer at the South Boston station said at noon that “the count is not finished.”",
    "It was learned that a number of persons who were at the masquerade have not since returned to their homes, and relatives of some of them called at the station throughout the morning. Whether these are among the dead, among the injured, or merely absent, the police could not or would not say.",
    "Miss Cassie Castello, proprietress of the club, has not been found. The police have not said whether she is sought as a witness or whether there is reason to fear for her safety.",
    "The accounts of those who were present agree on little. One guest, a man who would not give his name, said the orchestra was playing when he heard the first shot and that he “did not wait to hear the second.” Another insisted he heard no shooting at all, only a woman's scream and the crash of a table, and then the rush for the doors. A third said the lights in the ballroom had been lowered for the dancing and that he could not see across the floor.",
    "By morning the doors were locked and a patrolman had been posted at the entrance. A notice on the door states that the premises are closed by order of the police and that no person may enter. Detectives from headquarters were in the building most of the day.",
    "The Black Veil opened in the spring of this year in a brick building a short distance beyond the Northern Avenue bridge, and was known to few persons outside its own circle. It bore no sign. Its membership is said to have been small and drawn from the financial and shipping houses of the city, but no list of members has been made public. No arrest has been made.",
  ],
  jump: "Continued on Page Three",
  filler: {
    headline: "Persons with information",
    body: "The Chronicle will receive in confidence any information from persons who attended the masquerade, or who saw or heard anything on Northern Avenue last night.",
  },
  image: {
    file: "work/raid-photograph.jpg",
    caption: "In the ballroom of The Black Veil — Patrolmen among overturned tables and discarded masks in the Northern Avenue club this morning, after the guests had fled. Chronicle photograph.",
    focal: "50% 55%",
  },
  side: [
    {
      headline: "Relatives Wait at Station House",
      body: "Through the morning a line of motor cars stood outside the South Boston station as friends and relatives of persons known to have attended the masquerade called for word. Few received any.",
    },
    {
      headline: "Medical Examiner Silent",
      body: "The medical examiner, who viewed the dead at the city mortuary, said he would make his report to the district attorney and had nothing to give the press.",
    },
    {
      headline: "Hallowe'en Pranks Keep Police Busy",
      body: "Elsewhere in the city the night passed with no more than the usual complaints of gates unhung and windows soaped. Eleven boys were taken to station houses and released to their parents.",
    },
    {
      headline: "Fog Holds Steamers Outside",
      body: "A thick fog over the outer harbor held three incoming steamers off Boston Light for several hours this morning. All had docked by noon.",
    },
    {
      headline: "Coal Prices Unchanged",
      body: "Retail dealers announced today that the price of anthracite will remain unchanged through November, and that deliveries are being made without delay.",
    },
  ],
  ads: [
    { head: "Furnished Rooms", line: "Warm · Respectable · Back Bay" },
    { head: "Repair While You Wait", line: "Clocks · Typewriters · Small Machinery" },
    { head: "Winter Overcoats", line: "Washington Street · Open Saturday Evenings" },
  ],
};

/** BV-013 — The Boston Sunday Chronicle, Sunday, November 2, 1924. */
export const ARTICLE_DISAPPEARANCE: Article = {
  masthead: "The Boston Sunday Chronicle",
  edition: "Vol. LXXI · No. 260 · Sunday Edition · Ten Cents",
  ears: ["Weather: Fair and cold today; Monday cloudy", "Sunday: Four sections · Pictorial"],
  dayDate: "Sunday, November 2, 1924",
  place: "Boston, Massachusetts",
  headline: "Murdered or Missing?",
  decks: [
    "No Trace of Proprietress of Black Veil",
    "Miss Castello Not Seen Since Masquerade — Accounts of Her Last Movements Disagree — Police Will Not Say Whether She Is Sought or Mourned",
  ],
  body: [
    "Nearly two days after the masquerade at The Black Veil ended in death and panic, no one who will speak for the police can say where Miss Cassandra Castello, the proprietress of the club, is to be found, or whether she is alive.",
    "Miss Castello, known to her friends as Cassie, opened the club at 118 Northern Avenue in the spring and was its sole proprietress. On Friday evening she received her guests at the door, and she was seen by many of them in the ballroom during the dinner and the dancing which followed. After that the accounts part company.",
    "One guest told The Chronicle that he saw her shortly before midnight crossing the ballroom toward the staircase in the company of others whose masks prevented him from knowing them. A second is positive that she was standing near the orchestra when the disturbance began. A third says that she had left the house an hour before.",
    "A watchman employed on a wharf near by states that at about a quarter before twelve he saw a woman in a dark cloak walking quickly along the water side of the building, alone. He did not see her face and will not say that it was Miss Castello. A taxicab driver who told the police on Saturday that he had carried a lady from Northern Avenue to the South Station after midnight withdrew the statement in the afternoon, saying he had been mistaken as to the night.",
    "The police will not say whether Miss Castello's name is among those of the dead, whether she is sought as a witness, or whether there is any reason to believe she was harmed. Asked yesterday whether the body of a woman had been recovered at the club, an officer at the South Boston station replied that he had “nothing to give out on that.” No warrant has been issued, and no official explanation of her absence has been offered.",
    "Little is known of Miss Castello's life before she came to Boston. Tradesmen who furnished the house describe her as a young woman of striking appearance and decided manner, who knew what she wanted and paid her accounts when they fell due. No relative has come forward. A lawyer who has acted for the club said yesterday that he had no knowledge of her whereabouts, and declined to discuss its affairs.",
    "The Black Veil remains closed, with a patrolman at the door. Until Miss Castello is found, or her fate is known, the question asked along Northern Avenue on Friday night remains without an answer.",
  ],
  jump: "Continued on Page Four",
  filler: {
    headline: "Have you seen Miss Castello?",
    body: "Any person having knowledge of Miss Castello's movements since Friday evening is asked to communicate with The Chronicle, which will treat the information in confidence.",
  },
  image: {
    file: "work/cassie-castello-portrait.jpg",
    caption: "Miss Cassandra Castello — Proprietress of The Black Veil. From a photograph obtained by The Chronicle; the date at which it was taken is not known.",
    focal: "50% 30%",
  },
  side: [
    {
      headline: "District Attorney Confers With Police",
      body: "The district attorney spent an hour at police headquarters yesterday afternoon. Neither he nor the police would say what was discussed.",
    },
    {
      headline: "Club Members Decline to Talk",
      body: "Of the few men known to have belonged to The Black Veil, none would consent yesterday to speak of the club or of Friday night.",
    },
    {
      headline: "Chrysanthemum Show Opens",
      body: "The annual chrysanthemum exhibition opened yesterday at Horticultural Hall and will continue through Wednesday. The attendance on the first afternoon was large.",
    },
    {
      headline: "Ice Forms in Suburban Ponds",
      body: "A thin skin of ice was reported yesterday morning on ponds in the Fells and at Jamaica Pond, the first of the season.",
    },
    {
      headline: "Election Day Tuesday",
      body: "The Election Commissioners remind voters that the polls will open early Tuesday morning, and urge that ballots be cast before the noon hour to avoid the late crowds.",
    },
  ],
  ads: [
    { head: "Furs Remodeled", line: "Expert Work · Tremont Street" },
    { head: "Steam-Heated Rooms", line: "Beacon Hill · Moderate Terms" },
    { head: "Pianos Tuned", line: "Reasonable · Telephone Back Bay" },
  ],
};

/** The four artifacts as archive entries. Each is shown from its finished image (db/evidence/batch-02). */
export const BATCH_02: SeedEvidence[] = [
  {
    code: "BV-010",
    title: "The Black Veil: Membership Register & House Rules",
    docType: "Register",
    renderer: "asset",
    preparedDate: "1924-03-01",
    classification: "BLACK VEIL CONFIDENTIAL",
    content: { file: "bv-010.jpg", pdf: "bv-010.pdf", pages: 5 },
  },
  {
    code: "BV-011",
    title: "The Original Masquerade Invitation",
    docType: "Invitation",
    renderer: "asset",
    preparedDate: "1924-10-11",
    classification: null,
    content: { file: "bv-011.jpg", pdf: "bv-011.pdf", pages: 1 },
  },
  {
    code: "BV-012",
    title: "The Black Veil Masquerade Massacre",
    docType: "Newspaper",
    renderer: "asset",
    preparedDate: "1924-11-01",
    classification: null,
    content: { file: "bv-012.jpg", pdf: "bv-012.pdf", pages: 1 },
  },
  {
    code: "BV-013",
    title: "The Disappearance of Cassie Castello",
    docType: "Newspaper",
    renderer: "asset",
    preparedDate: "1924-11-02",
    classification: null,
    content: { file: "bv-013.jpg", pdf: "bv-013.pdf", pages: 1 },
  },
];

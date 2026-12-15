/**
 * Batch 01 — the Masquerade Murder collection. Nine player-facing artifacts, exactly as specified in
 * docs/Black_Veil_Full_Claude_Code_Build_Prompt.md §12. This file is seed data: `npm run db:seed` writes it
 * into evidence_items.content, and the document renderers read it from the database after a release check.
 *
 * Player-facing only. Nothing here may carry the GM solution, suspect labels, the 1924 backstory, the
 * Banker's identity, Cassie's assumed identity, or poison mechanics. `npm run evidence:check` enforces that,
 * and cross-checks names, rooms, times and assignments.
 *
 * {{victim}}, {{wife}} and {{surname}} are filled from the story canon at render time (src/content/canon.ts).
 */
import { ROOMS, floorPlan } from "./floor-plan";

export const EVENT = {
  venue: "The Black Veil",
  address: "118 Northern Avenue, Boston, Massachusetts",
  eventDate: "October 31, 1926",
  eventDateLong: "Sunday, the Thirty-First of October, 1926",
  incidentDate: "November 1, 1926",
  toastTime: "12:00 Midnight",
  reportTime: "12:18 A.M.",
  reportNumber: "1926-1101-041",
  meCase: "ME-1926-1101",
  officer: "Thomas J. Callahan",
  examiner: "Dr. Henry W. Alden",
} as const;

export const EMPLOYEES = [
  {
    name: "Arthur Pembroke",
    appointment: "Butler",
    salary: 1800,
    duties:
      "Directs the household servants; has the oversight of the table and of all refreshment service; attends personally upon the Proprietor; superintends the entertainments of the house.",
  },
  {
    name: "Margaret Bell",
    appointment: "Maid",
    salary: 900,
    duties:
      "Acts as housekeeper. Has charge of the chambers and the domestic arrangements; attends to the Mistress's toilette and wardrobe; keeps the linen and the laundry; maintains the general order of the household rooms.",
  },
  {
    name: "Walter Briggs",
    appointment: "Head Cook",
    salary: 1200,
    duties: "Has charge of the kitchen and its stores; prepares the daily table and the fare for all entertainments.",
  },
  {
    name: "Frederick Cole",
    appointment: "Footman",
    salary: 720,
    duties: "Waits at table and at the door; carries messages; assists the Butler in the service of wine and refreshments.",
  },
  {
    name: "George Mercer",
    appointment: "Chauffeur",
    salary: 1000,
    duties: "Has charge of the motor cars; conveys the Proprietor and the household as directed.",
  },
  {
    name: "Samuel Price",
    appointment: "Groundskeeper",
    salary: 600,
    duties: "Keeps the grounds, walks and approaches of the house; tends the plantings of the Conservatory.",
  },
  {
    name: "Alice Turner",
    appointment: "Kitchen Maid",
    salary: 480,
    duties: "Assists the Head Cook; keeps the kitchen, its vessels and its stores in good order.",
  },
] as const;

export const ENGAGEMENTS = [
  { contractor: "Vincent Moreau", engagement: "Design and supply of masquerade masks", occupation: "Mask Maker", fee: 720 },
  { contractor: "Albert Fontaine", engagement: "Musical direction and engagement of musicians", occupation: "Bandleader", fee: 125 },
  { contractor: "Joseph Carver", engagement: "Piano performance", occupation: "Musician", fee: 35 },
  { contractor: "Thomas Bellamy", engagement: "Violin performance", occupation: "Musician", fee: 30 },
  { contractor: "Edward Shaw", engagement: "Clarinet performance", occupation: "Musician", fee: 30 },
  { contractor: "William Doyle", engagement: "Double bass performance", occupation: "Musician", fee: 30 },
  { contractor: "Charles Whitcomb", engagement: "Floral arrangements and decorations", occupation: "Florist", fee: 110 },
  { contractor: "Henry Foster", engagement: "Official event photography", occupation: "Photographer", fee: 65 },
  { contractor: "Richard Ashford", engagement: "Exhibition and display of fine jewelry", occupation: "Jeweler", fee: 150 },
] as const;

export const TEMPORARY_STAFF = [
  { name: "Robert Hayes", role: "Head Server", station: "General direction of serving staff" },
  { name: "James Porter", role: "Server", station: `${ROOMS.ballroom}, North` },
  { name: "William Harris", role: "Server", station: `${ROOMS.ballroom}, South` },
  { name: "Daniel Brooks", role: "Server", station: `${ROOMS.ballroom}, East` },
  { name: "Frank Miller", role: "Server", station: `${ROOMS.ballroom}, West` },
  { name: "Albert Reed", role: "Server", station: ROOMS.grandHall },
  { name: "Charles Evans", role: "Server", station: ROOMS.drawingRoom },
  { name: "Henry Collins", role: "Server", station: ROOMS.diningRoom },
  { name: "George Bennett", role: "Server", station: ROOMS.conservatory },
  { name: "Samuel Ward", role: "Server", station: `Reception and ${ROOMS.frontEntrance}` },
  { name: "Thomas Perry", role: "Server", station: "General tray service" },
  { name: "Edward Russell", role: "Server", station: "General tray service" },
  { name: "Walter James", role: "Server", station: "General tray service" },
  { name: "Joseph Clark", role: "Server", station: "Glassware and replenishment" },
  { name: "Arthur Lewis", role: "Server", station: "Glassware and replenishment" },
  { name: "Richard Moore", role: "Bartender", station: ROOMS.principalBar },
  { name: "Peter Walsh", role: "Bartender", station: ROOMS.secondaryStation },
  { name: "David Young", role: "Bar Assistant", station: ROOMS.principalBar },
  { name: "Charles Hill", role: "Bar Assistant", station: ROOMS.secondaryStation },
  { name: "Frederick King", role: "Server", station: "Midnight toast service" },
  { name: "Benjamin Scott", role: "Server", station: "Midnight toast service" },
  { name: "John Adams", role: "Server", station: ROOMS.diningRoom },
  { name: "William Grant", role: "Server", station: ROOMS.diningRoom },
  { name: "Albert Turner", role: "Server", station: "Guest refreshments" },
  { name: "Edward Morris", role: "Server", station: "Guest refreshments" },
] as const;

/**
 * Johnson's glass: his own champagne glass, engraved with the Proprietor's device and kept apart from the house
 * glass. BV-008 orders its handling for the toast; BV-014 … BV-020 (Batch 03) follow the same sequence.
 */
export const PROPRIETOR_GLASS_ORDER = [
  "The Proprietor's own glass, engraved with the Proprietor's device, is kept apart from the house glass and is not to be used for any other person.",
  `At a quarter before twelve the Butler will obtain the Proprietor's glass from the ${ROOMS.kitchen}, fill it himself at the ${ROOMS.principalBar} from a fresh bottle, and carry it himself to the Proprietor, serving the Proprietor and Mrs. {{surname}} together before the toast.`,
  "The general service of champagne for the toast proceeds as above.",
] as const;

export const SERVICE_RESPONSIBILITIES = [
  { name: "Arthur Pembroke", duty: "The Proprietor's personal champagne service; overall supervision of the evening's service." },
  { name: "Frederick Cole", duty: "General champagne service." },
  { name: "Richard Moore", duty: `${ROOMS.principalBar}.` },
  { name: "Peter Walsh", duty: `${ROOMS.secondaryStation}.` },
  { name: "David Young", duty: `Supplies and preparation, ${ROOMS.principalBar}.` },
  { name: "Charles Hill", duty: `Glassware and replenishment, ${ROOMS.secondaryStation}.` },
  { name: "Frederick King and Benjamin Scott", duty: `Service of the midnight toast, ${ROOMS.ballroom}.` },
] as const;

type RegistryEntry = { name: string; business: string; attendance: "Present" | "Absent" };
const e = (name: string, business: string, attendance: "Present" | "Absent" = "Present"): RegistryEntry => ({ name, business, attendance });

export const REGISTRY_MEMBERS: RegistryEntry[] = [
  e("{{victim}}", "The Black Veil — Proprietor"),
  e("{{wife}}", "The Black Veil"),
  e("Charles Whitlock", "The Black Veil"),
  e("Augustus Thorne", "Thorne Steamship Company"),
  e("Cornelius Hale", "Hale & Lathrop, Marine Underwriters"),
  e("Bartholomew Kingsley", "Kingsley Shipbuilding Works, East Boston"),
  e("Winthrop Carrow", "Carrow Trust Company"),
  e("Lucius Edgerton", "Edgerton Import & Export Company", "Absent"),
  e("Phineas Langley", "Langley Granite & Wharf Company"),
  e("Horace Pickard", "Atlantic Coast Freight Railway"),
  e("Josiah Wendling", "Wendling Cordage Company"),
  e("Ambrose Fairbank", "Fairbank National Bank"),
  e("Silas Wetherby", "Wetherby Coal & Coke Company"),
  e("Everett Danforth", "Danforth Mills, Lowell", "Absent"),
  e("Reginald Holloway", "Holloway Hotel Company"),
  e("Malcolm Treadwell", "Treadwell Marine Insurance"),
  e("Nathaniel Ormsby", "Ormsby Cold Storage & Fish Company"),
  e("Prescott Lowry", "Lowry Brothers, Shipping Agents"),
  e("Thurston Gage", "Gage Electric Manufacturing Company"),
  e("Ellsworth Brandt", "Brandt Rubber Works", "Absent"),
  e("Montague Fenwick", "Fenwick Securities Company"),
  e("Gideon Hartwell", "Hartwell Shoe Manufacturing Company"),
  e("Leland Stroud", "Stroud Steel & Forge"),
  e("Cyrus Ballard", "Ballard Coffee & Spice Importers"),
  e("Raymond Osgood", "Osgood Realty Trust"),
  e("Franklin Merriwether", "Merriwether Bank & Trust"),
  e("Desmond Ketteridge", "Ketteridge Dredging & Harbor Works"),
  e("Harlan Pell", "The Boston Evening Courier"),
  e("Oswald Crane", "Crane Lumber & Spar Company", "Absent"),
  e("Emory Hatch", "Hatch Sugar Refining Company"),
  e("Virgil Stanhope", "Stanhope Pneumatic Tool Company"),
  e("Clement Lyle", "Lyle Shipping Lines"),
  e("Isadore Kemble", "Kemble Textile Commission House"),
  e("Augustin Peale", "Peale Steam Towage Company"),
  e("Wallace Drummond", "Drummond Paper Company"),
  e("Benedict Sorrell", "Sorrell Wool Brokers"),
  e("Percival Quarles", "Quarles Life & Marine Assurance"),
  e("Rutherford Haskins", "Haskins Railway Equipment Company", "Absent"),
  e("Stanton Marsh", "Marsh Commercial Wharf Corporation"),
  e("Delphine Rowe", "Rowe Department Stores"),
];

export const REGISTRY_GUESTS: RegistryEntry[] = [
  e("Edmund Vale", "Attorney-at-Law"),
  e("Lillian Thorne", "Thorne Steamship Company"),
  e("Harriet Hale", "Hale & Lathrop, Marine Underwriters"),
  e("Theodore Penrose", "Penrose & Daly, Stockbrokers"),
  e("Constance Kingsley", "Kingsley Shipbuilding Works, East Boston"),
  e("Julian Fairbank", "Fairbank National Bank"),
  e("Beatrice Carrow", "Carrow Trust Company"),
  e("Leopold Strand", "Strand Customs Brokerage"),
  e("Cecilia Holloway", "Holloway Hotel Company"),
  e("Douglas Abernathy", "Abernathy Ice Company"),
  e("Vivian Langley", "Langley Granite & Wharf Company", "Absent"),
  e("Mortimer Glade", "Glade Shoe Leather Company"),
  e("Sylvia Osgood", "Osgood Realty Trust"),
  e("Ernest Vickery", "Vickery Marine Engines"),
  e("Adelaide Pickard", "Atlantic Coast Freight Railway"),
  e("Rupert Dane", "Dane & Sons, Commission Merchants"),
  e("Florence Merriwether", "Merriwether Bank & Trust"),
  e("Howard Lindqvist", "Lindqvist Shipping & Chandlery"),
  e("Geraldine Pell", "The Boston Evening Courier"),
  e("Warren Tilley", "Tilley Elevator Company", "Absent"),
  e("Josephine Ballard", "Ballard Coffee & Spice Importers"),
  e("Conrad Easton", "Easton Bonding Company"),
  e("Marion Gage", "Gage Electric Manufacturing Company"),
  e("Philip Arden", "Arden Steamship Agency"),
  e("Irene Treadwell", "Treadwell Marine Insurance"),
  e("Lawrence Kerr", "Kerr Brothers Construction Company"),
  e("Evelyn Stroud", "Stroud Steel & Forge"),
  e("Spencer Mayhew", "Mayhew Fruit Importers"),
  e("Clara Hatch", "Hatch Sugar Refining Company"),
  e("Oliver Penhallow", "Penhallow Investment Company"),
  e("Dorothea Lyle", "Lyle Shipping Lines"),
  e("Victor Sargent", "Sargent Insurance Agency"),
  e("Rosalind Kemble", "Kemble Textile Commission House"),
  e("Gilbert Rand", "Rand Typewriter & Office Supply", "Absent"),
  e("Hazel Wetherby", "Wetherby Coal & Coke Company"),
  e("Leonard Fiske", "Fiske Harbor Lighterage Company"),
  e("Agnes Drummond", "Drummond Paper Company"),
  e("Raymond Thurlow", "Thurlow Granite Quarries"),
  e("Mabel Peale", "Peale Steam Towage Company"),
  e("Stuart Halloran", "Halloran Hotel Supply Company"),
  e("Louise Fenwick", "Fenwick Securities Company"),
  e("Norman Cutler", "Cutler Paint & Varnish Company"),
  e("Edith Quarles", "Quarles Life & Marine Assurance"),
  e("Martin Ellery", "Ellery Wire Rope Company"),
  e("Genevieve Marsh", "Marsh Commercial Wharf Corporation"),
  e("Herbert Locke", "Locke Canning Company", "Absent"),
  e("Pauline Crane", "Crane Lumber & Spar Company"),
  e("Roland Teague", "Teague Electric Traction Company"),
  e("Ida Sorrell", "Sorrell Wool Brokers"),
  e("Sheldon Voss", "Voss Malt Products Company"),
  e("Winifred Danforth", "Danforth Mills, Lowell"),
  e("Calvin Rourke", "Rourke Stevedoring Company"),
  e("Eloise Hartwell", "Hartwell Shoe Manufacturing Company"),
  e("Dudley Prentiss", "Prentiss Cotton Factors"),
  e("Muriel Ketteridge", "Ketteridge Dredging & Harbor Works"),
  e("Lionel Bramwell", "Bramwell Glass Works"),
  e("Henrietta Stanhope", "Stanhope Pneumatic Tool Company"),
  e("Ira Wexley", "Wexley Steamship Supply Company"),
  e("Agatha Rowe", "Rowe Department Stores", "Absent"),
  e("Basil Northcote", "Northcote Coastwise Transportation Company"),
];

export const PROGRAMME_SCHEDULE = [
  { time: "7:30 P.M.", item: "Reception of Guests" },
  { time: "8:00 P.M.", item: "Dinner" },
  { time: "9:00 P.M.", item: "Music and Entertainment" },
  { time: "11:30 P.M.", item: "Evening Reception" },
  { time: EVENT.toastTime, item: "The Proprietor's Toast" },
  { time: "Thereafter", item: "Dancing and Reception" },
] as const;

export type SeedEvidence = {
  code: string;
  title: string;
  docType: string;
  renderer: string;
  preparedDate: string | null;
  classification: "BLACK VEIL INTERNAL" | "BLACK VEIL CONFIDENTIAL" | "BLACK VEIL HIGHLY CONFIDENTIAL" | null;
  content: Record<string, unknown>;
};

export const BATCH_01: SeedEvidence[] = [
  {
    code: "BV-001",
    title: "Police Incident Report",
    docType: "Report",
    renderer: "police-report",
    preparedDate: "1926-11-01",
    classification: null,
    content: {
      department: "Boston Police Department",
      heading: "Report of Occurrence",
      reportNumber: EVENT.reportNumber,
      fields: [
        ["Date", EVENT.incidentDate],
        ["Time", EVENT.reportTime],
        ["Place", `${EVENT.venue}, ${EVENT.address}`],
        ["Nature of Occurrence", "Sudden Death"],
        ["Deceased", "{{victim}}"],
        ["Reporting Officer", EVENT.officer],
      ],
      sections: [
        {
          heading: "Particulars of Occurrence",
          paragraphs: [
            `A private masquerade entertainment had been in progress at the premises since the previous evening, ${EVENT.eventDate}. At midnight a toast was given in the ${ROOMS.ballroom}. Immediately after the toast {{victim}}, Proprietor of the establishment, collapsed.`,
            "Persons present state that he showed sudden distress and grasped at his throat. Assistance was rendered by those nearby, but he could not be revived.",
          ],
        },
        {
          heading: "Police Action",
          items: [
            `Premises secured. The ${ROOMS.frontEntrance} on Northern Avenue and the ${ROOMS.rearEntrance} placed under guard.`,
            "Names and statements requested of the household staff, the temporary service personnel, the guests, and the tradesmen engaged for the evening.",
            "Champagne and refreshment arrangements noted for later examination.",
            "Body transferred to the Medical Examiner, Suffolk County.",
          ],
        },
        {
          heading: "Disposition",
          paragraphs: ["Referred to the Medical Examiner. Inquiry continuing."],
        },
      ],
      signature: EVENT.officer,
      signatureTitle: "Reporting Officer",
    },
  },
  {
    code: "BV-002",
    title: "Preliminary Medical Examiner's Report",
    docType: "Report",
    renderer: "medical-report",
    preparedDate: "1926-11-01",
    classification: null,
    content: {
      letterhead: ["Commonwealth of Massachusetts", "Office of the Medical Examiner", "Suffolk County"],
      heading: "Preliminary Report",
      fields: [
        ["Case No.", EVENT.meCase],
        ["Decedent", "{{victim}}"],
        ["Place of Death", `${EVENT.venue}, ${EVENT.address}`],
        ["Body Received", EVENT.incidentDate],
        ["Examined", EVENT.incidentDate],
        ["Examiner", EVENT.examiner],
      ],
      sections: [
        {
          heading: "History",
          text: "Reported to have collapsed at a private entertainment immediately following a toast given at midnight, with sudden distress and grasping at the throat. Could not be revived at the scene.",
        },
        {
          heading: "External Examination",
          text: "Well-nourished adult male. No wounds, fractures, or marks of violence observed.",
        },
        {
          heading: "Findings",
          text: "The appearances are consistent with exposure to a toxic substance and with acute poisoning.",
        },
        {
          heading: "Preliminary Opinion",
          text: "Cause of death: poisoning, suspected. The specific agent is pending laboratory examination. Specimens have been retained for analysis.",
        },
      ],
      footnote: "Preliminary. Subject to revision upon receipt of the laboratory report.",
      signature: EVENT.examiner,
      signatureTitle: "Medical Examiner",
    },
  },
  {
    code: "BV-003",
    title: "Masquerade Programme",
    docType: "Programme",
    renderer: "programme",
    preparedDate: "1926-10-31",
    classification: "BLACK VEIL INTERNAL",
    content: {
      venue: EVENT.venue,
      title: "The Masquerade",
      date: EVENT.eventDateLong,
      address: "118 Northern Avenue · Boston",
      schedule: PROGRAMME_SCHEDULE,
      note: "The company is reminded that the pleasures of the evening are best preserved in confidence. We trust our guests will honour the discretion of the house.",
    },
  },
  {
    code: "BV-004",
    title: "Guest and Membership Registry",
    docType: "Registry",
    renderer: "registry",
    preparedDate: "1926-10-31",
    classification: "BLACK VEIL CONFIDENTIAL",
    content: {
      title: "The Black Veil",
      subtitle: `Masquerade · ${EVENT.eventDate}`,
      columns: ["Name", "Business Association", "Attendance"],
      sections: [
        { heading: "Register of Members", entries: REGISTRY_MEMBERS },
        { heading: "Register of Invited Guests", entries: REGISTRY_GUESTS },
      ],
      entriesPerPage: 20,
    },
  },
  {
    code: "BV-005",
    title: "Black Veil Floor Plan",
    docType: "Plan",
    renderer: "floor-plan",
    preparedDate: null,
    classification: null,
    content: floorPlan as unknown as Record<string, unknown>,
  },
  {
    code: "BV-006",
    title: "Register of Employees",
    docType: "Record",
    renderer: "employee-register",
    preparedDate: null,
    classification: "BLACK VEIL CONFIDENTIAL",
    content: {
      title: "Register of Employees",
      subtitle: "Household Establishment · 1926",
      columns: ["Name", "Appointment", "Annual Salary", "Duties"],
      employees: EMPLOYEES,
    },
  },
  {
    code: "BV-007",
    title: "Register of Special Engagements",
    docType: "Record",
    renderer: "engagements-register",
    preparedDate: "1926-10-31",
    classification: "BLACK VEIL CONFIDENTIAL",
    content: {
      title: "Register of Special Engagements",
      subtitle: `The Masquerade · ${EVENT.eventDate}`,
      columns: ["Contractor", "Final Engagement", "Occupation", "Agreed Fee"],
      engagements: ENGAGEMENTS,
    },
  },
  {
    code: "BV-008",
    title: "Butler's Office: Masquerade Staff and Service Orders",
    docType: "Orders",
    renderer: "service-orders",
    preparedDate: "1926-10-31",
    classification: null,
    content: {
      office: "Butler's Office",
      title: "Masquerade Staff and Service Orders",
      date: `For the evening of ${EVENT.eventDate}`,
      staffHeading: "Temporary Service Personnel — under the direction of the Butler",
      staff: TEMPORARY_STAFF,
      responsibilitiesHeading: "Service Responsibilities",
      responsibilities: SERVICE_RESPONSIBILITIES,
      particularHeading: "The Proprietor's Glass",
      particularOrders: PROPRIETOR_GLASS_ORDER,
      signature: "A. Pembroke",
      signatureTitle: "Butler",
    },
  },
  {
    code: "BV-009",
    title: "Masquerade Photograph",
    docType: "Photograph",
    renderer: "photograph",
    preparedDate: "1926-10-31",
    classification: null,
    content: {
      subjects: ["{{victim}}", "{{wife}}"],
      reverseInscription: `The Black Veil Masquerade — ${EVENT.eventDate}.`,
      description: "{{victimFirst}} and {{wifeFirst}} {{surname}} together shortly before the midnight toast, each holding a champagne glass. Her necklace is visible.",
    },
  },
];

/**
 * The printed sheet of BV-032: a city plan of the inner harbor and the South Boston waterfront, drawn here in
 * the manner of Boston's printed maps of the early 1920s (the Boston Elevated's 1924 map of its lines, and the
 * engraved city plans before it). These are the features borrowed from them:
 *   - tan paper;
 *   - water in a pale green wash, darker and hatched along the shores;
 *   - streets as heavy black lines, lettered by a draftsman in single-stroke capitals;
 *   - the Elevated printed in red;
 *   - dash-dot lines in the water;
 *   - a framed inset at a larger scale.
 * No lettering is a font: the labels are drawn with a steady draftsman's pen by hand.ts over a single-line
 * sans alphabet (the Hershey simplex).
 *
 * Shapes come from approximate coordinates (latitude, longitude) of the shore, wharves, piers, channels,
 * bridges and streets as they stood in 1923–24. It is a period-style plan, not a survey.
 */
import { write, type Hand, type Pt } from "./hand";

/** Map window: longitude and latitude of the plan's neat line. */
export const VIEW = { west: -71.0665, east: -71.0085, south: 42.3395, north: 42.3695 };
const COS = Math.cos((42.355 * Math.PI) / 180);

export function projection(width: number) {
  const k = width / ((VIEW.east - VIEW.west) * COS);
  const height = (VIEW.north - VIEW.south) * k;
  const p = (lat: number, lon: number): Pt => [(lon - VIEW.west) * COS * k, (VIEW.north - lat) * k];
  return { k, width, height, p };
}

type LL = [lat: number, lon: number];

export const INK = "#1d1a17";
export const PAPER = "#e6cf9e";
const WATER = "#c2d3bd";
export const MAP_RED = "#b3261c";
const RED = MAP_RED;

/* ─────────────────────────────── geography (approximate, 1924) ─────────────────────────────── */

/** Boston proper: the North End, the downtown waterfront, and the west side of the Fort Point Channel. */
const DOWNTOWN: LL[] = [
  [42.3712, -71.0700], [42.3712, -71.0560], [42.3688, -71.0548], [42.3681, -71.0533], [42.3672, -71.0521],
  [42.3661, -71.0508], [42.3648, -71.0502], [42.3634, -71.0505], [42.3620, -71.0508], [42.3606, -71.0512],
  [42.3592, -71.0513], [42.3578, -71.0510], [42.3566, -71.0513], [42.3557, -71.0522], [42.3546, -71.0531],
  [42.3532, -71.0538], [42.3516, -71.0548], [42.3498, -71.0558], [42.3478, -71.0568], [42.3455, -71.0578],
  [42.3430, -71.0587], [42.3405, -71.0594], [42.3380, -71.0600], [42.3380, -71.0700],
];

/** South Boston and the Commonwealth Flats: the east side of the channel, the waterfront, the Reserved Channel. */
const SOUTH_BOSTON: LL[] = [
  [42.3380, -71.0588], [42.3405, -71.0583], [42.3430, -71.0575], [42.3455, -71.0565], [42.3478, -71.0555],
  [42.3498, -71.0544], [42.3516, -71.0533], [42.3531, -71.0521], [42.3545, -71.0507], [42.3553, -71.0496],
  [42.3552, -71.0478], [42.3547, -71.0460], [42.3540, -71.0447], [42.3530, -71.0436], [42.3517, -71.0427],
  [42.3509, -71.0418], [42.3507, -71.0400], [42.3503, -71.0382], [42.3498, -71.0364], [42.3494, -71.0349],
  [42.3487, -71.0333], [42.3475, -71.0318], [42.3462, -71.0306], [42.3452, -71.0299],
  // the Reserved Channel
  [42.3447, -71.0300], [42.3446, -71.0345], [42.3444, -71.0372], [42.3434, -71.0373], [42.3433, -71.0340],
  [42.3433, -71.0296], [42.3428, -71.0270], [42.3418, -71.0245], [42.3405, -71.0220], [42.3396, -71.0190],
  [42.3388, -71.0160], [42.3381, -71.0130], [42.3360, -71.0120], [42.3360, -71.0588],
];

/** East Boston, across the inner harbor, with the airport flats beyond Jeffries Point. */
const EAST_BOSTON: LL[] = [
  [42.3712, -71.0438], [42.3690, -71.0425], [42.3676, -71.0412], [42.3664, -71.0400], [42.3650, -71.0390],
  [42.3636, -71.0380], [42.3624, -71.0369], [42.3614, -71.0354], [42.3608, -71.0337], [42.3608, -71.0318],
  [42.3615, -71.0298], [42.3626, -71.0278], [42.3634, -71.0252], [42.3640, -71.0222], [42.3646, -71.0190],
  [42.3651, -71.0160], [42.3648, -71.0135], [42.3637, -71.0118], [42.3630, -71.0098], [42.3634, -71.0075],
  [42.3712, -71.0060],
];

/** A pier or wharf: a strip from the shore out into the water. */
type Pier = { name?: string; from: LL; to: LL; width: number };
export const COMMONWEALTH_PIER: Pier = { name: "COMMONWEALTH PIER", from: [42.3508, -71.0412], to: [42.3546, -71.0409], width: 0.0011 };
const PIERS: Pier[] = [
  { name: "BATTERY WH.", from: [42.3659, -71.0507], to: [42.3655, -71.0482], width: 0.00028 },
  { name: "LEWIS WH.", from: [42.3636, -71.0504], to: [42.3633, -71.0478], width: 0.00028 },
  { name: "COMMERCIAL WH.", from: [42.3622, -71.0507], to: [42.3620, -71.0478], width: 0.0003 },
  { name: "LONG WHARF", from: [42.3603, -71.0512], to: [42.3600, -71.0455], width: 0.00034 },
  { name: "CENTRAL WH.", from: [42.3591, -71.0513], to: [42.3590, -71.0484], width: 0.00026 },
  { name: "INDIA WH.", from: [42.3578, -71.0510], to: [42.3577, -71.0486], width: 0.00028 },
  { name: "ROWE'S WH.", from: [42.3566, -71.0513], to: [42.3566, -71.0494], width: 0.00026 },
  // the railroad piers of the Commonwealth Flats
  { from: [42.3552, -71.0488], to: [42.3570, -71.0484], width: 0.00028 },
  { from: [42.3550, -71.0470], to: [42.3568, -71.0466], width: 0.00028 },
  { from: [42.3545, -71.0455], to: [42.3563, -71.0450], width: 0.00028 },
  COMMONWEALTH_PIER,
  { name: "FISH PIER", from: [42.3498, -71.0365], to: [42.3528, -71.0364], width: 0.00085 },
  // East Boston docks
  { from: [42.3680, -71.0413], to: [42.3672, -71.0440], width: 0.00028 },
  { from: [42.3664, -71.0395], to: [42.3655, -71.0424], width: 0.00028 },
  { from: [42.3648, -71.0384], to: [42.3638, -71.0412], width: 0.00028 },
  { from: [42.3632, -71.0371], to: [42.3622, -71.0398], width: 0.00028 },
];

/** Bridges over the Fort Point Channel. */
const BRIDGES: [LL, LL][] = [
  [[42.3556, -71.0525], [42.3549, -71.0503]],
  [[42.3534, -71.0541], [42.3528, -71.0521]],
  [[42.3515, -71.0552], [42.3509, -71.0531]],
  [[42.3434, -71.0590], [42.3431, -71.0572]],
];

/** Streets, lettered on the segment `label` (index of its first point). Unlabelled ones are the lesser streets. */
type Street = { name?: string; pts: LL[]; label?: number; heavy?: boolean };
const STREETS: Street[] = [
  { name: "ATLANTIC AVE.", pts: [[42.3672, -71.0530], [42.3640, -71.0517], [42.3605, -71.0522], [42.3575, -71.0520], [42.3557, -71.0532], [42.3528, -71.0551]], label: 1, heavy: true },
  { name: "NORTHERN AVE.", pts: [[42.3553, -71.0510], [42.3540, -71.0480], [42.3528, -71.0455], [42.3514, -71.0433], [42.3506, -71.0412], [42.3500, -71.0388], [42.3494, -71.0365], [42.3485, -71.0340]], label: 1, heavy: true },
  { name: "SUMMER ST.", pts: [[42.3546, -71.0610], [42.3528, -71.0582], [42.3511, -71.0541], [42.3497, -71.0510], [42.3478, -71.0470], [42.3459, -71.0430], [42.3448, -71.0400]], label: 4, heavy: true },
  { name: "CONGRESS ST.", pts: [[42.3585, -71.0560], [42.3560, -71.0556], [42.3531, -71.0529], [42.3515, -71.0500], [42.3499, -71.0470]], label: 2 },
  { name: "STATE ST.", pts: [[42.3588, -71.0605], [42.3592, -71.0570], [42.3596, -71.0540], [42.3601, -71.0515]], label: 0 },
  { name: "COMMERCIAL ST.", pts: [[42.3672, -71.0530], [42.3683, -71.0548], [42.3690, -71.0578], [42.3712, -71.0590]] },
  { name: "DORCHESTER AVE.", pts: [[42.3510, -71.0575], [42.3470, -71.0596], [42.3420, -71.0606], [42.3390, -71.0612]] },
  { name: "BROADWAY", pts: [[42.3433, -71.0640], [42.3432, -71.0590], [42.3424, -71.0560], [42.3405, -71.0520], [42.3388, -71.0490]], label: 2, heavy: true },
  { name: "HANOVER ST.", pts: [[42.3620, -71.0590], [42.3655, -71.0560], [42.3675, -71.0545], [42.3690, -71.0540]], label: 0 },
  { name: "WASHINGTON ST.", pts: [[42.3640, -71.0620], [42.3590, -71.0598], [42.3555, -71.0615], [42.3520, -71.0635], [42.3490, -71.0660]], label: 1 },
  { name: "PEARL ST.", pts: [[42.3575, -71.0580], [42.3560, -71.0540]] },
  { pts: [[42.3570, -71.0590], [42.3557, -71.0555], [42.3547, -71.0540]] },
  { pts: [[42.3570, -71.0605], [42.3579, -71.0565], [42.3590, -71.0530]] },
  { pts: [[42.3600, -71.0548], [42.3575, -71.0527]] },
  { pts: [[42.3575, -71.0572], [42.3545, -71.0572], [42.3530, -71.0566]] },
  { pts: [[42.3650, -71.0565], [42.3625, -71.0548], [42.3602, -71.0558]] },
  { pts: [[42.3660, -71.0665], [42.3688, -71.0600], [42.3700, -71.0575]] },
  { pts: [[42.3640, -71.0620], [42.3660, -71.0575], [42.3663, -71.0545]] },
  { pts: [[42.3615, -71.0640], [42.3618, -71.0590], [42.3625, -71.0548]] },
  { pts: [[42.3530, -71.0625], [42.3524, -71.0580]] },
  { pts: [[42.3505, -71.0645], [42.3507, -71.0590]] },
  { pts: [[42.3565, -71.0640], [42.3560, -71.0612]] },
  // East Boston
  { name: "SUMNER ST.", pts: [[42.3688, -71.0395], [42.3672, -71.0362], [42.3660, -71.0330]] },
  { pts: [[42.3700, -71.0420], [42.3665, -71.0385]] },
  { pts: [[42.3705, -71.0360], [42.3655, -71.0310], [42.3640, -71.0270]] },
  { pts: [[42.3700, -71.0310], [42.3660, -71.0260], [42.3652, -71.0200]] },
  { pts: [[42.3690, -71.0405], [42.3700, -71.0300], [42.3705, -71.0200]] },
  { pts: [[42.3672, -71.0370], [42.3680, -71.0250], [42.3682, -71.0150]] },
  { pts: [[42.3660, -71.0345], [42.3664, -71.0240], [42.3667, -71.0140]] },
];

/**
 * South Boston's grid, below the flats: the numbered streets running east and the lettered streets running
 * south, ruled across the land and clipped to it.
 */
const GRID: Street[] = [
  { name: "W. FIRST ST.", pts: [[42.3424, -71.0575], [42.3412, -71.0440]], label: 0 },
  { name: "E. FIRST ST.", pts: [[42.3412, -71.0440], [42.3401, -71.0300], [42.3396, -71.0200]], label: 1 },
  { pts: [[42.3404, -71.0575], [42.3397, -71.0450], [42.3388, -71.0300]] },
  { pts: [[42.3440, -71.0575], [42.3436, -71.0470]] },
  ...[-71.0505, -71.0473, -71.0441, -71.0409, -71.0377, -71.0345, -71.0313, -71.0281, -71.0249].map((lo, i): Street => ({
    name: i < 5 ? `${"ABCDE"[i]} ST.` : undefined,
    pts: [[42.3462 - (i > 3 ? 0.0015 : 0), lo + 0.0003], [42.3388, lo - 0.0004]],
    label: i < 5 ? 0 : undefined,
  })),
];

/** The Atlantic Avenue Elevated (1901–1938): over Commercial Street and Atlantic Avenue to the South Station. */
const ELEVATED: LL[] = [[42.3712, -71.0580], [42.3690, -71.0570], [42.3683, -71.0548], [42.3672, -71.0532], [42.3640, -71.0519], [42.3605, -71.0524], [42.3575, -71.0522], [42.3557, -71.0534], [42.3527, -71.0553], [42.3518, -71.0600], [42.3516, -71.0700]];
const EL_STATIONS: { name: string; at: LL; dx: number; dy: number }[] = [
  { name: "BATTERY", at: [42.3672, -71.0532], dx: -10, dy: 2 },
  { name: "STATE", at: [42.3601, -71.0524], dx: -10, dy: -8 },
  { name: "ROWE'S WHARF", at: [42.3570, -71.0524], dx: -10, dy: 2 },
  { name: "SOUTH STA.", at: [42.3523, -71.0570], dx: -12, dy: 16 },
];
/** The East Boston tunnel, under the harbor from Atlantic Avenue to Maverick Square. */
const TUNNEL: LL[] = [[42.3601, -71.0524], [42.3640, -71.0470], [42.3680, -71.0420], [42.3712, -71.0396]];

/** Railroad: the tracks into the South Station, and the freight yards of the Commonwealth Flats. */
const RAIL: LL[][] = [
  ...[0, 1, 2, 3].map((i): LL[] => [[42.3518 - i * 0.0001, -71.0565], [42.3480, -71.0588 + i * 0.0002], [42.3420, -71.0614 + i * 0.0002], [42.3385, -71.0622 + i * 0.0002]]),
  ...[0, 1, 2, 3, 4].map((i): LL[] => [[42.3518 - i * 0.00018, -71.0505], [42.3500 - i * 0.00018, -71.0470], [42.3482 - i * 0.00018, -71.0430], [42.3468 - i * 0.00018, -71.0395]]),
];

/** The Harbor Commissioners' line, dash-dot in the water off the pier heads. */
const HARBOR_LINE: LL[] = [[42.3660, -71.0478], [42.3605, -71.0452], [42.3574, -71.0480], [42.3572, -71.0445], [42.3550, -71.0412], [42.3550, -71.0400], [42.3531, -71.0360], [42.3500, -71.0330], [42.3456, -71.0290]];

/** Lettering: district names, water names, landmarks. size = height of the capitals, px. */
const PLACES: { text: string; at: LL; size: number; bold?: boolean; italic?: boolean; spacing?: number; rotate?: number }[] = [
  { text: "BOSTON", at: [42.3612, -71.0606], size: 26, bold: true, spacing: 1.9 },
  { text: "NORTH END", at: [42.3678, -71.0600], size: 13, bold: true, spacing: 1.5 },
  { text: "SOUTH BOSTON", at: [42.3418, -71.0362], size: 24, bold: true, spacing: 1.75 },
  { text: "EAST BOSTON", at: [42.3684, -71.0290], size: 22, bold: true, spacing: 1.75 },
  { text: "BOSTON", at: [42.3614, -71.0380], size: 22, italic: true, bold: true, spacing: 1.35 },
  { text: "HARBOR", at: [42.3596, -71.0370], size: 22, italic: true, bold: true, spacing: 1.35 },
  { text: "INNER HARBOR", at: [42.3619, -71.0462], size: 11, italic: true, rotate: -30 },
  { text: "MAIN SHIP CHANNEL", at: [42.3474, -71.0296], size: 11, italic: true, rotate: -16 },
  { text: "FORT POINT CHANNEL", at: [42.3466, -71.0575], size: 8, italic: true, rotate: -68 },
  { text: "RESERVED CHANNEL", at: [42.3440, -71.0336], size: 9, italic: true },
  { text: "COMMONWEALTH FLATS", at: [42.3496, -71.0418], size: 10, spacing: 1.25, rotate: 24 },
  { text: "N.Y., N.H. & H. R.R. FREIGHT YARDS", at: [42.3488, -71.0470], size: 7, rotate: 31 },
  { text: "SOUTH STATION", at: [42.3494, -71.0632], size: 9, spacing: 1.2 },
  { text: "CUSTOM HOUSE", at: [42.3586, -71.0560], size: 8 },
  { text: "MAVERICK SQ.", at: [42.3693, -71.0378], size: 8 },
  { text: "JEFFRIES PT.", at: [42.3640, -71.0222], size: 8 },
  { text: "HARBOR COMMISSIONERS' LINE", at: [42.3520, -71.0337], size: 7, italic: true, rotate: 42 },
];

/** The places the Proprietress marks. */
export const MARKS = {
  /** The north end of the Commonwealth Pier shed. */
  vault: [42.3542, -71.0410] as LL,
  /** On foot from the South Station by Atlantic Avenue, over the bridge, and along Northern Avenue to the pier head. */
  route: [
    [42.3523, -71.0556], [42.3540, -71.0545], [42.3556, -71.0533], [42.3554, -71.0518], [42.3550, -71.0505],
    [42.3540, -71.0481], [42.3528, -71.0456], [42.3515, -71.0433], [42.3508, -71.0414],
  ] as LL[],
};

/* ─────────────────────────────── drawing ─────────────────────────────── */

const f = (n: number) => (Math.round(n * 10) / 10).toString();
const path = (pts: Pt[], close = false) => `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}${close ? "Z" : ""}`;

/** Smooths a polygon or line a little (Chaikin), so the shores do not read as straight segments. */
function chaikin(pts: Pt[], rounds = 2, closed = true): Pt[] {
  let p = pts;
  for (let r = 0; r < rounds; r++) {
    const out: Pt[] = closed ? [] : [p[0]];
    const n = closed ? p.length : p.length - 1;
    for (let i = 0; i < n; i++) {
      const a = p[i];
      const b = p[(i + 1) % p.length];
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    if (!closed) out.push(p[p.length - 1]);
    p = out;
  }
  return p;
}

export function pierPolygon(pr: Pier, p: (lat: number, lon: number) => Pt, k: number): Pt[] {
  const a = p(...pr.from);
  const b = p(...pr.to);
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l = Math.hypot(dx, dy);
  const w = (pr.width * k) / 2;
  const nx = (-dy / l) * w;
  const ny = (dx / l) * w;
  return [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]];
}

/* ── the draftsman's lettering ── */

/** The map draftsman's pen: single-stroke capitals, steady, upright (or sloped for water names). */
const DRAFTSMAN: Hand = {
  skeleton: "HersheySans1",
  seed: 1923,
  xHeight: 8,
  width: 0.92,
  slant: 0,
  spacing: 1.12,
  ascender: 1,
  descender: 1,
  capScale: 1,
  rise: 0,
  drift: 0.12,
  tremor: 0.04,
  jitter: 0.1,
  smooth: 0.25,
  nib: "fountain",
  pen: 1.1,
  shade: 0,
  ink: INK,
  join: 0,
  dots: "dot",
  flourish: "none",
  warp: 1.2,
  wet: 0.96,
};
const CAP = 1.5; // the alphabet's capitals stand 1.5 x-heights

/**
 * Letters `text` centred on (x, y) (the middle of the capitals), turned by `rotate` degrees.
 * Returns SVG markup in map coordinates.
 */
export function letter(text: string, x: number, y: number, o: { size: number; bold?: boolean; italic?: boolean; spacing?: number; rotate?: number; ink?: string; anchor?: "start" | "middle" | "end"; seed?: number }) {
  const hand: Hand = {
    ...DRAFTSMAN,
    xHeight: o.size / CAP,
    slant: o.italic ? 14 : 0,
    spacing: o.spacing ?? DRAFTSMAN.spacing,
    pen: o.bold ? Math.max(1.4, o.size * 0.13) : Math.max(0.75, o.size * 0.085),
    ink: o.ink ?? INK,
    seed: DRAFTSMAN.seed + (o.seed ?? 0),
  };
  const w = write(text, hand);
  const shift = o.anchor === "start" ? 0 : o.anchor === "end" ? -w.advance : -w.advance / 2;
  return `<g transform="translate(${f(x)} ${f(y)})${o.rotate ? ` rotate(${f(o.rotate)})` : ""} translate(${f(shift)} ${f(o.size / 2)})">${w.body}</g>`;
}

/* ── the plan ── */

export type HarborPlan = { svg: string; width: number; height: number; k: number; p: (lat: number, lon: number) => Pt };

/**
 * The printed plan, as an SVG of the given width (the neat line is its edge). `keepClear` lists rectangles in
 * map coordinates that the printed lettering avoids (the inset and the title are placed by the caller).
 */
export function harborPlan(width: number): HarborPlan {
  const proj = projection(width);
  const { p, k, height } = proj;
  const P = (pts: LL[]) => pts.map(([la, lo]) => p(la, lo));
  const land = [DOWNTOWN, SOUTH_BOSTON, EAST_BOSTON].map((poly) => path(chaikin(P(poly))))
    .map((d) => `${d}Z`)
    .join(" ");
  const piers = PIERS.map((pr) => path(pierPolygon(pr, p, k), true)).join(" ");
  const all = `${land} ${piers}`;

  // Water: a pale wash, a darker wash along the shores, and close hatching against them.
  const water = `
<rect width="${f(width)}" height="${f(height)}" fill="${WATER}"/>
<rect width="${f(width)}" height="${f(height)}" filter="url(#wash)" opacity=".55"/>
<path d="${all}" fill="none" stroke="#97b39f" stroke-width="34" stroke-linejoin="round" filter="url(#soft)" opacity=".45"/>
<g mask="url(#shoreband)"><rect width="${f(width)}" height="${f(height)}" fill="url(#hatch)"/></g>`;

  const streets =
    `<g clip-path="url(#land)">` +
    [...GRID, ...STREETS]
      .map((s) => {
        const pts = chaikin(P(s.pts), 2, false);
        const w = s.heavy ? 4.2 : s.name ? 2.4 : 1.5;
        return `<path d="${path(pts)}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
      })
      .join("") +
    `</g>`;
  const streetLabels = [...STREETS, ...GRID]
    .filter((s) => s.label !== undefined && s.name)
    .map((s, i) => {
      const a = p(...s.pts[s.label!]);
      const b = p(...s.pts[s.label! + 1]);
      let ang = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
      if (ang > 90) ang -= 180;
      if (ang < -90) ang += 180;
      const nx = Math.sin((ang * Math.PI) / 180) * 9;
      const ny = -Math.cos((ang * Math.PI) / 180) * 9;
      return letter(s.name!, (a[0] + b[0]) / 2 + nx, (a[1] + b[1]) / 2 + ny, { size: s.heavy ? 10 : 7.5, rotate: ang, bold: s.heavy, seed: 40 + i });
    })
    .join("");

  const rail = RAIL.map((r) => `<path d="${path(chaikin(P(r), 2, false))}" fill="none" stroke="${INK}" stroke-width="1" stroke-dasharray="9 3"/>`).join("");
  const bridges = BRIDGES.map(([a, b]) => {
    const [x0, y0] = p(...a);
    const [x1, y1] = p(...b);
    return `<path d="M${f(x0)} ${f(y0)}L${f(x1)} ${f(y1)}" stroke="${INK}" stroke-width="7"/><path d="M${f(x0)} ${f(y0)}L${f(x1)} ${f(y1)}" stroke="${PAPER}" stroke-width="3.4"/>`;
  }).join("");

  // The Elevated in red, with its stations; the East Boston tunnel dashed.
  const el = `<path d="${path(chaikin(P(ELEVATED), 2, false))}" fill="none" stroke="${RED}" stroke-width="4.6" stroke-linejoin="round"/>
<path d="${path(chaikin(P(TUNNEL), 2, false))}" fill="none" stroke="${RED}" stroke-width="4" stroke-dasharray="12 7"/>
${EL_STATIONS.map((s, i) => {
  const [x, y] = p(...s.at);
  return `<circle cx="${f(x)}" cy="${f(y)}" r="4.2" fill="${PAPER}" stroke="${RED}" stroke-width="2"/>${letter(s.name, x + s.dx, y + s.dy, { size: 8, ink: RED, anchor: "end", seed: 70 + i })}`;
}).join("")}`;

  const harborLine = `<path d="${path(chaikin(P(HARBOR_LINE), 2, false))}" fill="none" stroke="${INK}" stroke-width="1.1" stroke-dasharray="14 4 2 4" opacity=".8"/>`;

  const pierLabels = PIERS.filter((pr) => pr.name)
    .map((pr, i) => {
      const a = p(...pr.from);
      const b = p(...pr.to);
      const big = pr.name!.includes("PIER");
      let ang = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
      if (ang > 90) ang -= 180;
      if (ang < -90) ang += 180;
      return big
        ? letter(pr.name!, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { size: 7, rotate: ang, seed: 90 + i })
        : letter(pr.name!, b[0] + 5, b[1], { size: 6.5, anchor: "start", seed: 90 + i });
    })
    .join("");

  const sheds = PIERS.filter((pr) => pr.name?.includes("PIER"))
    .map((pr) => {
      const poly = pierPolygon({ ...pr, width: pr.width * 0.62, from: [pr.from[0] + 0.0002, pr.from[1]], to: [pr.to[0] - 0.0002, pr.to[1]] }, p, k);
      return `<path d="${path(poly, true)}" fill="url(#builtup)" stroke="${INK}" stroke-width="1"/>`;
    })
    .join("");

  const places = PLACES.map((pl, i) => {
    const [x, y] = p(...pl.at);
    return letter(pl.text, x, y, { size: pl.size, bold: pl.bold, italic: pl.italic, spacing: pl.spacing, rotate: pl.rotate, seed: 120 + i });
  }).join("");

  const custom = p(42.3594, -71.0534);
  const station = p(42.3521, -71.0562);

  const svg = `<svg class="plan" width="${f(width)}" height="${f(height)}" viewBox="0 0 ${f(width)} ${f(height)}" xmlns="http://www.w3.org/2000/svg">
<defs>
<pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><line x1="0" y1="0" x2="0" y2="5" stroke="#3c4a3e" stroke-width=".7" opacity=".55"/></pattern>
<pattern id="builtup" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><line x1="0" y1="0" x2="0" y2="4" stroke="${INK}" stroke-width=".6" opacity=".6"/></pattern>
<mask id="shoreband" maskUnits="userSpaceOnUse" x="0" y="0" width="${f(width)}" height="${f(height)}"><rect width="${f(width)}" height="${f(height)}" fill="#000"/><path d="${all}" fill="none" stroke="#fff" stroke-width="26" stroke-linejoin="round"/><path d="${all}" fill="#000"/></mask>
<filter id="soft" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="7"/></filter>
<filter id="wash" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".006 .012" numOctaves="3" seed="12"/><feColorMatrix values="0 0 0 0 .42  0 0 0 0 .55  0 0 0 0 .48  0 0 0 1.4 -.55"/></filter>
<clipPath id="land"><path d="${land}"/></clipPath>
<clipPath id="frame"><rect width="${f(width)}" height="${f(height)}"/></clipPath>
</defs>
<g clip-path="url(#frame)">
${water}
<path d="${land}" fill="${PAPER}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
${harborLine}
${rail}
${streets}
${bridges}
<path d="${piers}" fill="${PAPER}" stroke="${INK}" stroke-width="1.3"/>
${sheds}
<rect x="${f(custom[0] - 4)}" y="${f(custom[1] - 4)}" width="8" height="8" fill="${INK}"/>
<rect x="${f(station[0] - 16)}" y="${f(station[1] - 9)}" width="32" height="18" fill="url(#builtup)" stroke="${INK}" stroke-width="1.2" transform="rotate(-28 ${f(station[0])} ${f(station[1])})"/>
${el}
${streetLabels}
${pierLabels}
${places}
</g>
</svg>`;
  return { svg, ...proj };
}

/* ── the inset: Commonwealth Pier at a larger scale ── */

/**
 * "Commonwealth Pier (Pier 5)": the pier, its shed, the head house on Northern Avenue and the freight gates,
 * at about 0.2 px a foot, framed. Returns the markup (in its own coordinates, `w` × `h`) and where the north end
 * of the shed falls in it, for the Proprietress's mark.
 */
export function pierInset(w: number, h: number) {
  const pierW = 82; // ≈ 400 ft
  const pierL = h - 118; // ≈ 1,200 ft
  const cx = w / 2 + 10;
  const top = 46;
  const shedTop = top + 10;
  const shedBot = top + pierL - 34;
  const ave = top + pierL + 22;
  const svg = `<svg class="inset" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
<defs><pattern id="ihatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><line x1="0" y1="0" x2="0" y2="5" stroke="#3c4a3e" stroke-width=".7" opacity=".5"/></pattern>
<pattern id="ibuilt" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><line x1="0" y1="0" x2="0" y2="4" stroke="${INK}" stroke-width=".6" opacity=".55"/></pattern></defs>
<rect width="${w}" height="${h}" fill="${WATER}"/>
<rect x="${cx - pierW / 2 - 14}" y="${top - 14}" width="${pierW + 28}" height="${pierL + 14}" fill="url(#ihatch)"/>
<rect x="0" y="${top + pierL}" width="${w}" height="${h - top - pierL}" fill="${PAPER}" stroke="${INK}" stroke-width="1.4"/>
<rect x="${cx - pierW / 2}" y="${top}" width="${pierW}" height="${pierL + 1}" fill="${PAPER}" stroke="${INK}" stroke-width="1.4"/>
<rect x="${cx - pierW / 2 + 9}" y="${shedTop}" width="${pierW - 18}" height="${shedBot - shedTop}" fill="url(#ibuilt)" stroke="${INK}" stroke-width="1"/>
<rect x="${cx - pierW / 2 + 4}" y="${shedBot + 4}" width="${pierW - 8}" height="${top + pierL - shedBot - 8}" fill="${PAPER}" stroke="${INK}" stroke-width="1.2"/>
${[-1, 1].map((s) => `<rect x="${cx + s * 30 - 5}" y="${top + pierL - 3}" width="10" height="6" fill="${INK}"/>`).join("")}
<path d="M0 ${ave}L${w} ${ave - 6}" stroke="${INK}" stroke-width="5"/>
${letter("NORTHERN AVE.", w / 2 + 40, ave + 16, { size: 8, bold: true, rotate: -1, seed: 201 })}
${letter("HEAD HOUSE", cx, shedBot + (top + pierL - shedBot) / 2, { size: 6, seed: 202 })}
${letter("FREIGHT GATES", cx + pierW / 2 + 8, top + pierL - 9, { size: 6, anchor: "start", seed: 203 })}
${letter("SHED", cx, (shedTop + shedBot) / 2, { size: 7, rotate: -90, seed: 204 })}
${letter("COMMONWEALTH PIER", w / 2, 15, { size: 9, bold: true, spacing: 1.25, seed: 205 })}
${letter("(PIER 5)  ENLARGED", w / 2, 29, { size: 6.5, spacing: 1.2, seed: 206 })}
${letter("400 FT.", cx - pierW / 2 - 4, top + 30, { size: 6, anchor: "end", seed: 207 })}
<path d="M${cx - pierW / 2} ${top + 20}L${cx + pierW / 2} ${top + 20}" stroke="${INK}" stroke-width=".6" stroke-dasharray="2 2"/>
<rect x="1" y="1" width="${w - 2}" height="${h - 2}" fill="none" stroke="${INK}" stroke-width="2"/>
<rect x="4.5" y="4.5" width="${w - 9}" height="${h - 9}" fill="none" stroke="${INK}" stroke-width=".7"/>
</svg>`;
  return { svg, shedNorth: [cx, shedTop + 8] as Pt, pierHead: [cx, top + pierL] as Pt };
}

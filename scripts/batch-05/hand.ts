/**
 * A pen, not a font. Draws handwriting stroke by stroke as filled ink outlines (SVG paths), for the Batch 05
 * signatures and the Proprietress's handwritten pages.
 *
 * Each letter starts from a single-line skeleton: the path a pen would follow, taken from the Hershey and
 * EMS plotter alphabets in assets/hands (see assets/hands/HANDS.md). The skeleton is never shown as it is.
 * Every writer (a `Hand`) reshapes it and draws it in their own way:
 *
 *   shape    slant, width, letter spacing, loop height (ascenders/descenders), capital size, per-letter wobble
 *   line     a baseline that wanders and climbs or falls, words joined where the pen would not lift
 *   motion   smoothing of the skeleton's corners, and a slow tremor across the stroke
 *   pen      a pointed dip pen (thick downstrokes, hairline upstrokes), a fountain pen (nearly even), or a broad
 *            nib held at an angle; pressure that varies along the stroke; a blunt start where the pen lands,
 *            a fine tail where it lifts; a little ink pooled where it touched down
 *   habits   i-dots and t-bars added after the word, as a writer does, and a flourish (paraph) under a signature
 *
 * Output is deterministic: the same text in the same hand always draws the same way.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

export type Pt = [number, number];

type Glyph = { adv: number; strokes: Pt[][] };
type Skeleton = Map<string, Glyph>;

export type SkeletonName = string;

export type Flourish = "none" | "underline" | "swash" | "loop" | "zigzag" | "double" | "hook";

export type Hand = {
  skeleton: SkeletonName;
  seed: number;
  /** Height of a lower-case x, px. */
  xHeight: number;
  /** Horizontal stretch of each letter (1 = as drawn). */
  width: number;
  /** Lean, degrees: positive leans right. */
  slant: number;
  /** Advance multiplier between letters. */
  spacing: number;
  /** Stretch of the parts above the x-height and below the baseline. */
  ascender: number;
  descender: number;
  /** Size of capitals relative to the lower case. */
  capScale: number;
  /** The line's slope, degrees: positive climbs. */
  rise: number;
  /** Wander of the baseline, px. */
  drift: number;
  /** Tremor across the stroke, px. */
  tremor: number;
  /** Letter-to-letter irregularity, 0 … 1. */
  jitter: number;
  /** Rounding of the skeleton's corners, 0 … 1. */
  smooth: number;
  nib: "pointed" | "fountain" | "broad";
  /** Hairline width, px. */
  pen: number;
  /** Extra width on downstrokes (pointed) or across the nib (broad). */
  shade: number;
  /** Broad nib angle, degrees. */
  nibAngle?: number;
  ink: string;
  /** Pen lifts: the largest gap (skeleton units) the pen bridges without lifting. */
  join: number;
  dots: "dot" | "dash" | "tick";
  flourish: Flourish;
  /** The writer's own deformation of the letterforms (skeleton units, about 0 … 40). */
  warp?: number;
  /** Ink opacity (0.8 … 1): thin ink, or ink nearly dry. */
  wet?: number;
  /**
   * Letters the writer forms differently from the skeleton: taken from another skeleton, scaled by `scale`
   * (digits written smaller than capitals, say). Used where a traced letter would misread in running text.
   */
  borrow?: { from: SkeletonName; chars: string; scale?: number }[];
};

/* ──────────────────────────────── skeletons ──────────────────────────────── */

const HANDS_DIR = path.join(process.cwd(), "scripts/batch-05/assets/hands");
const skeletons = new Map<SkeletonName, Skeleton>();

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (_, e: string) =>
    e[0] === "#" ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : (ENTITIES[e] ?? _),
  );

function loadSkeleton(name: SkeletonName): Skeleton {
  const cached = skeletons.get(name);
  if (cached) return cached;
  const svg = readFileSync(path.join(HANDS_DIR, `${name}.svg`), "utf8");
  const map: Skeleton = new Map();
  for (const m of svg.matchAll(/<glyph\s([^>]*?)\/?>/g)) {
    const attr = (k: string) => m[1].match(new RegExp(`${k}="([^"]*)"`))?.[1];
    const u = attr("unicode");
    if (u === undefined) continue;
    const ch = decode(u);
    const adv = Number(attr("horiz-adv-x") ?? 400);
    const d = attr("d") ?? "";
    const strokes: Pt[][] = [];
    for (const part of d.split("M").map((s) => s.trim()).filter(Boolean)) {
      const nums = part.replace(/L/g, " ").trim().split(/\s+/).map(Number);
      const pts: Pt[] = [];
      for (let i = 0; i + 1 < nums.length; i += 2) pts.push([nums[i], nums[i + 1]]);
      if (pts.length) strokes.push(pts);
    }
    map.set(ch, { adv, strokes });
  }
  // Calibrate: every skeleton to a true x-height of 300 units (the median top of the short lower-case letters),
  // and capitals to at most 2.4 x-heights, so writers differ by their habits and not by their source's scale.
  const tops = (chs: string) =>
    [...chs].map((c) => map.get(c)).filter((g): g is Glyph => !!g && g.strokes.length > 0).map((g) => Math.max(...g.strokes.flat().map((p) => p[1]))).sort((x, y) => x - y);
  const med = (xs: number[]) => xs[Math.floor(xs.length / 2)] ?? 300;
  const fx = 300 / med(tops("acemnorsuvwxz"));
  const capTop = med(tops("ABCDEFGHKLMNPRSTW")) * fx;
  const fc = capTop > 720 ? 720 / capTop : 1;
  for (const [ch, g] of map) {
    const f = /[A-Z]/.test(ch) ? fx * fc : fx;
    g.strokes = g.strokes.map((st) => st.map(([x, y]) => [x * f, y * f] as Pt));
    g.adv *= f;
  }
  // A long dash for the em dash, which the plotter alphabets do not have.
  map.set("—", { adv: 620, strokes: [[[40, 150], [330, 158], [580, 150]]] });
  map.set("–", { adv: 420, strokes: [[[40, 150], [380, 152]]] });
  skeletons.set(name, map);
  return map;
}

const FALLBACK: Record<string, string> = { "’": "'", "‘": "'", "“": '"', "”": '"', "×": "x", "½": "1/2" };

/* ──────────────────────────────── randomness ──────────────────────────────── */

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0), 2166136261);
/** Smooth 1-D value noise in −1 … 1. */
function noise1(seed: number) {
  const r = rng(seed);
  const table = Array.from({ length: 256 }, () => r() * 2 - 1);
  return (x: number) => {
    const i = Math.floor(x);
    const f = x - i;
    const u = f * f * (3 - 2 * f);
    return table[i & 255] * (1 - u) + table[(i + 1) & 255] * u;
  };
}
const gauss = (r: () => number) => (r() + r() + r() - 1.5) / 0.75;

/* ──────────────────────────────── geometry ──────────────────────────────── */

const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Centripetal Catmull–Rom through the points, sampled every `step` px; `tension` 0 keeps corners, 1 rounds them. */
function spline(pts: Pt[], step: number, tension: number): Pt[] {
  if (pts.length < 2) return pts.slice();
  // Remove repeated points, which would stall the spline.
  const p = pts.filter((q, i) => i === 0 || dist(q, pts[i - 1]) > 0.01);
  if (p.length < 2) return [p[0], [p[0][0] + 0.3, p[0][1]]];
  const out: Pt[] = [p[0]];
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] ?? p[i];
    const p1 = p[i];
    const p2 = p[i + 1];
    const p3 = p[i + 2] ?? p[i + 1];
    const t = tension / 2;
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) * t / 3 * 1.0, p1[1] + (p2[1] - p0[1]) * t / 3];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) * t / 3, p2[1] - (p3[1] - p1[1]) * t / 3];
    const n = Math.max(1, Math.ceil(dist(p1, p2) / step));
    for (let k = 1; k <= n; k++) {
      const s = k / n;
      const a = (1 - s) ** 3, b = 3 * (1 - s) ** 2 * s, c = 3 * (1 - s) * s * s, d = s ** 3;
      out.push([a * p1[0] + b * c1[0] + c * c2[0] + d * p2[0], a * p1[1] + b * c1[1] + c * c2[1] + d * p2[1]]);
    }
  }
  return out;
}

const fmt = (n: number) => (Math.round(n * 100) / 100).toString();

/* ──────────────────────────────── the pen ──────────────────────────────── */

type Stroke = { pts: Pt[]; kind: "letter" | "mark" | "flourish" };

/**
 * Draws one stroke as a filled outline. Width comes from the nib and the direction of travel, the writer's
 * pressure (which wanders), a blunt landing and a tapering lift.
 */
function inkStroke(stroke: Stroke, hand: Hand, seed: number): { d: string; pool?: string; box: [number, number, number, number] } {
  const pts = stroke.pts;
  const n = pts.length;
  const press = noise1(seed);
  let len = 0;
  const acc: number[] = [0];
  for (let i = 1; i < n; i++) acc.push((len += dist(pts[i], pts[i - 1])));
  const landing = Math.min(len * 0.12, hand.xHeight * 0.25);
  const lift = Math.min(len * (stroke.kind === "flourish" ? 0.45 : 0.22), hand.xHeight * (stroke.kind === "flourish" ? 3 : 0.6));
  const left: Pt[] = [];
  const right: Pt[] = [];
  const widths: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0];
    let dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    let w: number;
    if (hand.nib === "pointed") w = hand.pen * (1 + hand.shade * Math.max(0, dy) ** 1.6);
    else if (hand.nib === "broad") {
      const ang = ((hand.nibAngle ?? 35) * Math.PI) / 180;
      w = hand.pen * (1 + hand.shade * Math.abs(Math.sin(Math.atan2(dy, dx) - ang)));
    } else w = hand.pen * (1 + hand.shade * 0.35 * Math.max(0, dy));
    // pressure wanders slowly; the pen lands bluntly and lifts to a hair
    w *= 1 + 0.16 * press(acc[i] / (hand.xHeight * 0.9));
    const s = acc[i];
    if (s < landing) w *= 0.62 + 0.38 * (s / (landing || 1));
    const e = len - s;
    if (e < lift) w *= stroke.kind === "flourish" ? 0.12 + 0.88 * (e / lift) ** 0.8 : 0.3 + 0.7 * (e / lift);
    if (stroke.kind === "mark") w = hand.pen * (hand.dots === "dot" && len < hand.xHeight * 0.3 ? 2.3 : 1.25) * (1 - 0.35 * (s / (len || 1)));
    w = Math.max(w, hand.pen * 0.28);
    widths.push(w);
    left.push([pts[i][0] - dy * w * 0.5, pts[i][1] + dx * w * 0.5]);
    right.push([pts[i][0] + dy * w * 0.5, pts[i][1] - dx * w * 0.5]);
  }
  const r0 = widths[0] / 2;
  const r1 = widths[n - 1] / 2;
  let d = `M${fmt(left[0][0])} ${fmt(left[0][1])}`;
  for (let i = 1; i < n; i++) d += `L${fmt(left[i][0])} ${fmt(left[i][1])}`;
  d += `A${fmt(r1)} ${fmt(r1)} 0 0 1 ${fmt(right[n - 1][0])} ${fmt(right[n - 1][1])}`;
  for (let i = n - 2; i >= 0; i--) d += `L${fmt(right[i][0])} ${fmt(right[i][1])}`;
  d += `A${fmt(r0)} ${fmt(r0)} 0 0 1 ${fmt(left[0][0])} ${fmt(left[0][1])}Z`;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const q of [...left, ...right]) {
    x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]);
  }
  const pool = stroke.kind !== "mark" && len > hand.xHeight * 0.4
    ? `<circle cx="${fmt(pts[0][0])}" cy="${fmt(pts[0][1])}" r="${fmt(widths[0] * 0.62)}"/>`
    : undefined;
  return { d, pool, box: [x0 - 1, y0 - 1, x1 + 1, y1 + 1] };
}

/* ──────────────────────────────── writing ──────────────────────────────── */

export type Written = {
  /** SVG markup for the ink, in px, baseline at y = 0 and the first letter at x = 0. */
  body: string;
  /** Ink bounds. */
  box: [number, number, number, number];
  /** Where the pen ended the last letter (for a paraph). */
  end: Pt;
  /** Advance to the end of the text, px. */
  advance: number;
};

/**
 * Writes one line of text. `variant` changes the irregularities without changing the hand, so the same writer
 * writes the same word a little differently each time it appears.
 */
export function write(text: string, hand: Hand, opts: { variant?: number; flourish?: Flourish } = {}): Written {
  const sk = loadSkeleton(hand.skeleton);
  const r = rng(hand.seed * 7919 + hash(text) + (opts.variant ?? 0) * 104729);
  const k = hand.xHeight / 300;
  const tanSlant = Math.tan((hand.slant * Math.PI) / 180);
  const tanRise = Math.tan((hand.rise * Math.PI) / 180);
  const wander = noise1(hand.seed + 17 + (opts.variant ?? 0));
  // The writer's habitual deformation: a smooth field over the line, the same for every word they write.
  const warpX = noise1(hand.seed + 53);
  const warpY = noise1(hand.seed + 59);
  const warp = hand.warp ?? 0;
  const tremor = noise1(hand.seed + 31 + (opts.variant ?? 0));
  const tremor2 = noise1(hand.seed + 37 + (opts.variant ?? 0));

  const place = (x: number, y: number): Pt => {
    // skeleton units (y up) → px (y down), with slant, slope and the baseline's wander
    let X = x * k;
    let Y = -y * k;
    X += -Y * tanSlant;
    Y += -X * tanRise + hand.drift * wander(X / (hand.xHeight * 6));
    return [X, Y];
  };

  const strokes: Stroke[] = [];
  const marks: Stroke[] = [];
  let cursor = 0;
  let wordStart = true;
  const chars = [...text].flatMap((c) => [...(sk.has(c) ? c : (FALLBACK[c] ?? c))]);
  const borrowed = (ch: string): Glyph | undefined => {
    const b = hand.borrow?.find((x) => x.chars.includes(ch));
    const g = b && loadSkeleton(b.from).get(ch);
    if (!g) return undefined;
    const k = b.scale ?? 1;
    return k === 1 ? g : { adv: g.adv * k, strokes: g.strokes.map((st) => st.map(([x, y]) => [x * k, y * k] as Pt)) };
  };
  for (const ch of chars) {
    const g = borrowed(ch) ?? sk.get(ch) ?? sk.get("?")!;
    if (ch === " ") {
      cursor += g.adv * hand.spacing * (0.9 + r() * 0.3);
      wordStart = true;
      continue;
    }
    const cap = /[A-Z]/.test(ch);
    const sx = hand.width * (cap ? hand.capScale : 1) * (1 + gauss(r) * 0.035 * hand.jitter);
    const sy = (cap ? hand.capScale : 1) * (1 + gauss(r) * 0.05 * hand.jitter);
    const dy = gauss(r) * 9 * hand.jitter;
    const rot = gauss(r) * 0.035 * hand.jitter;
    const shapeY = (y: number) => (y > 300 ? 300 + (y - 300) * hand.ascender : y < 0 ? y * hand.descender : y);
    const glyphStrokes = g.strokes.map((s) =>
      s.map(([x, y]): Pt => {
        const wx = warp ? warp * warpX((x + cursor * 0.37) / 140 + y / 210) : 0;
        const wy = warp ? warp * 0.8 * warpY((x * 0.7 + cursor * 0.21) / 160 - y / 190) : 0;
        const yy = shapeY(y + wy) * sy + dy;
        const xx = (x + wx) * sx;
        return [cursor + xx * Math.cos(rot) - yy * Math.sin(rot), xx * Math.sin(rot) + yy * Math.cos(rot)];
      }),
    );
    for (const s of glyphStrokes) {
      const span = s.reduce((acc, p, i) => (i ? acc + dist(p, s[i - 1]) : 0), 0);
      const isMark = span < 120 && (s.length <= 3 || /[ijt!?.:;,'"]/.test(ch));
      if (isMark && /[ij]/.test(ch)) {
        // the dot: set down after the word, a little ahead of the stem
        const c = s.reduce((a, p) => [a[0] + p[0] / s.length, a[1] + p[1] / s.length], [0, 0]);
        const off = 18 + r() * 34;
        const cx = c[0] + off, cy = c[1] + 10 + r() * 30;
        const shape: Pt[] =
          hand.dots === "dash" ? [[cx - 22, cy - 6], [cx + 30, cy + 8]] : hand.dots === "tick" ? [[cx - 10, cy + 14], [cx + 14, cy - 12]] : [[cx - 7, cy - 2], [cx + 8, cy + 3]];
        marks.push({ pts: shape, kind: "mark" });
      } else if (isMark && ch === "t" && s.length <= 3) {
        marks.push({ pts: s.map(([x, y]) => [x + 10 * r(), y + 6]), kind: "mark" });
      } else {
        const prev = strokes[strokes.length - 1];
        const gap = prev ? dist(prev.pts[prev.pts.length - 1], s[0]) : Infinity;
        if (prev && !wordStart && gap < hand.join) prev.pts.push(...s);
        else strokes.push({ pts: s, kind: "letter" });
        wordStart = false;
      }
    }
    cursor += g.adv * sx * hand.spacing * (1 + gauss(r) * 0.03 * hand.jitter);
  }

  // to px, smoothed, with tremor across the stroke
  const toPx = (s: Stroke): Stroke => {
    const raw = s.pts.map(([x, y]) => place(x, y));
    const sm = spline(raw, Math.max(0.6, hand.xHeight / 22), 0.4 + hand.smooth * 0.6);
    let along = 0;
    const out = sm.map((p, i): Pt => {
      if (i) along += dist(p, sm[i - 1]);
      const a = sm[Math.max(0, i - 1)], b = sm[Math.min(sm.length - 1, i + 1)];
      const l = dist(a, b) || 1;
      const nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
      const t = hand.tremor * (tremor(along / (hand.xHeight * 0.55)) + 0.35 * tremor2(along / (hand.xHeight * 0.12)));
      return [p[0] + nx * t, p[1] + ny * t];
    });
    return { pts: out, kind: s.kind };
  };

  const drawn = [...strokes.map(toPx), ...marks.map(toPx)];
  const last = drawn.filter((s) => s.kind === "letter").at(-1);
  const end: Pt = last ? last.pts[last.pts.length - 1] : [cursor * k, 0];
  const advance = place(cursor, 0)[0];

  const flourish = opts.flourish ?? "none";
  if (flourish !== "none") drawn.push(...paraph(flourish, hand, drawn, end, r));

  let body = "";
  let pools = "";
  const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  drawn.forEach((s, i) => {
    const o = inkStroke(s, hand, hand.seed * 13 + i * 101 + (opts.variant ?? 0));
    body += `<path d="${o.d}"/>`;
    if (o.pool) pools += o.pool;
    box[0] = Math.min(box[0], o.box[0]); box[1] = Math.min(box[1], o.box[1]);
    box[2] = Math.max(box[2], o.box[2]); box[3] = Math.max(box[3], o.box[3]);
  });
  if (!drawn.length) box.splice(0, 4, 0, -hand.xHeight, 1, 0);
  // the ink: pooled where the pen touched down
  body = `<g fill="${hand.ink}" fill-opacity="${hand.wet ?? 0.94}">${body}</g>` + (pools ? `<g fill="${hand.ink}" opacity=".18">${pools}</g>` : "");
  return { body, box, end, advance };
}

/** The flourish under a signature, drawn with the same pen. */
function paraph(kind: Flourish, hand: Hand, drawn: Stroke[], end: Pt, r: () => number): Stroke[] {
  const xs = drawn.flatMap((s) => s.pts.map((p) => p[0]));
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const w = x1 - x0;
  const h = hand.xHeight;
  const base = h * (0.45 + r() * 0.25);
  const j = () => (r() - 0.5) * h * 0.25;
  const step = Math.max(0.8, h / 20);
  const curve = (pts: Pt[]): Stroke => ({ pts: spline(pts, step, 1), kind: "flourish" });
  switch (kind) {
    case "underline":
      return [curve([[x0 + w * 0.04, base + j()], [x0 + w * 0.4, base + h * 0.18 + j()], [x0 + w * 0.8, base + h * 0.12 + j()], [x1 + w * 0.06, base - h * 0.3]])];
    case "double":
      return [
        curve([[x0 + w * 0.1, base], [x0 + w * 0.5, base + h * 0.14], [x1, base - h * 0.05]]),
        curve([[x0 + w * 0.22, base + h * 0.45], [x0 + w * 0.6, base + h * 0.55 + j()], [x1 - w * 0.08, base + h * 0.36]]),
      ];
    case "swash":
      // from the last letter, out to the right, and back under the whole name
      return [curve([end, [end[0] + h * 0.9, end[1] - h * 0.2], [end[0] + h * 0.6, base + h * 0.5], [x0 + w * 0.45, base + h * 0.75 + j()], [x0 - h * 0.3, base + h * 0.3]])];
    case "loop": {
      // an underline that turns back on itself in an open loop, and runs on
      const m = x0 + w * (0.62 + r() * 0.12);
      return [curve([[x0 + w * 0.04, base + h * 0.3], [m - h * 0.4, base + h * 0.55], [m + h * 1.1, base + h * 0.1], [m + h * 0.6, base - h * 0.75], [m - h * 0.5, base - h * 0.1], [m + h * 0.4, base + h * 0.85], [x1 + h * 1.2, base + h * 0.35]])];
    }
    case "zigzag": {
      const pts: Pt[] = [[x0 + w * 0.2, base]];
      const n = 3 + Math.floor(r() * 2);
      for (let i = 1; i <= n; i++) pts.push([x0 + w * (0.2 + (0.7 * i) / n), base + (i % 2 ? h * 0.55 : -h * 0.05) + j() * 0.5]);
      return [{ pts: spline(pts, step, 0.25), kind: "flourish" }];
    }
    case "hook":
      return [curve([end, [end[0] + h * 0.5, end[1] + h * 0.35], [end[0] + h * 1.6, end[1] + h * 0.15], [end[0] + h * 2.4, end[1] - h * 0.55]])];
    default:
      return [];
  }
}

/** A complete inline SVG of written text, sized to its ink, with a little margin. */
export function svg(w: Written, opts: { pad?: number; className?: string; filter?: string } = {}) {
  const pad = opts.pad ?? 6;
  const [x0, y0, x1, y1] = w.box;
  const vw = x1 - x0 + pad * 2;
  const vh = y1 - y0 + pad * 2;
  return `<svg class="${opts.className ?? "ink"}" width="${fmt(vw)}" height="${fmt(vh)}" viewBox="${fmt(x0 - pad)} ${fmt(y0 - pad)} ${fmt(vw)} ${fmt(vh)}" style="--base:${fmt(-y0 + pad)}px" overflow="visible">${opts.filter ? `<g filter="url(#${opts.filter})">` : "<g>"}${w.body}</g></svg>`;
}

/** Writes a signature with the writer's flourish. */
export function signature(name: string, hand: Hand) {
  return write(name, hand, { flourish: hand.flourish });
}

/**
 * Writes running text into lines no wider than `maxWidth` px. Returns one Written per line; place them a line
 * apart. Words are measured in the hand itself, so the lines break where the writer would run out of room.
 */
export function paragraph(text: string, hand: Hand, maxWidth: number, opts: { variant?: number } = {}): Written[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: Written[] = [];
  let current: string[] = [];
  const v = opts.variant ?? 0;
  for (const word of words) {
    const trial = [...current, word].join(" ");
    if (current.length && write(trial, hand, { variant: v + lines.length }).advance > maxWidth) {
      lines.push(write(current.join(" "), hand, { variant: v + lines.length }));
      current = [word];
    } else current.push(word);
  }
  if (current.length) lines.push(write(current.join(" "), hand, { variant: v + lines.length }));
  return lines;
}

/**
 * Draws a freehand line through the points (px) with the writer's pen: a route, a ring, an arrow. `dash` breaks
 * it into pen strokes of about that length, with gaps of about half as much.
 */
export function draw(points: Pt[], hand: Hand, opts: { dash?: number; seed?: number; closeLoop?: boolean } = {}): string {
  const r = rng((opts.seed ?? 1) * 7717 + hand.seed);
  const wob = noise1(hand.seed + (opts.seed ?? 1) * 3);
  const base = spline(points, Math.max(0.8, hand.xHeight / 20), 1);
  let along = 0;
  const pts = base.map((p, i): Pt => {
    if (i) along += dist(p, base[i - 1]);
    return [p[0] + hand.tremor * 2 * wob(along / 40), p[1] + hand.tremor * 2 * wob(along / 40 + 50)];
  });
  const pieces: Pt[][] = [];
  if (opts.dash) {
    let cur: Pt[] = [];
    let run = 0;
    let on = true;
    let target = opts.dash * (0.8 + r() * 0.4);
    for (let i = 0; i < pts.length; i++) {
      if (i) run += dist(pts[i], pts[i - 1]);
      if (on) cur.push(pts[i]);
      if (run >= target) {
        if (on && cur.length > 1) pieces.push(cur);
        cur = [];
        run = 0;
        on = !on;
        target = on ? opts.dash * (0.8 + r() * 0.4) : opts.dash * (0.4 + r() * 0.2);
      }
    }
    if (on && cur.length > 1) pieces.push(cur);
  } else pieces.push(pts);
  return `<g fill="${hand.ink}" fill-opacity="${hand.wet ?? 0.94}">${pieces
    .map((p, i) => `<path d="${inkStroke({ pts: p, kind: "flourish" }, { ...hand, xHeight: Math.min(hand.xHeight, 6) }, hand.seed + i * 17).d}"/>`)
    .join("")}</g>`;
}

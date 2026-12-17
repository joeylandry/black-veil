/**
 * The twenty writers of the 1924 house, one hand each, by number in the Register of Members (BV-010).
 * Each is drawn by the pen in hand.ts from a letter skeleton of its own (no two writers share one), and no two
 * share a set of habits. The hands are chosen to suit the member:
 * the bankers' copybook hand, the doctor's scrawl, the stevedore's heavy backhand, the broker's racing slant.
 *
 * Every hand is cursive. The Proprietress's skeleton is traced from the hand of her signature on BV-010, and
 * Whitlock's from the hand of his Batch 03 letters, so their 1924 hands agree with their other papers.
 * The Proprietress's hand (No. 1) is also the hand of her notes on BV-030 and BV-032 and of the whole of BV-033.
 * The Banker (No. 7) is deliberately unlike the jeweler's hand of the Batch 03 letters.
 */
import type { Hand } from "./hand";

const IRON_GALL = "#2a2018"; // brown-black, as old iron-gall ink turns
const BLUE_BLACK = "#1a1f36";
const BLACK = "#16161a";
const VIOLET = "#2f2350";

const hand = (h: Partial<Hand> & Pick<Hand, "skeleton" | "seed">): Hand => ({
  xHeight: 15,
  width: 1,
  slant: 10,
  spacing: 1,
  ascender: 1.1,
  descender: 1,
  capScale: 1.15,
  rise: 0.5,
  drift: 1.8,
  tremor: 0.3,
  jitter: 0.55,
  smooth: 0.6,
  nib: "pointed",
  pen: 0.9,
  shade: 2,
  ink: BLUE_BLACK,
  join: 60,
  dots: "dot",
  flourish: "underline",
  warp: 14,
  wet: 0.94,
  ...h,
});

export const WRITERS: Record<number, Hand> = {
  // The Proprietress: a practised, generous hand; tall loops, a large capital, a long swash.
  1: hand({ skeleton: "traced-12", seed: 101, xHeight: 15, slant: 6, capScale: 1.35, ascender: 1.05, descender: 1.05, pen: 0.85, shade: 2.6, flourish: "swash", warp: 12, ink: BLUE_BLACK, rise: 1.2 }),
  // Johnson, Keeper of Records: narrow, close, controlled; a clerk's paraph.
  2: hand({ skeleton: "traced-06", seed: 202, xHeight: 15, width: 0.95, spacing: 0.96, slant: 12, pen: 0.8, shade: 2.6, flourish: "zigzag", warp: 16, ink: BLACK, jitter: 0.3, tremor: 0.2 }),
  3: hand({ skeleton: "traced-14", seed: 303, xHeight: 16, width: 1.12, slant: 5, nib: "broad", nibAngle: 30, pen: 1.0, shade: 1.6, flourish: "underline", warp: 24, ink: IRON_GALL, rise: -0.6 }),
  4: hand({ skeleton: "traced-08", seed: 404, xHeight: 15, slant: 20, ascender: 1.3, pen: 0.8, shade: 2.9, flourish: "loop", warp: 12, ink: "#141a33" }),
  5: hand({ skeleton: "traced-18", seed: 505, xHeight: 12, width: 0.9, slant: 14, nib: "fountain", pen: 1.05, shade: 0.6, flourish: "none", warp: 9, ink: VIOLET, rise: 1.5, capScale: 1.3 }),
  6: hand({ skeleton: "traced-17", seed: 606, xHeight: 16, width: 1.18, slant: 2, nib: "fountain", pen: 1.6, shade: 0.4, ascender: 0.9, flourish: "underline", warp: 20, ink: BLACK, jitter: 0.8 }),
  // The Banker: an even copybook hand, a large capital, two strokes under the name.
  7: hand({ skeleton: "HersheyScript1", seed: 707, xHeight: 14, width: 0.95, slant: 9, capScale: 1.4, pen: 0.8, shade: 2.1, flourish: "double", warp: 7, ink: "#0f1424", jitter: 0.25, tremor: 0.15 }),
  // His brother: the same schooling, a looser and faster pen.
  8: hand({ skeleton: "EMSAllure", seed: 808, xHeight: 15, width: 1.08, slant: 16, nib: "fountain", pen: 1.2, shade: 0.7, flourish: "hook", warp: 22, ink: BLUE_BLACK, jitter: 0.7, rise: 2 }),
  // The doctor: a scrawl.
  9: hand({ skeleton: "traced-19", seed: 909, xHeight: 15, width: 1.3, spacing: 1.12, slant: 26, tremor: 0.7, jitter: 1, drift: 4, nib: "fountain", pen: 1.15, shade: 0.6, flourish: "zigzag", warp: 24, ink: BLACK, smooth: 0.9, rise: 3 }),
  10: hand({ skeleton: "traced-03", seed: 1010, xHeight: 12, slant: 8, nib: "fountain", pen: 1.1, shade: 0.4, flourish: "underline", warp: 10, ink: "#202028", jitter: 0.3 }),
  // The stevedore: heavy, upright to backhanded, pressed hard.
  11: hand({ skeleton: "traced-09", seed: 1111, xHeight: 12, width: 1.15, slant: -4, nib: "fountain", pen: 2.1, shade: 0.5, jitter: 0.95, tremor: 0.5, flourish: "none", warp: 26, ink: BLACK, rise: -2 }),
  12: hand({ skeleton: "traced-11", seed: 1212, xHeight: 12, width: 1.1, slant: 12, nib: "broad", nibAngle: 40, pen: 0.9, shade: 1.8, flourish: "hook", warp: 18, ink: IRON_GALL }),
  // Whitlock: a round, quick, even hand, as in his letters of 1925–26.
  13: hand({ skeleton: "traced-07", seed: 1313, xHeight: 15, width: 1.2, slant: 6, nib: "fountain", pen: 1.55, shade: 0.3, flourish: "none", warp: 12, ink: BLUE_BLACK, smooth: 0.9 }),
  14: hand({ skeleton: "traced-15", seed: 1414, xHeight: 15, width: 1.15, slant: 4, nib: "broad", nibAngle: 45, pen: 1.0, shade: 1.7, flourish: "underline", warp: 20, ink: IRON_GALL, rise: -1 }),
  15: hand({ skeleton: "traced-01", seed: 1515, xHeight: 14, slant: 18, ascender: 1.5, descender: 1.4, pen: 0.8, shade: 3, flourish: "loop", warp: 14, ink: "#1b1d2e" }),
  16: hand({ skeleton: "traced-05", seed: 1616, xHeight: 15, width: 1.1, slant: 0, nib: "fountain", pen: 1.6, shade: 0.3, flourish: "double", warp: 12, ink: BLACK, jitter: 0.4 }),
  // The broker: fast and far over.
  17: hand({ skeleton: "traced-10", seed: 1717, xHeight: 13, width: 0.95, spacing: 1.05, slant: 22, tremor: 0.2, jitter: 0.8, pen: 0.85, shade: 2.2, flourish: "swash", warp: 26, ink: BLUE_BLACK, rise: 2.5 }),
  18: hand({ skeleton: "traced-16", seed: 1818, xHeight: 13, slant: 7, width: 1.05, ascender: 0.85, pen: 0.85, shade: 1.6, flourish: "zigzag", warp: 9, ink: IRON_GALL }),
  19: hand({ skeleton: "traced-02", seed: 1919, xHeight: 13, slant: 22, width: 0.9, ascender: 1.45, pen: 0.85, shade: 2.3, flourish: "loop", warp: 15, ink: "#18203a", capScale: 1.35 }),
  20: hand({ skeleton: "traced-13", seed: 2020, xHeight: 16, width: 1.2, slant: -6, nib: "fountain", pen: 2.0, shade: 0.4, jitter: 1, rise: 3, drift: 3, flourish: "underline", warp: 30, ink: BLACK }),
};

/** The Proprietress writing, not signing: smaller, plainer, no flourish. */
export const CASSIE_NOTES: Hand = {
  ...WRITERS[1],
  // In running text her S, N and b are the plainer copybook forms, and her figures are plain.
  borrow: [
    // (from the copperplate skeleton of No. 4, traced-08: her traced S, N and b misread in running text)
    { from: "traced-08", chars: "SNb" },
    { from: "traced-08", chars: "0123456789", scale: 1.05 },
  ],
  xHeight: 8, capScale: 0.85, ascender: 0.85, descender: 0.85, spacing: 1.06, flourish: "none", drift: 1.1, rise: 0, pen: 0.6, shade: 2.2, jitter: 0.35, warp: 6, tremor: 0.18 };

/** A Bureau official's pencil note on BV-029. */
export const BUREAU_PENCIL: Hand = { ...hand({ skeleton: "traced-04", seed: 4242 }), xHeight: 11, slant: 10, nib: "fountain", pen: 1.3, shade: 0.2, ink: "#4a4a4f", wet: 0.75, flourish: "none", warp: 14 };

/** The Special Agent in Charge's signature on BV-029. */
export const AGENT_SIGNATURE: Hand = hand({ skeleton: "EMSFelix", seed: 4343, xHeight: 13, slant: 14, nib: "fountain", pen: 1.1, shade: 0.5, flourish: "underline", warp: 20, ink: "#1d2442" });

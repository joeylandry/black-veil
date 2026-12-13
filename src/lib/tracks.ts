import type { Track } from "@/lib/db/schema";

export type { Track };

/** The two participant tracks, in display order. */
export const TRACKS: readonly { id: Track; label: string; short: string }[] = [
  { id: "swe", label: "Software Engineer", short: "SWE" },
  { id: "sa", label: "Systems Analyst", short: "SA" },
];

export function isTrack(value: unknown): value is Track {
  return value === "swe" || value === "sa";
}

export function trackLabel(track: Track | null | undefined) {
  return TRACKS.find((t) => t.id === track)?.label ?? null;
}

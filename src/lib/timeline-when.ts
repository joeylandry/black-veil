/**
 * When a My Timeline event happened, as precisely as the participant knows it, and how events are ordered.
 * Pure helpers shared by the server (sorting, validation) and the page (labels, form).
 */

export type DatePrecision = "day" | "month" | "year" | "none";
export type TimeOfDay = "morning" | "afternoon" | "evening" | "night";

/** `date` is YYYY-MM-DD (the 1st of the month / January 1st for month and year precision); `time` is HH:MM. */
export type When = { datePrecision: DatePrecision; date: string | null; timeOfDay: TimeOfDay | null; time: string | null };

export const TIMES_OF_DAY: { value: TimeOfDay; label: string; minutes: number }[] = [
  { value: "morning", label: "Morning", minutes: 6 * 60 },
  { value: "afternoon", label: "Afternoon", minutes: 12 * 60 },
  { value: "evening", label: "Evening", minutes: 18 * 60 },
  { value: "night", label: "Night", minutes: 21 * 60 },
];

/**
 * Sort key: the earliest moment the event could be, in minutes. Undated events have no key and go last.
 * A day with no time sorts at the start of that day; a rough time of day at the start of that part of the day.
 */
export function whenSortKey(w: When): number | null {
  if (w.datePrecision === "none" || !w.date) return null;
  const [y, m, d] = w.date.split("-").map(Number);
  const day = Date.UTC(y, m - 1, d) / 60000;
  if (w.datePrecision !== "day") return day;
  if (w.time) {
    const [hh, mm] = w.time.split(":").map(Number);
    return day + hh * 60 + mm;
  }
  if (w.timeOfDay) return day + (TIMES_OF_DAY.find((t) => t.value === w.timeOfDay)?.minutes ?? 0);
  return day;
}

/** Orders events by when they happened; ties and undated events keep the order they were added in. */
export function compareWhen(a: When & { sortOrder: number }, b: When & { sortOrder: number }) {
  const ka = whenSortKey(a);
  const kb = whenSortKey(b);
  if (ka === null && kb === null) return a.sortOrder - b.sortOrder;
  if (ka === null) return 1;
  if (kb === null) return -1;
  return ka - kb || a.sortOrder - b.sortOrder;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "Oct 31, 1926 · 9:40 PM", "Oct 31, 1926 · Evening", "October 1926", "1926", or "" when undated. */
export function whenLabel(w: When): string {
  if (w.datePrecision === "none" || !w.date) return "";
  const [y, m, d] = w.date.split("-").map(Number);
  if (w.datePrecision === "year") return String(y);
  if (w.datePrecision === "month") return `${MONTHS[m - 1]} ${y}`;
  const day = `${MONTHS[m - 1].slice(0, 3)} ${d}, ${y}`;
  if (w.time) {
    const [hh, mm] = w.time.split(":").map(Number);
    return `${day} · ${((hh + 11) % 12) + 1}:${String(mm).padStart(2, "0")} ${hh < 12 ? "AM" : "PM"}`;
  }
  if (w.timeOfDay) return `${day} · ${TIMES_OF_DAY.find((t) => t.value === w.timeOfDay)?.label}`;
  return day;
}

/** Brings a submitted `When` into its stored shape (month/year dates pinned to the 1st; time only for a day). */
export function normalizeWhen(w: When): When {
  if (w.datePrecision === "none" || !w.date) return { datePrecision: "none", date: null, timeOfDay: null, time: null };
  const [y, m] = w.date.split("-");
  if (w.datePrecision === "year") return { datePrecision: "year", date: `${y}-01-01`, timeOfDay: null, time: null };
  if (w.datePrecision === "month") return { datePrecision: "month", date: `${y}-${m}-01`, timeOfDay: null, time: null };
  return { datePrecision: "day", date: w.date, timeOfDay: w.time ? null : w.timeOfDay, time: w.time };
}

import type { StoryCanon } from "@/lib/db/schema";

/**
 * The single canonical story configuration for participant-facing names that are still under owner review.
 * Stored in program_settings.story_canon (editable by a Game Master in Admin → Settings); these are the
 * defaults seeded into it.
 *
 * Owner review: the 1926 Proprietor is "Johnson [A-surname TBD]". The surname must begin with A (reversing
 * A.J. → J.A.). "Archer" was rejected; "Ainsworth" was suggested but is NOT approved. Eleanor shares the surname.
 * Johnson was also the 1924 Keeper of Records (owner decision; BV-010's register lists him under Cassie by first
 * name). Batch 01 documents never mention Kit or the 1924 house.
 */
export const DEFAULT_CANON: StoryCanon = {
  victimFirstName: "Johnson",
  familySurname: "[A-surname TBD]",
  wifeFirstName: "Eleanor",
  surnameApproved: false,
  industrialistName: "[Industrialist — name TBD]",
  reviewNotes:
    "Surname pending owner approval (must begin with A; 'Archer' rejected; 'Ainsworth' suggested, not approved).",
};

export function resolveCanon(stored: Partial<StoryCanon> | null | undefined): StoryCanon {
  return { ...DEFAULT_CANON, ...(stored ?? {}) };
}

/**
 * Replaces {{victim}}, {{wife}}, {{surname}}, {{victimFirst}}, {{wifeFirst}} and {{industrialist}} tokens in
 * document text. The Industrialist has no name in the story canon yet (owner review); until one is chosen the
 * placeholder is printed where his name belongs (Batch 03).
 */
export function applyCanon(text: string, canon: StoryCanon): string {
  return text
    .replaceAll("{{victim}}", `${canon.victimFirstName} ${canon.familySurname}`)
    .replaceAll("{{wife}}", `${canon.wifeFirstName} ${canon.familySurname}`)
    .replaceAll("{{surname}}", canon.familySurname)
    .replaceAll("{{victimFirst}}", canon.victimFirstName)
    .replaceAll("{{wifeFirst}}", canon.wifeFirstName)
    .replaceAll("{{industrialist}}", canon.industrialistName ?? DEFAULT_CANON.industrialistName!);
}

/** Deeply applies canon tokens to every string in a JSON document. */
export function applyCanonDeep<T>(value: T, canon: StoryCanon): T {
  if (typeof value === "string") return applyCanon(value, canon) as T;
  if (Array.isArray(value)) return value.map((v) => applyCanonDeep(v, canon)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, applyCanonDeep(v, canon)])) as T;
  }
  return value;
}

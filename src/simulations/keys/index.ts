import "server-only";
import { S1, S2, S3, S4 } from "./s1-s4";
import { S5, S6, S7, S8 } from "./s5-s8";
import type { ActivityKeys } from "./types";

/** Answer keys by activity key. Server-only: never import from client components. */
export const KEYS: Record<string, ActivityKeys> = { ...S1, ...S2, ...S3, ...S4, ...S5, ...S6, ...S7, ...S8 };

import type { Sandbox } from "./sandbox-types";
import { TRADING } from "./trading";
import { UAT } from "./uat";

/** Every fictional database the SQL workbench can query, by schema name. */
export const SANDBOXES: Record<string, Sandbox> = { [TRADING.id]: TRADING, [UAT.id]: UAT };

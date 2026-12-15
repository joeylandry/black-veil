import type { ApiRequest, ApiResponse } from "../types";
import { accountsService } from "./accounts";
import { positionsService } from "./positions";

export const SERVICES: Record<string, (req: ApiRequest, answers: Record<string, unknown>) => ApiResponse> = {
  positions: positionsService,
  accounts: accountsService,
};

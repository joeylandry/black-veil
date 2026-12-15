import { authzRunner } from "./authz";
import { consumerRunner, legacyFeeRunner } from "./consumer";
import { orderFillRunner } from "./order-fill";
import { authHttpRunner, tradeTicketRunner } from "./trade-ticket";
import type { Runner } from "./types";

export const RUNNERS: Record<string, Runner> = {
  "order-fill": orderFillRunner,
  "trade-ticket": tradeTicketRunner,
  "auth-http": authHttpRunner,
  authz: authzRunner,
  consumer: consumerRunner,
  "legacy-fee": legacyFeeRunner,
};

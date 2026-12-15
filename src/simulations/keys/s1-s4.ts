import "server-only";
import { treeAt } from "../engine/git";
import type { ActivityKeys } from "./types";

const MANIFEST = "custody/box-07.yml";
const n = (v: unknown) => Number(v);

export const S1: Record<string, ActivityKeys> = {
  "s1-investigation": {
    provenance: { kind: "multi", answers: ["c03e5b8"] },
    authoritative: { kind: "single", answer: "9d2b6f4" },
    changes: {
      kind: "grid",
      cells: {
        vault: { kind: "Documented correction" },
        scanner: { kind: "Documented correction" },
        quote: { kind: "Formatting only" },
        scan: { kind: "Undocumented change to the record" },
        sha: { kind: "Undocumented change to the record" },
        pages: { kind: "Undocumented change to the record" },
      },
    },
    remediate: {
      kind: "terminal",
      checks: [
        { id: "branch", label: "Work done on an intake/… branch and pushed to origin", test: (s) => Object.keys(s.remote).some((b) => b.startsWith("intake/")) },
        { id: "revert", label: "The unexplained commit was reverted (not rewritten)", test: (s) => s.events.some((e) => e.kind === "revert" && e.detail.reverted?.startsWith("c03e5b8") && e.detail.branch?.startsWith("intake/")) },
        {
          id: "manifest",
          label: "The pushed manifest restores 07-004 and keeps the later valid changes",
          test: (s) =>
            Object.entries(s.remote).some(([b, sha]) => {
              if (!b.startsWith("intake/")) return false;
              const m = treeAt(s, sha)[MANIFEST] ?? "";
              return m.includes("scans/07-004_r0.tif") && !m.includes("07-004_r1_enhanced") && m.includes("accession: 07-007") && m.includes("Phase One iXH 150MP");
            }),
        },
        { id: "history", label: "No history rewritten, no force-push, main untouched", test: (s) => !s.events.some((e) => e.kind === "force-push-rejected" || (e.kind === "reset" && !e.detail.branch?.startsWith("intake/")) || (e.kind === "push" && e.detail.force === "yes") || (e.kind === "push-rejected" && e.detail.branch === "main")) && s.remote.main === s.branches.main },
      ],
    },
    "pr-flags": { kind: "linereview", flags: { "pull/14.diff": { 13: [], 22: [], 23: [] } }, neutral: { "pull/14.diff": [18, 19, 20] } },
    "pr-decision": { kind: "single", answer: "request_changes" },
    decision: { kind: "form", fields: { decision: ["Admit once the 07-004 record is restored and reviewed"] } },
  },
};

export const S2: Record<string, ActivityKeys> = {
  "s2-core": {
    model: {
      kind: "grid",
      cells: {
        cust_acct: { card: "One-to-many", fk: "accounts.customer_id" },
        acct_order: { card: "One-to-many", fk: "orders.account_id" },
        order_trade: { card: "One-to-many", fk: "trades.order_id" },
        sec_order: { card: "One-to-many", fk: "orders.security_id" },
        batch_trade: { card: "One-to-many", fk: "trades.batch_id" },
      },
    },
    "q-account": {
      kind: "sql",
      reference: "select t.trade_id, s.symbol, t.executed_qty, t.batch_id from trades t join orders o on o.order_id = t.order_id join securities s on s.security_id = o.security_id where o.account_id = 'A-10442' and t.executed_at::date = date '2026-11-13'",
    },
    "q-dupes": { kind: "sql", reference: "select venue_exec_id, count(*) as copies from trades group by venue_exec_id having count(*) > 1" },
    "q-impact": {
      kind: "sql",
      reference:
        "with d as (select venue_exec_id, min(order_id) as order_id, max(executed_qty) as qty, count(*) as n from trades group by venue_exec_id having count(*) > 1) select o.account_id, s.symbol, sum((d.n - 1) * d.qty) as over_reported from d join orders o on o.order_id = d.order_id join securities s on s.security_id = o.security_id group by o.account_id, s.symbol",
    },
    batches: { kind: "multi", answers: ["B-20261113-01", "B-20261113-01R"] },
    claims: {
      kind: "grid",
      cells: {
        seven: { verdict: "Established by the data" },
        rerun: { verdict: "Established by the data" },
        venue: { verdict: "Needs more information" },
        unique: { verdict: "Contradicted by the data" },
        a10442: { verdict: "Established by the data" },
        fees: { verdict: "Needs more information" },
      },
    },
    explain: { kind: "text" },
  },
  "s2-swe": {
    flags: {
      kind: "linereview",
      flags: {
        Jenkinsfile: { 4: ["A02 Security Misconfiguration", "A04 Cryptographic Failures", "A07 Authentication Failures"], 10: ["A08 Software or Data Integrity Failures", "A06 Insecure Design"] },
        ".github/workflows/loader-ci.yml": { 8: ["A03 Software Supply Chain Failures"], 10: ["A03 Software Supply Chain Failures", "A08 Software or Data Integrity Failures"], 13: ["A10 Mishandling of Exceptional Conditions", "A08 Software or Data Integrity Failures", "A06 Insecure Design"] },
        "compose.yaml": { 5: ["A02 Security Misconfiguration", "A04 Cryptographic Failures", "A07 Authentication Failures"], 7: ["A02 Security Misconfiguration", "A01 Broken Access Control"] },
        "terraform/rds.tf": { 7: ["A02 Security Misconfiguration", "A01 Broken Access Control"], 8: ["A04 Cryptographic Failures", "A02 Security Misconfiguration"] },
        "scripts/load-trades.sh": { 8: ["A05 Injection"] },
      },
      neutral: { "scripts/load-trades.sh": [5, 7, 6] },
    },
    fixes: { kind: "multi", answers: ["unique", "blocking", "reenable", "params", "secrets", "pin", "private"] },
    explain: { kind: "text" },
  },
  "s2-sa": {
    lineage: { kind: "order", order: ["venue", "fix", "oms", "setlx", "setld", "stmt"] },
    where: { kind: "single", answer: "setld" },
    impact: {
      kind: "grid",
      cells: {
        stmt: { affected: "Yes", severity: "High" },
        settle: { affected: "Yes", severity: "High" },
        pnl: { affected: "Yes", severity: ["Medium", "High"] },
        reg: { affected: "No", severity: "N/A" },
        screen: { affected: "No", severity: "N/A" },
      },
    },
    requirement: { kind: "form", fields: { owner: ["Settlement Operations"] } },
  },
};

const active = (i: Record<string, unknown>) => i.status === "NEW" || i.status === "PARTIALLY_FILLED";
const nf = (i: Record<string, unknown>) => n(i.filled) + n(i.exec);

export const S3: Record<string, ActivityKeys> = {
  "s3-swe": {
    fix: {
      kind: "code",
      hidden: [
        { id: "h1", name: "executionOnFilledOrderIsRejected", description: "FILLED order", input: { status: "FILLED", quantity: 100, filled: 100, exec: 10 } },
        { id: "h2", name: "overfillAcrossExecutions", description: "60/100 then 50", input: { status: "PARTIALLY_FILLED", quantity: 100, filled: 60, exec: 50 } },
        { id: "h3", name: "oneShortStaysPartial", description: "0/100 then 99", input: { status: "NEW", quantity: 100, filled: 0, exec: 99 } },
        { id: "h4", name: "lastShareCompletes", description: "99/100 then 1", input: { status: "PARTIALLY_FILLED", quantity: 100, filled: 99, exec: 1 } },
        { id: "h5", name: "cancelledUnfilledIsRejected", description: "CANCELLED 0 filled", input: { status: "CANCELLED", quantity: 50, filled: 0, exec: 10 } },
      ],
    },
    tests: {
      kind: "testcases",
      partitions: [
        { id: "partial", label: "An execution leaves the order partly filled", match: (i) => active(i) && nf(i) < n(i.quantity) },
        { id: "multi", label: "An execution completes an already partly filled order", match: (i) => active(i) && n(i.filled) > 0 && nf(i) === n(i.quantity) },
        { id: "single", label: "One execution fills the whole order", match: (i) => active(i) && n(i.filled) === 0 && nf(i) === n(i.quantity) },
        { id: "overfill", label: "An execution would overfill the order", match: (i) => active(i) && nf(i) > n(i.quantity) },
        { id: "filled", label: "An execution arrives for a FILLED order", match: (i) => i.status === "FILLED" },
        { id: "cancelled", label: "An execution arrives for a CANCELLED order", match: (i) => i.status === "CANCELLED" },
      ],
    },
    doubles: { kind: "grid", cells: { repo: { how: "Mockito mock" }, notifier: { how: "Mockito mock" }, order: { how: "Real object" }, execution: { how: "Real object" }, status: { how: "Real object" } } },
    design: { kind: "grid", cells: { terminal: { concept: "Encapsulation" }, inject: { concept: "Dependency injection / inversion" }, setter: { concept: "Design smell: weak encapsulation" }, overfill: { concept: "Inheritance" } } },
    uml: {
      kind: "diagram",
      edges: [
        { from: "OrderFillService", to: "OrderRepository" },
        { from: "OrderFillService", to: "FillNotifier" },
        { from: "OrderFillService", to: "Order" },
        { from: "OrderFillService", to: "Execution" },
        { from: "Order", to: "OrderStatus" },
        { from: "OverfillException", to: "TradeProcessingException", inherit: true },
      ],
    },
    walkthrough: { kind: "text" },
  },
  "s3-sa": {
    flow: {
      kind: "diagram",
      edges: [
        { from: "Received", to: "Validate" },
        { from: "Validate", to: "Rejected" },
        { from: "Validate", to: "Route" },
        { from: "Route", to: "Execution" },
        { from: "Execution", to: "OverfillCheck" },
        { from: "OverfillCheck", to: "Alert" },
        { from: "OverfillCheck", to: "FillCheck" },
        { from: "FillCheck", to: "PartiallyFilled" },
        { from: "PartiallyFilled", to: ["Route", "Execution"] },
        { from: "FillCheck", to: "Filled" },
        { from: "Filled", to: "Notify" },
        { from: "PartiallyFilled", to: "Notify" },
        { from: "CancelRequest", to: "Cancelled" },
      ],
      forbidden: [{ from: "Execution", to: "Filled" }],
    },
    statements: {
      kind: "grid",
      cells: {
        remain: { class: "Missing requirement" },
        visible: { class: "Missing requirement" },
        "after-cancel": { class: "Missing requirement" },
        overfill: { class: "Already documented" },
        email: { class: "Not a requirement as stated" },
        rewrite: { class: "Not a requirement as stated" },
        "buying-power": { class: "Already documented" },
      },
    },
    stories: { kind: "stories" },
    exceptions: {
      kind: "grid",
      cells: {
        overfill: { outcome: "Reject the execution and alert operations" },
        "after-cancel": { outcome: "Reject the execution and alert operations" },
        "cancel-partial": { outcome: "Cancel the remaining quantity and confirm to the client" },
        "venue-reject": { outcome: "Mark the order rejected and notify the client with the reason" },
        duplicate: { outcome: "Ignore it as already processed and log it" },
      },
    },
    summary: { kind: "text" },
  },
};

const body = (res: { body: string }) => {
  try {
    return JSON.parse(res.body) as Record<string, unknown>;
  } catch {
    return {};
  }
};

export const S4: Record<string, ActivityKeys> = {
  "s4-swe": {
    trace: { kind: "order", order: ["filter", "controller", "service", "mapper", "resultmap", "json"] },
    boundary: { kind: "single", answer: "direct-db" },
    mapping: { kind: "grid", cells: { accountId: { column: "account_id" }, symbol: { column: "symbol" }, quantity: { column: "net_quantity" }, averageCost: { column: "avg_cost" }, asOf: { column: "as_of_date" } } },
    schema: {
      kind: "grid",
      cells: {
        accountId: { type: "string", format: "(none)", required: true },
        symbol: { type: "string", format: "(none)", required: true },
        quantity: { type: "number", format: ["(none)", "double"], required: true },
        averageCost: { type: "number", format: ["double", "(none)"], required: true },
        asOf: { type: "string", format: "date", required: true },
        marketValue: { type: "number", format: ["double", "(none)"], required: false },
      },
    },
    validate: {
      kind: "api",
      goals: {
        ok: (req, res) => {
          const positions = body(res).positions as Record<string, unknown>[] | undefined;
          return req.method === "GET" && res.status === 200 && Array.isArray(positions) && positions.length > 0 && positions.every((p) => typeof p.quantity === "number");
        },
        notfound: (_req, res) => res.status === 404 && body(res).error === "ACCOUNT_NOT_FOUND",
        baddate: (_req, res) => res.status === 400,
        noauth: (_req, res) => res.status === 401,
      },
    },
    explain: { kind: "text" },
  },
  "s4-sa": {
    entities: {
      kind: "grid",
      cells: {
        customer: { kind: "Entity" },
        account: { kind: "Entity" },
        "account-number": { kind: "Attribute or value" },
        position: { kind: "Entity" },
        security: { kind: "Entity" },
        trade: { kind: "Entity" },
        "closing-price": { kind: "Attribute or value" },
        statement: { kind: "Entity" },
        "statement-pdf-layout": { kind: "Not part of the domain model" },
        "kafka-topic": { kind: "Not part of the domain model" },
      },
    },
    classes: {
      kind: "diagram",
      edges: [
        { from: "Customer", to: "Account", undirected: true, cards: { Customer: ["1"], Account: ["1..*"] } },
        { from: "Account", to: "Position", undirected: true, cards: { Account: ["1"], Position: ["0..*", "1..*"] } },
        { from: "Position", to: "Security", undirected: true, cards: { Position: ["0..*"], Security: ["1"] } },
        { from: "Account", to: "Trade", undirected: true, cards: { Account: ["1"], Trade: ["0..*"] } },
        { from: "Trade", to: "Security", undirected: true, cards: { Trade: ["0..*"], Security: ["1"] } },
        { from: "Statement", to: "Account", undirected: true, cards: { Statement: ["0..*", "1..*"], Account: ["1"] } },
      ],
    },
    sequence: {
      kind: "diagram",
      messages: [
        { from: "Scheduler", to: "StatementService" },
        { from: "StatementService", to: "PositionsAPI" },
        { from: "PositionsAPI", to: "PositionsDB" },
        { from: "PositionsDB", to: "PositionsAPI" },
        { from: "PositionsAPI", to: "StatementService" },
        { from: "StatementService", to: "MarketData" },
        { from: "MarketData", to: "StatementService" },
        { from: "StatementService", to: "DocumentStore" },
        { from: "StatementService", to: "Notification" },
      ],
      forbiddenMessages: [{ from: "StatementService", to: "PositionsDB" }],
    },
    gaps: {
      kind: "grid",
      cells: {
        db: { status: "Inconsistent with the model" },
        prices: { status: "Missing interaction" },
        notify: { status: "Missing interaction" },
        api: { status: "Consistent with the model" },
        unavailable: { status: "Undefined — needs a requirement" },
      },
    },
    validate: { kind: "text" },
  },
};

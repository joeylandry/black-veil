import "server-only";
import type { Op } from "../engine/frame";
import { decodeBearer } from "../services/accounts";
import { legacyCommission } from "../runners/consumer";
import type { ApiRequest } from "../types";
import type { ActivityKeys } from "./types";

const num = (v: unknown) => Number(v);
const qtyOf = (i: Record<string, unknown>) => (i.qty === null || i.qty === undefined || String(i.qty).trim() === "" ? null : Number(String(i.qty).trim()));

export const S5: Record<string, ActivityKeys> = {
  "s5-swe": {
    validator: {
      kind: "code",
      hidden: [
        { id: "h1", name: "sell exactly what is held", description: "SELL 500, holds 500", input: { side: "SELL", qty: "500", holdings: 500 } },
        { id: "h2", name: "sell with nothing held", description: "SELL 1, holds 0", input: { side: "SELL", qty: "1", holdings: 0 } },
        { id: "h3", name: "negative quantity", description: "BUY -3", input: { side: "BUY", qty: "-3", holdings: 0 } },
        { id: "h4", name: "smallest valid buy", description: "BUY 1", input: { side: "BUY", qty: "1", holdings: 0 } },
        { id: "h5", name: "half a share", description: "SELL 0.5, holds 10", input: { side: "SELL", qty: "0.5", holdings: 10 } },
        { id: "h6", name: "large buy, nothing held", description: "BUY 20000, holds 0", input: { side: "BUY", qty: "20000", holdings: 0 } },
      ],
    },
    security: {
      kind: "code",
      hidden: [
        { id: "h1", name: "look-alike host never gets the token", description: "https://api.itp.example.evil.test/steal", input: { kind: "interceptor", url: "https://api.itp.example.evil.test/steal", token: true } },
        { id: "h2", name: "plain http never gets the token", description: "http://api.itp.example/v6/orders", input: { kind: "interceptor", url: "http://api.itp.example/v6/orders", token: true } },
        { id: "h3", name: "API positions call carries the token", description: "https://api.itp.example/v6/positions", input: { kind: "interceptor", url: "https://api.itp.example/v6/positions", token: true } },
        { id: "h4", name: "no session goes to sign-in", description: "no token", input: { kind: "guard", token: false, expiresInSec: 0 } },
        { id: "h5", name: "session about to expire still opens", description: "expires in 1s", input: { kind: "guard", token: true, expiresInSec: 1 } },
      ],
    },
    e2e: {
      kind: "testcases",
      partitions: [
        { id: "empty", label: "Empty quantity", match: (i) => qtyOf(i) === null },
        { id: "below-one", label: "Zero or negative whole quantity", match: (i) => { const q = qtyOf(i); return q !== null && Number.isInteger(q) && q < 1; } },
        { id: "fraction", label: "Fractional quantity", match: (i) => { const q = qtyOf(i); return q !== null && !Number.isInteger(q); } },
        { id: "buy-over", label: "Buy above holdings is allowed", match: (i) => { const q = qtyOf(i); return i.side === "BUY" && q !== null && Number.isInteger(q) && q >= 1 && q > num(i.holdings); } },
        { id: "sell-equal", label: "Sell exactly the holdings (boundary)", match: (i) => { const q = qtyOf(i); return i.side === "SELL" && q !== null && q >= 1 && q === num(i.holdings); } },
        { id: "sell-over", label: "Sell above holdings", match: (i) => { const q = qtyOf(i); return i.side === "SELL" && q !== null && Number.isInteger(q) && q >= 1 && q > num(i.holdings); } },
        { id: "sell-under", label: "Sell below holdings", match: (i) => { const q = qtyOf(i); return i.side === "SELL" && q !== null && Number.isInteger(q) && q >= 1 && q < num(i.holdings); } },
      ],
    },
    locators: {
      kind: "grid",
      cells: {
        "find-qty": { how: "page.getByLabel('Quantity')" },
        submit: { how: "page.getByRole('button', { name: 'Review order' })" },
        error: { how: "expect(page.getByRole('alert')).toHaveText(/whole number/)" },
        wait: { how: "await expect(page.getByRole('heading', { name: 'Review your order' })).toBeVisible()" },
      },
    },
    summary: { kind: "text" },
  },
  "s5-sa": {
    audit: {
      kind: "linereview",
      flags: {
        "trade-ticket.component.html": {
          4: ["2.1.1 Keyboard", "4.1.2 Name, Role, Value"],
          5: ["2.1.1 Keyboard", "4.1.2 Name, Role, Value"],
          9: ["3.3.2 Labels or Instructions", "1.3.1 Info and Relationships", "4.1.2 Name, Role, Value"],
          10: ["3.3.1 Error Identification", "4.1.2 Name, Role, Value"],
          11: ["3.3.2 Labels or Instructions", "1.3.1 Info and Relationships", "4.1.2 Name, Role, Value"],
          17: ["1.4.3 Contrast (Minimum)"],
          18: ["1.1.1 Non-text Content", "2.1.1 Keyboard", "4.1.2 Name, Role, Value"],
          19: ["2.4.7 Focus Visible"],
          20: ["2.5.8 Target Size (Minimum)", "2.1.1 Keyboard", "4.1.2 Name, Role, Value"],
        },
      },
      neutral: { "trade-ticket.component.html": [3, 2] },
    },
    findings: {
      kind: "grid",
      cells: {
        fraction: { severity: "Critical" },
        "buy-blocked": { severity: "Critical" },
        "sr-errors": { severity: "Critical" },
        keyboard: { severity: "Critical" },
        expiry: { severity: "Major" },
        cancel: { severity: "Minor" },
      },
    },
    states: {
      kind: "diagram",
      edges: [
        { from: "[*]", to: "Editing" },
        { from: "Editing", to: "Review" },
        { from: "Review", to: "Editing" },
        { from: "Review", to: "Submitting" },
        { from: "Submitting", to: "Confirmed" },
        { from: "Submitting", to: "Rejected" },
        { from: "Rejected", to: "Editing" },
        { from: "Submitting", to: "Pending" },
        { from: "Confirmed", to: "Editing" },
        { from: ["Editing", "Review", "Submitting"], to: "SignIn" },
        { from: "SignIn", to: "Editing" },
      ],
      forbidden: [
        { from: "Editing", to: "Submitting" },
        { from: "Editing", to: "Confirmed" },
      ],
    },
    criteria: { kind: "stories" },
    recommend: { kind: "text" },
  },
};

const claims = (req: ApiRequest) => decodeBearer(Object.entries(req.headers).find(([k]) => k.toLowerCase() === "authorization")?.[1]).claims;
const isGet = (req: ApiRequest) => req.method === "GET" && /^\/accounts\//.test(req.path);

export const S6: Record<string, ActivityKeys> = {
  "s6-swe": {
    authz: {
      kind: "code",
      hidden: [
        { id: "h1", name: "foreign issuer is rejected", description: "iss partner-sso", input: { alg: "HS256", iss: "partner-sso", sub: "C-1022", role: "customer", expIn: 600, account: "A-10450" } },
        { id: "h2", name: "unassigned advisor is refused", description: "ADV-11 → A-10442", input: { alg: "HS256", iss: "itp-identity", sub: "ADV-11", role: "advisor", expIn: 600, account: "A-10442" } },
        { id: "h3", name: "assigned advisor, other customer", description: "ADV-07 → A-10468", input: { alg: "HS256", iss: "itp-identity", sub: "ADV-07", role: "advisor", expIn: 600, account: "A-10468" } },
        { id: "h4", name: "second account of one owner", description: "C-1022 → A-10468", input: { alg: "HS256", iss: "itp-identity", sub: "C-1022", role: "customer", expIn: 600, account: "A-10468" } },
        { id: "h5", name: "unexpected algorithm", description: "alg RS256", input: { alg: "RS256", iss: "itp-identity", sub: "C-1017", role: "customer", expIn: 600, account: "A-10442" } },
        { id: "h6", name: "expires exactly now", description: "expIn 0", input: { alg: "HS256", iss: "itp-identity", sub: "C-1017", role: "customer", expIn: 0, account: "A-10442" } },
        { id: "h7", name: "customer claiming advisor's id", description: "customer role, sub ADV-07 → A-10442", input: { alg: "HS256", iss: "itp-identity", sub: "ADV-07", role: "customer", expIn: 600, account: "A-10442" } },
      ],
    },
    jest: {
      kind: "testcases",
      partitions: [
        { id: "owner", label: "Owner reads own account", match: (i) => i.alg === "HS256" && i.iss === "itp-identity" && num(i.expIn) > 0 && i.role === "customer" && ((i.sub === "C-1017" && i.account === "A-10442") || (i.sub === "C-1022" && i.account !== "A-10442")) },
        { id: "other", label: "Customer reads another customer's account", match: (i) => i.alg === "HS256" && i.iss === "itp-identity" && num(i.expIn) > 0 && i.role === "customer" && String(i.sub).startsWith("C-") && !((i.sub === "C-1017" && i.account === "A-10442") || (i.sub === "C-1022" && i.account !== "A-10442")) },
        { id: "advisor-ok", label: "Advisor reads an assigned account", match: (i) => i.alg === "HS256" && i.iss === "itp-identity" && num(i.expIn) > 0 && i.role === "advisor" && ((i.sub === "ADV-07" && i.account !== "A-10450") || (i.sub === "ADV-11" && i.account === "A-10450")) },
        { id: "advisor-no", label: "Advisor reads an unassigned account", match: (i) => i.alg === "HS256" && i.iss === "itp-identity" && num(i.expIn) > 0 && i.role === "advisor" && String(i.sub).startsWith("ADV-") && !((i.sub === "ADV-07" && i.account !== "A-10450") || (i.sub === "ADV-11" && i.account === "A-10450")) },
        { id: "alg", label: "Token with the wrong algorithm (e.g. none)", match: (i) => i.alg !== "HS256" },
        { id: "iss", label: "Token from another issuer", match: (i) => i.alg === "HS256" && i.iss !== "itp-identity" },
        { id: "expired", label: "Expired token (including the boundary)", match: (i) => i.alg === "HS256" && i.iss === "itp-identity" && num(i.expIn) <= 0 },
      ],
    },
    probe: {
      kind: "api",
      goals: {
        own: (req, res) => { const c = claims(req); return isGet(req) && res.status === 200 && c?.role === "customer"; },
        other: (req, res) => { const c = claims(req); return isGet(req) && res.status === 403 && c?.role === "customer"; },
        forged: (req, res) => { const c = claims(req); return isGet(req) && res.status === 401 && c?.alg === "none"; },
        advisor: (req, res) => { const c = claims(req); return isGet(req) && res.status === 200 && c?.role === "advisor"; },
        login: (req, res) => req.method === "POST" && req.path.startsWith("/auth/login") && res.status === 401,
      },
    },
    review: {
      kind: "linereview",
      flags: {
        "auth/auth.service.ts": { 7: ["A09 Security Logging and Alerting Failures"], 9: ["A07 Authentication Failures"], 11: ["A07 Authentication Failures"], 12: ["A07 Authentication Failures", "A02 Security Misconfiguration"] },
        "auth/auth.module.ts": { 2: ["A04 Cryptographic Failures", "A02 Security Misconfiguration", "A07 Authentication Failures"], 4: ["A07 Authentication Failures", "A04 Cryptographic Failures", "A02 Security Misconfiguration"] },
        "openapi.yaml": { 7: ["A07 Authentication Failures"], 9: ["A01 Broken Access Control", "A07 Authentication Failures", "A02 Security Misconfiguration"], 18: ["A04 Cryptographic Failures", "A01 Broken Access Control", "A02 Security Misconfiguration"] },
      },
      neutral: { "openapi.yaml": [10, 11] },
    },
    summary: { kind: "text" },
  },
  "s6-sa": {
    mapping: {
      kind: "grid",
      cells: {
        line1: { wsdl: "AddrLine1", cobol: "CUST-ADDR-1 X(30)", risk: "Truncation" },
        city: { wsdl: "CityName", cobol: "CUST-CITY X(20)", risk: "Truncation" },
        postalCode: { wsdl: "PostCd", cobol: "CUST-ZIP 9(5)", risk: "Type mismatch — data lost" },
        country: { wsdl: "CntryCd", cobol: "CUST-CNTRY X(2)", risk: "None" },
        effectiveDate: { wsdl: "EffDt", cobol: "CUST-EFF-DT 9(8)", risk: "Format conversion required" },
      },
    },
    sequence: {
      kind: "diagram",
      messages: [
        { from: "App", to: "Gateway" },
        { from: "Gateway", to: "Identity" },
        { from: "Identity", to: "Gateway" },
        { from: "Gateway", to: "ProfileAPI" },
        { from: "ProfileAPI", to: "SOAPAdapter" },
        { from: "SOAPAdapter", to: "CUSTUPD" },
        { from: "CUSTUPD", to: "SOAPAdapter" },
        { from: "SOAPAdapter", to: "ProfileAPI" },
        { from: "ProfileAPI", to: "Kafka" },
        { from: "Kafka", to: "Notification" },
        { from: "ProfileAPI", to: ["Gateway", "App"] },
      ],
    },
    events: {
      kind: "grid",
      cells: {
        "after-commit": { decision: "Include as a requirement" },
        key: { decision: "Include as a requirement" },
        duplicates: { decision: "Include as a requirement" },
        "full-record": { decision: "Reject — incorrect or unsafe" },
        "global-order": { decision: "Reject — incorrect or unsafe" },
        failure: { decision: "Include as a requirement" },
      },
    },
    contract: {
      kind: "linereview",
      flags: {
        "profile-api.openapi.yaml": {
          3: ["Missing security requirement"],
          11: ["Constraint does not match the system of record"],
          12: ["Constraint does not match the system of record"],
          13: ["Constraint does not match the system of record"],
          15: ["Missing format"],
          17: ["Missing error response"],
        },
      },
      neutral: { "profile-api.openapi.yaml": [2, 9, 16] },
    },
    defect: { kind: "form", fields: { type: ["Data integrity"], severity: ["S1 — Critical", "S2 — Major"], component: ["CUSTUPD / CUSTREC copybook", "SOAP adapter"] } },
  },
};

const CLEAN: Op[] = [
  { kind: "drop_duplicates", cols: ["order_id"] },
  { kind: "dropna", cols: ["channel"] },
];
const FLAG: Op = { kind: "derive", name: "rejected", fn: "flag", col: "status", arg: "REJECTED" };

export const S7: Record<string, ActivityKeys> = {
  "s7-swe": {
    analyses: {
      kind: "pipeline",
      slots: {
        clean: { reference: CLEAN, compare: { set: "order_id" } },
        "by-channel": { reference: [...CLEAN, FLAG, { kind: "groupby", by: ["channel"], aggs: [{ col: "rejected", fn: "mean", as: "rate" }] }], compare: "rows" },
        "by-version": { reference: [...CLEAN, { kind: "filter", col: "channel", op: "==", value: "mobile" }, FLAG, { kind: "groupby", by: ["app_version"], aggs: [{ col: "rejected", fn: "mean", as: "rate" }] }], compare: "rows" },
        "by-hour": {
          reference: [...CLEAN, { kind: "filter", col: "app_version", op: "==", value: "4.12.0" }, FLAG, { kind: "derive", name: "hour", fn: "hour", col: "submitted_at" }, { kind: "groupby", by: ["hour"], aggs: [{ col: "rejected", fn: "mean", as: "rate" }] }],
          compare: "rows",
        },
      },
    },
    quality: { kind: "multi", answers: ["dupes", "null-channel"] },
    claims: {
      kind: "grid",
      cells: {
        "mobile-more": { verdict: "Supported" },
        "rate-19": { verdict: "Not supported" },
        version: { verdict: "Supported" },
        hour: { verdict: "Supported" },
        reason: { verdict: "Supported" },
        phone: { verdict: "Not supported" },
        churn: { verdict: "Cannot tell from this data" },
      },
    },
    note: { kind: "text" },
  },
  "s7-sa": {
    personas: {
      kind: "grid",
      cells: {
        p1: { persona: "Ana — end-of-day mobile trader" },
        p2: { persona: "Ben — periodic web investor" },
        p3: { persona: "Carol — assisted, phone-first" },
        p4: { persona: "Ana — end-of-day mobile trader" },
        p5: { persona: "Ben — periodic web investor" },
        p6: { persona: "Carol — assisted, phone-first" },
      },
    },
    journey: {
      kind: "grid",
      cells: {
        open: { pain: "Friction", source: ["Interviews", "Support summary"] },
        watchlist: { pain: "No issue observed", source: "None" },
        enter: { pain: "Friction", source: ["Interviews", "Support summary"] },
        submit: { pain: "Failure point", source: "Production data" },
        learn: { pain: "Friction", source: ["Support summary", "Interviews"] },
        support: { pain: "Friction", source: "Support summary" },
      },
    },
    moscow: {
      kind: "grid",
      cells: {
        refresh: { priority: "Must" },
        message: { priority: "Should" },
        keep: { priority: "Should" },
        push: { priority: "Could" },
        watchlist: { priority: "Won't (this release)" },
        dark: { priority: "Won't (this release)" },
      },
    },
    rice: {
      kind: "grid",
      cells: {
        refresh: { reach: 3400, impact: "3", confidence: "100%", effort: 2 },
        message: { reach: 5100, impact: ["1", "2"], confidence: "80%", effort: 1 },
        keep: { reach: 2600, impact: "1", confidence: "80%", effort: 3 },
        push: { reach: 18000, impact: "0.5", confidence: "50%", effort: 4 },
      },
    },
    recommend: { kind: "text" },
  },
};

const feeRaw = (i: Record<string, unknown>) => {
  const q = num(i.quantity);
  const notional = num(i.price) * q;
  return (q >= 1000 ? notional * 0.0015 : notional * 0.0025) + (i.channel === "PHONE" ? 25 : 0);
};
const nonPhone = (i: Record<string, unknown>) => i.channel !== "PHONE";

export const S8: Record<string, ActivityKeys> = {
  "s8-swe": {
    diagnose: { kind: "multi", answers: ["EV-070033", "EV-070034", "EV-070035"] },
    listener: {
      kind: "code",
      hidden: [
        { id: "h1", name: "tripleDelivery", description: "E1, E1, E1", input: { deliveries: "E1,E1,E1" } },
        { id: "h2", name: "fullReplay", description: "E1–E4 twice", input: { deliveries: "E1,E2,E3,E4,E1,E2,E3,E4" } },
        { id: "h3", name: "lateEventStillApplied", description: "E1, E3, E2 (producer retry reordered E2)", input: { deliveries: "E1,E3,E2" } },
      ],
    },
    characterize: {
      kind: "testcases",
      partitions: [
        { id: "minimum", label: "Minimum fee applies", match: (i) => feeRaw(i) < 4.95 },
        { id: "standard", label: "Standard rate between minimum and cap", match: (i) => nonPhone(i) && num(i.quantity) < 1000 && feeRaw(i) >= 4.95 && feeRaw(i) <= 250 },
        { id: "volume-boundary", label: "Volume rate boundary (quantity 999 or 1000)", match: (i) => num(i.quantity) === 1000 || num(i.quantity) === 999 },
        { id: "volume", label: "Volume rate (quantity ≥ 1000)", match: (i) => num(i.quantity) >= 1000 && feeRaw(i) >= 4.95 && feeRaw(i) <= 250 },
        { id: "phone", label: "Phone surcharge", match: (i) => i.channel === "PHONE" && feeRaw(i) <= 250 },
        { id: "cap", label: "Cap for web/mobile", match: (i) => nonPhone(i) && feeRaw(i) > 250 },
        { id: "phone-uncapped", label: "Phone orders are not capped (quirk)", match: (i) => i.channel === "PHONE" && feeRaw(i) > 250 },
        { id: "truncation", label: "Fractions of a cent are truncated, not rounded", match: (i) => { const f = feeRaw(i); return f > 4.95 && (f <= 250 || i.channel === "PHONE") && Math.abs(f * 100 - Math.round(f * 100)) > 1e-6 && legacyCommission(String(i.channel), num(i.quantity), num(i.price)) !== (Math.round(f * 100) / 100).toFixed(2); } },
      ],
    },
    stages: {
      kind: "order",
      before: [
        ["checkout", "secrets"], ["checkout", "build"], ["checkout", "sast"], ["checkout", "deps"],
        ["secrets", "build"], ["build", "sonar"], ["sonar", "gate"],
        ["secrets", "deploy"], ["sast", "deploy"], ["deps", "deploy"], ["gate", "deploy"],
      ],
    },
    findings: {
      kind: "grid",
      cells: {
        f1: { action: "Block the release" },
        f2: { action: "Block the release" },
        f3: { action: "Block the release" },
        f4: { action: "False positive — suppress with justification" },
        f5: { action: "Accept with a tracked ticket" },
        f6: { action: "Block the release" },
        f7: { action: "Fix in this release" },
        f8: { action: "Accept with a tracked ticket" },
      },
    },
    summary: { kind: "text" },
  },
  "s8-sa": {
    cases: { kind: "form", coverage: { field: "requirement", groups: [["REQ-1"], ["REQ-2"], ["REQ-3"], ["REQ-4"], ["REQ-5"]] } },
    "q-mismatch": {
      kind: "sql",
      reference:
        "with e as (select account_id, symbol, sum(case when side = 'BUY' then quantity else -quantity end) as expected from executions group by account_id, symbol) select p.account_id, p.symbol, p.quantity, e.expected from positions p join e on e.account_id = p.account_id and e.symbol = p.symbol where p.quantity <> e.expected",
    },
    "q-double": { kind: "sql", reference: "select event_id, count(*) as times_applied from apply_log group by event_id having count(*) > 1" },
    "q-dead": { kind: "sql", reference: "select d.event_id, e.account_id, e.symbol, d.reason from dead_letters d join executions e on e.event_id = d.event_id where d.alert_id is null" },
    results: { kind: "grid", cells: { "req-1": { result: "Fail" }, "req-2": { result: "Fail" }, "req-3": { result: "Fail" }, "req-4": { result: "Pass" }, "req-5": { result: "Fail" } } },
    defects: { kind: "form", coverage: { field: "requirement", groups: [["REQ-1", "REQ-3"], ["REQ-2"], ["REQ-5"]] } },
    recommendation: { kind: "form", fields: { decision: ["No-go — fix and re-test before release"] } },
  },
};


/**
 * Model answers for every simulation, used by the tests to prove that each activity can be completed with full
 * automatic marks and that the keys agree with the participant-facing content. Choice-type answers are derived
 * from the keys (after the content-consistency test has checked them); work products — SQL, code, tests,
 * diagrams, terminal commands, API requests and pipelines — are written out here as a participant would.
 */
import { KEYS } from "@/simulations/keys";
import type { Accept } from "@/simulations/keys/types";
import { ACTIVITIES } from "@/simulations/registry";
import { RUNNERS } from "@/simulations/runners";
import { DEMO_TOKENS } from "@/simulations/services/accounts";
import { SERVICES } from "@/simulations/services";
import type { Op } from "@/simulations/engine/frame";
import type { ApiRequest, Answers, StoryAnswer, Task, TaskAnswer } from "@/simulations/types";

const first = (a: Accept): string | number | boolean => (Array.isArray(a) ? a[0] : typeof a === "object" ? a.num : a);
const words = (s: string) => `${s} This is written out in full sentences with the evidence that supports it.`;

const SQL: Record<string, string> = {
  "s2-core/q-account":
    "select t.trade_id, s.symbol, t.executed_qty, t.batch_id from trades t join orders o on o.order_id = t.order_id join securities s on s.security_id = o.security_id where o.account_id = 'A-10442' and t.executed_at >= '2026-11-13' and t.executed_at < '2026-11-14'",
  "s2-core/q-dupes": "select venue_exec_id, count(*) as copies from trades group by venue_exec_id having count(*) > 1 order by 1",
  "s2-core/q-impact":
    "with dup as (select venue_exec_id, count(*) - 1 as extra_copies, max(executed_qty) as qty, min(order_id) as order_id from trades group by venue_exec_id having count(*) > 1) select o.account_id, s.symbol, sum(dup.extra_copies * dup.qty) as over_reported_shares from dup join orders o on o.order_id = dup.order_id join securities s on s.security_id = o.security_id group by o.account_id, s.symbol order by 1, 2",
  "s8-sa/q-mismatch":
    "select p.account_id, p.symbol, p.quantity as position_qty, x.net as expected_qty from positions p join (select account_id, symbol, sum(case side when 'BUY' then quantity else -quantity end) as net from executions group by 1, 2) x using (account_id, symbol) where p.quantity <> x.net",
  "s8-sa/q-double": "select event_id, count(*) as applied from apply_log group by event_id having count(*) > 1",
  "s8-sa/q-dead": "select e.event_id, e.account_id, e.symbol, d.reason from executions e join dead_letters d on d.event_id = e.event_id where d.alert_id is null",
};

const CODE: Record<string, Record<string, string>> = {
  "s3-swe/fix": { guard: "order.getStatus().isTerminal()", complete: "newFilled == order.getQuantity()" },
  "s5-swe/validator": { invalid: "!Number.isInteger(qty) || qty < 1", exceeds: "side == 'SELL' && qty > holdings" },
  "s5-swe/security": { attach: "req.url.startsWith(API_BASE)", allow: "auth.hasToken() && !auth.isExpired()" },
  "s6-swe/authz": {
    valid: "token.alg == 'HS256' && token.iss == 'itp-identity' && token.exp > now",
    canRead: "account.ownerId == user.sub || (user.role == 'advisor' && account.advisorId == user.sub)",
  },
  "s8-swe/listener": { skip: "processed.contains(event.getEventId())" },
};

const TESTCASES: Record<string, Record<string, string | number>[]> = {
  "s3-swe/tests": [
    { status: "NEW", quantity: 100, filled: 0, exec: 40 },
    { status: "PARTIALLY_FILLED", quantity: 100, filled: 60, exec: 40 },
    { status: "NEW", quantity: 100, filled: 0, exec: 100 },
    { status: "NEW", quantity: 100, filled: 0, exec: 120 },
    { status: "FILLED", quantity: 100, filled: 100, exec: 10 },
    { status: "CANCELLED", quantity: 100, filled: 20, exec: 10 },
  ],
  "s5-swe/e2e": [
    { side: "BUY", qty: "", holdings: 0 },
    { side: "BUY", qty: "0", holdings: 0 },
    { side: "SELL", qty: "2.5", holdings: 500 },
    { side: "BUY", qty: "300", holdings: 0 },
    { side: "SELL", qty: "500", holdings: 500 },
    { side: "SELL", qty: "501", holdings: 500 },
    { side: "SELL", qty: "100", holdings: 500 },
  ],
  "s6-swe/jest": [
    { alg: "HS256", iss: "itp-identity", expIn: 600, sub: "C-1017", role: "customer", account: "A-10442" },
    { alg: "HS256", iss: "itp-identity", expIn: 600, sub: "C-1017", role: "customer", account: "A-10450" },
    { alg: "HS256", iss: "itp-identity", expIn: 600, sub: "ADV-07", role: "advisor", account: "A-10442" },
    { alg: "HS256", iss: "itp-identity", expIn: 600, sub: "ADV-11", role: "advisor", account: "A-10442" },
    { alg: "none", iss: "itp-identity", expIn: 600, sub: "C-1022", role: "customer", account: "A-10450" },
    { alg: "HS256", iss: "partner-sso", expIn: 600, sub: "C-1022", role: "customer", account: "A-10450" },
    { alg: "HS256", iss: "itp-identity", expIn: 0, sub: "C-1017", role: "customer", account: "A-10442" },
  ],
  "s8-swe/characterize": [
    { channel: "WEB", quantity: 10, price: 10 },
    { channel: "WEB", quantity: 100, price: 50 },
    { channel: "WEB", quantity: 1000, price: 20 },
    { channel: "PHONE", quantity: 100, price: 50 },
    { channel: "WEB", quantity: 999, price: 200 },
    { channel: "PHONE", quantity: 999, price: 200 },
    { channel: "MOBILE", quantity: 7, price: 1000.3 },
  ],
};

const DIAGRAMS: Record<string, string> = {
  "s3-swe/uml": `classDiagram
  OrderFillService --> OrderRepository
  OrderFillService --> FillNotifier
  OrderFillService ..> Order
  OrderFillService ..> Execution
  Order --> OrderStatus
  TradeProcessingException <|-- OverfillException`,
  "s3-sa/flow": `flowchart TD
  Received --> Validate
  Validate -->|invalid| Rejected
  Validate -->|valid| Route
  Route --> Execution
  Execution --> OverfillCheck
  OverfillCheck -->|overfill| Alert
  OverfillCheck -->|ok| FillCheck
  FillCheck -->|remaining| PartiallyFilled
  PartiallyFilled --> Route
  FillCheck -->|complete| Filled
  Filled --> Notify
  PartiallyFilled --> Notify
  CancelRequest --> Cancelled`,
  "s4-sa/classes": `classDiagram
  Customer "1" --> "1..*" Account : holds
  Account "1" --> "0..*" Position : has
  Position "0..*" --> "1" Security : of
  Account "1" --> "0..*" Trade : records
  Trade "0..*" --> "1" Security : in
  Statement "0..*" --> "1" Account : for`,
  "s4-sa/sequence": `sequenceDiagram
  Scheduler->>StatementService: run monthly statements
  StatementService->>PositionsAPI: GET /accounts/{id}/positions
  PositionsAPI->>PositionsDB: select net positions
  PositionsDB-->>PositionsAPI: rows
  PositionsAPI-->>StatementService: positions
  StatementService->>MarketData: closing prices
  MarketData-->>StatementService: prices
  StatementService->>DocumentStore: store PDF
  StatementService->>Notification: statement available`,
  "s5-sa/states": `stateDiagram-v2
  [*] --> Editing
  Editing --> Editing : change / revalidate
  Editing --> Review : review [valid]
  Review --> Editing : back
  Review --> Submitting : confirm
  Submitting --> Confirmed : accepted
  Submitting --> Rejected : rejected
  Rejected --> Editing : edit
  Submitting --> Pending : timeout
  Confirmed --> Editing : new order
  Editing --> SignIn : session expired
  Review --> SignIn : session expired
  SignIn --> Editing : signed in`,
  "s6-sa/sequence": `sequenceDiagram
  App->>Gateway: PUT /customers/{id}/address
  Gateway->>Identity: validate token
  Identity-->>Gateway: valid
  Gateway->>ProfileAPI: PUT address
  ProfileAPI->>SOAPAdapter: UpdateAddress
  SOAPAdapter->>CUSTUPD: CUSTUPD transaction
  CUSTUPD-->>SOAPAdapter: RespCd 00
  SOAPAdapter-->>ProfileAPI: updated
  ProfileAPI->>Kafka: ProfileAddressChanged
  Kafka->>Notification: event
  ProfileAPI-->>Gateway: 200
  Gateway-->>App: 200 Address updated`,
};

const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
const API: Record<string, { goal: string; request: ApiRequest }[]> = {
  "s4-swe/validate": [
    { goal: "ok", request: { method: "GET", path: "/accounts/A-10442/positions?asOf=2026-11-13", headers: auth("demo-token"), body: "" } },
    { goal: "notfound", request: { method: "GET", path: "/accounts/A-99999/positions", headers: auth("demo-token"), body: "" } },
    { goal: "baddate", request: { method: "GET", path: "/accounts/A-10442/positions?asOf=13-11-2026", headers: auth("demo-token"), body: "" } },
    { goal: "noauth", request: { method: "GET", path: "/accounts/A-10442/positions", headers: {}, body: "" } },
  ],
  "s6-swe/probe": [
    { goal: "own", request: { method: "GET", path: "/accounts/A-10442", headers: auth(DEMO_TOKENS.customer), body: "" } },
    { goal: "other", request: { method: "GET", path: "/accounts/A-10450", headers: auth(DEMO_TOKENS.customer), body: "" } },
    { goal: "forged", request: { method: "GET", path: "/accounts/A-10450", headers: auth(DEMO_TOKENS.forged), body: "" } },
    { goal: "advisor", request: { method: "GET", path: "/accounts/A-10442", headers: auth(DEMO_TOKENS.advisor), body: "" } },
    { goal: "login", request: { method: "POST", path: "/auth/login", headers: { "Content-Type": "application/json" }, body: '{"username":"nobody","password":"guess"}' } },
  ],
};

const CLEAN: Op[] = [
  { kind: "drop_duplicates", cols: ["order_id"] },
  { kind: "dropna", cols: ["channel"] },
];
const PIPELINES: Record<string, Record<string, Op[]>> = {
  "s7-swe/analyses": {
    clean: CLEAN,
    "by-channel": [...CLEAN, { kind: "derive", name: "is_rejected", fn: "flag", col: "status", arg: "REJECTED" }, { kind: "groupby", by: ["channel"], aggs: [{ col: "is_rejected", fn: "mean", as: "rejection_rate" }, { col: "order_id", fn: "count", as: "orders" }] }],
    "by-version": [...CLEAN, { kind: "filter", col: "channel", op: "==", value: "mobile" }, { kind: "derive", name: "r", fn: "flag", col: "status", arg: "REJECTED" }, { kind: "groupby", by: ["app_version"], aggs: [{ col: "r", fn: "mean", as: "rate" }] }],
    "by-hour": [...CLEAN, { kind: "filter", col: "app_version", op: "==", value: "4.12.0" }, { kind: "derive", name: "hr", fn: "hour", col: "submitted_at" }, { kind: "derive", name: "r", fn: "flag", col: "status", arg: "REJECTED" }, { kind: "groupby", by: ["hr"], aggs: [{ col: "r", fn: "mean", as: "rate" }] }],
  },
};

const story = (role: string, want: string, benefit: string, criteria: string[]): StoryAnswer => ({ title: want, asA: role, iWant: want, soThat: benefit, criteria });
const STORIES: Record<string, StoryAnswer[]> = {
  "s3-sa/stories": [
    story("client with a working order", "to see how much of my order is filled and how much is still working", "I know my position during the day", [
      "Given an order for 100 shares with 60 filled, when I view the order, then I see 60 filled and 40 remaining with status PARTIALLY_FILLED",
      "Given the last 40 shares fill, when I view the order, then its status is FILLED",
    ]),
    story("operations analyst", "executions after a cancellation to be refused and alerted", "a cancelled order never fills", [
      "Given an order whose cancellation was confirmed, when an execution arrives, then it is rejected and operations receive an alert",
      "Given a partly filled order, when the client cancels it, then the remaining quantity is cancelled and the client receives a confirmation",
    ]),
  ],
  "s5-sa/criteria": [
    story("customer placing a trade", "the ticket to refuse quantities that are not whole shares", "I never send an order that will be rejected later", [
      "Given the quantity field is empty, when I press Review, then the error 'Enter a quantity' is shown next to the field",
      "Given I type 2.5, when I press Review, then the error 'Enter a whole number of shares' is shown and announced",
      "Given I am buying 300 shares and hold none, when I press Review, then the order moves to review",
    ]),
    story("screen-reader user", "errors announced in text", "I can tell what failed and fix it", [
      "Given an invalid quantity, when I press Review, then focus moves to the quantity field and the error text is announced as an alert",
      "Given the error is fixed, when I press Review, then the error is removed and the review step is announced",
      "Given my session expired while editing, when I sign in again, then I return to the ticket with my entries kept",
    ]),
  ],
};

const FORM_ENTRIES: Record<string, Record<string, string>[]> = {
  "s8-sa/cases": ["REQ-1", "REQ-2", "REQ-3", "REQ-4", "REQ-5"].map((r) => ({ requirement: r, title: `Verify ${r}`, steps: words("Replay the UAT events including the rebalance."), expected: words("The data shows the requirement holds.") })),
  "s8-sa/defects": ["REQ-1", "REQ-2", "REQ-5"].map((r) => ({ requirement: r, summary: `${r} fails in UAT`, severity: "S1 — Critical", steps: words("Run the validation query."), expected: words("No rows."), actual: words("Rows returned for U-2003 HLEN and U-2007 NRTH.") })),
};

function terminalCommands() {
  return ["git log --oneline", "git switch -c intake/restore-07-004", "git revert c03e5b8", "git push -u origin intake/restore-07-004"];
}

/** A complete, correct submission for one activity. */
export function modelAnswers(activityKey: string): Answers {
  const content = ACTIVITIES[activityKey];
  const keys = KEYS[activityKey];
  const answers: Answers = {};
  for (const task of content.tasks) {
    const key = keys[task.id];
    const id = `${activityKey}/${task.id}`;
    let a: TaskAnswer;
    switch (key.kind) {
      case "single":
        a = { kind: "single", value: key.answer };
        break;
      case "multi":
        a = { kind: "multi", values: [...key.answers] };
        break;
      case "grid":
        a = { kind: "grid", cells: Object.fromEntries(Object.entries(key.cells).map(([r, cols]) => [r, Object.fromEntries(Object.entries(cols).map(([c, v]) => [c, first(v)]))])) };
        break;
      case "order": {
        const items = (task as Extract<Task, { kind: "order" }>).items.map((i) => i.id);
        a = { kind: "order", order: key.order ?? items };
        break;
      }
      case "sql":
        a = { kind: "sql", query: SQL[id] };
        break;
      case "code":
        a = { kind: "code", slots: CODE[id] };
        break;
      case "testcases": {
        const t = task as Extract<Task, { kind: "testcases" }>;
        a = { kind: "testcases", rows: TESTCASES[id].map((r) => ({ ...r, expected: RUNNERS[t.runner].reference(r) })) };
        break;
      }
      case "diagram":
        a = { kind: "diagram", source: DIAGRAMS[id] };
        break;
      case "text":
        a = { kind: "text", text: words("Model explanation.") };
        break;
      case "stories":
        a = { kind: "stories", stories: STORIES[id] };
        break;
      case "form": {
        const t = task as Extract<Task, { kind: "form" }>;
        const entries = FORM_ENTRIES[id] ?? [Object.fromEntries(t.fields.map((f) => [f.id, key.fields?.[f.id]?.[0] ?? (f.options ? f.options[0] : words(f.label))]))];
        a = { kind: "form", entries };
        break;
      }
      case "linereview":
        a = { kind: "linereview", flags: Object.entries(key.flags).flatMap(([file, lines]) => Object.entries(lines).map(([line, cats]) => ({ file, line: Number(line), category: cats[0] }))) };
        break;
      case "terminal":
        a = { kind: "terminal", commands: terminalCommands() };
        break;
      case "api":
        a = { kind: "api", history: [], goals: {} };
        break;
      case "pipeline":
        a = { kind: "pipeline", slots: PIPELINES[id] };
        break;
    }
    answers[task.id] = a;
  }
  // API requests run against the participant's own answers (e.g. their corrected resultMap or guards).
  for (const task of content.tasks) {
    if (task.kind !== "api") continue;
    const history = API[`${activityKey}/${task.id}`].map(({ request }) => ({ request, response: SERVICES[task.service](request, answers as Record<string, unknown>), at: "2026-12-15T10:00:00Z" }));
    answers[task.id] = { kind: "api", history, goals: Object.fromEntries(API[`${activityKey}/${task.id}`].map((g, i) => [g.goal, i])) };
  }
  return answers;
}

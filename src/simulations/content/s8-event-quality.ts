import type { ActivityContent, EventRecord, QualityReport, StageContent } from "../types";

/*
 * Restoration VIII — The Event Processing and Quality Investigation. Track-specific; the most integrated
 * simulation. Tests Week 8: SWE Kafka (consumer groups, offsets, redelivery, idempotency), SonarQube quality gates,
 * Jenkins pipelines, SAST / dependency / secret scanning, characterization tests for legacy code; SA UAT planning
 * and execution, test cases, JIRA-style defects, SQL test-data validation, a UAT recommendation.
 */

const INCIDENT = `# Incident ITP-INC-2307 — positions out of step with executions

**Opened:** Wed Dec 2 2026 10:20 · **Service:** positions-updater 1.9 (Spring Kafka consumer, group \`positions-updater\`)

Reconciliation found positions that do not match the executions behind them. At 09:58 the consumer group
rebalanced while instance 0 was processing partition 1. Release **2.0** ("idempotent processing") is in the
pipeline; the pipeline is red.

\`max.poll.interval.ms\` = 30000 · \`enable.auto.commit\` = false · offsets are committed after each poll batch.
`;

const rec = (offset: number, id: string, account: string, symbol: string, side: string, qty: number, seq: number, t: string): EventRecord => ({
  partition: 1,
  offset,
  key: account,
  timestamp: `2026-12-02T09:${t}Z`,
  value: { eventId: id, accountId: account, symbol, side, quantity: qty, sequenceNo: seq },
});

const TOPIC = {
  name: "trade.executions",
  partitions: 3,
  committed: { 0: 318, 1: 42, 2: 291 },
  records: [
    rec(40, "EV-070031", "U-2004", "BRKL", "BUY", 50, 6, "57:41"),
    rec(41, "EV-070032", "U-2007", "GRNB", "SELL", 25, 4, "57:49"),
    rec(42, "EV-070033", "U-2007", "NRTH", "BUY", 100, 5, "57:52"),
    rec(43, "EV-070034", "U-2003", "HLEN", "BUY", 100, 3, "57:55"),
    rec(44, "EV-070035", "U-2004", "ASPN", "SELL", 10, 7, "57:58"),
    rec(45, "EV-070036", "U-2011", "MRDN", "BUY", 150, 2, "58:10"),
  ],
};

const CONSUMER_LOG = [
  "09:57:41 positions-updater-0 [p1] poll → 5 records (offsets 40–44)",
  "09:57:41 positions-updater-0 [p1] offset 40 EV-070031 applied",
  "09:57:49 positions-updater-0 [p1] offset 41 EV-070032 applied",
  "09:57:50 positions-updater-0 [p1] commitSync offset 42 ok",
  "09:57:52 positions-updater-0 [p1] offset 42 EV-070033 applied",
  "09:57:55 positions-updater-0 [p1] offset 43 EV-070034 applied",
  "09:58:21 positions-updater-0 [p1] offset 44 EV-070035 applied (pricing lookup took 26.4 s)",
  "09:58:22 positions-updater-0 commitSync failed: CommitFailedException — group has rebalanced (max.poll.interval.ms exceeded)",
  "09:58:22 group positions-updater rebalanced: partition 1 → positions-updater-1",
  "09:58:23 positions-updater-1 [p1] resuming from committed offset 42",
  "09:58:23 positions-updater-1 [p1] offset 42 EV-070033 applied",
  "09:58:23 positions-updater-1 [p1] offset 43 EV-070034 applied",
  "09:58:23 positions-updater-1 [p1] offset 44 EV-070035 applied",
  "09:58:24 positions-updater-1 [p1] offset 45 EV-070036 applied",
  "09:58:24 positions-updater-1 [p1] commitSync offset 46 ok",
];

const QUALITY: QualityReport = {
  pipeline: [
    { stage: "Checkout", status: "passed", duration: "4s" },
    { stage: "Build & unit tests", status: "passed", duration: "1m 52s" },
    { stage: "SonarQube analysis", status: "passed", duration: "48s" },
    { stage: "Quality gate", status: "failed", duration: "6s", note: "2 conditions failed" },
    { stage: "SAST (Semgrep)", status: "failed", duration: "31s", note: "1 high" },
    { stage: "Dependency scan (OWASP dependency-check)", status: "failed", duration: "1m 04s", note: "1 critical" },
    { stage: "Secret scan (gitleaks)", status: "failed", duration: "7s", note: "1 secret" },
    { stage: "Deploy to UAT", status: "skipped", duration: "—" },
  ],
  gate: [
    { metric: "Coverage on new code", operator: "<", threshold: "80%", actual: "61.4%", status: "failed" },
    { metric: "New bugs", operator: ">", threshold: "0", actual: "1", status: "failed" },
    { metric: "Duplicated lines on new code", operator: ">", threshold: "3%", actual: "1.2%", status: "passed" },
    { metric: "Security hotspots reviewed", operator: "<", threshold: "100%", actual: "100%", status: "passed" },
  ],
  findings: [
    { id: "F1", tool: "gitleaks", type: "Secret", severity: "High", location: "src/main/resources/application-uat.yml:14", message: "Kafka SASL password committed in plain text" },
    { id: "F2", tool: "Semgrep", type: "SAST", severity: "High", location: "PositionRepository.java:57", message: "SQL built by string concatenation with event.getSymbol() (injection)" },
    { id: "F3", tool: "dependency-check", type: "Dependency", severity: "Critical", location: "pom.xml — kafka-clients 3.4.0", message: "CVE in a shipped, reachable library; fixed in 3.4.1" },
    { id: "F4", tool: "Semgrep", type: "SAST", severity: "Medium", location: "src/test/java/fixtures/EventFixtures.java:12", message: "java.util.Random used — not cryptographically secure (test data generator)" },
    { id: "F5", tool: "SonarQube", type: "Code smell", severity: "Major", location: "LegacyCommission.java:8", message: "Cognitive complexity 22 (limit 15)" },
    { id: "F6", tool: "SonarQube", type: "Bug", severity: "Major", location: "ExecutionListener.java:41", message: "Acknowledgment called before the transaction commits" },
    { id: "F7", tool: "Semgrep", type: "SAST", severity: "Medium", location: "ExecutionListener.java:33", message: "Untrusted event field written to the log without neutralisation (log injection)" },
    { id: "F8", tool: "dependency-check", type: "Dependency", severity: "Medium", location: "pom.xml — maven-site-plugin (build only)", message: "CVE in a build-time plugin not shipped in the artifact" },
  ],
};

const POLICY = `# Release quality policy (ITP engineering)

- **Block the release:** committed secrets; Critical/High vulnerabilities in shipped code or reachable dependencies;
  any failed quality-gate condition.
- **Fix in this release (does not block):** Medium findings in shipped code.
- **Accept with a tracked ticket:** maintainability findings, and vulnerabilities in components that are not shipped.
- **False positive — suppress with justification:** the rule does not apply in this context (e.g. test-only code
  where the flagged property is irrelevant). Requires a written justification in the suppression.
`;

const LISTENER_TEMPLATE = `@Component
class ExecutionListener {
    private final PositionService positions;
    private final ProcessedEventRepository processed;   // processed.contains(eventId)

    @KafkaListener(topics = "trade.executions", groupId = "positions-updater")
    @Transactional
    public void onExecution(ExecutionEvent event, Acknowledgment ack) {
        Position position = positions.lockFor(event.getAccountId(), event.getSymbol());
        if (⟦skip⟧) {
            log.info("duplicate delivery skipped");
            ack.acknowledge();
            return;
        }
        positions.apply(position, event);         // quantity ± event.getQuantity(); lastSequenceNo = event.getSequenceNo()
        processed.record(event.getEventId());      // same transaction as the position update
        ack.acknowledge();
    }
}
`;

const LEGACY = `// LegacyCommission.java — ported line by line from the 2009 COBOL routine COMMCALC.
// Statements and fee disclosures depend on its exact output. Do not change without characterization tests.
static BigDecimal commission(String channel, int quantity, BigDecimal price) {
    BigDecimal notional = price.multiply(BigDecimal.valueOf(quantity));
    BigDecimal fee = quantity >= 1000
        ? notional.multiply(new BigDecimal("0.0015"))
        : notional.multiply(new BigDecimal("0.0025"));
    if (channel.equals("PHONE")) fee = fee.add(new BigDecimal("25.00"));
    if (fee.compareTo(new BigDecimal("4.95")) < 0) fee = new BigDecimal("4.95");
    if (fee.compareTo(new BigDecimal("250")) > 0 && !channel.equals("PHONE")) fee = new BigDecimal("250");
    return fee.setScale(2, RoundingMode.DOWN);
}
`;

const swe: ActivityContent = {
  key: "s8-swe",
  stage: 8,
  part: "swe",
  track: "swe",
  title: "Exactly Once",
  role: "Software Engineer, post-trade platform",
  minutes: 20,
  contentVersion: 1,
  intro: {
    epigraph: { text: "A record entered twice is as false as a record never entered.", source: "Restoration Desk working notes" },
    narrative: `The last box before the final file holds the institution's daybooks — events written down as they happened, one after another. The Restoration Desk will only trust a reconstruction of events from a platform that can process its own events exactly once.

This morning the ITP's positions drifted from the executions behind them, and the release meant to fix it cannot get through its own pipeline.`,
    briefing: "You have the incident, the trade.executions topic with its committed offsets and the consumer log, the 2.0 listener code, a legacy commission routine that 2.0 refactors, and the pipeline's quality report with the release policy. Diagnose the duplicate processing, make the listener idempotent, pin the legacy behaviour with characterization tests, and decide what blocks the release.",
    objective: "Make event processing safe against redelivery and decide, by policy, whether release 2.0 can ship.",
    deliverables: ["The events applied twice", "An idempotent listener", "Characterization tests for the legacy routine", "A fail-fast pipeline order", "A decision for each quality finding", "A release summary"],
  },
  tools: [
    "The topic viewer shows a recorded slice of the simulated trade.executions topic; there is no live Kafka broker.",
    "“Run tests” evaluates your Java condition with the Restoration Bench expression runner inside a model of the listener. It is not a JVM. Running the legacy routine shows its current output computed by a faithful model of the code.",
  ],
  resources: [
    { id: "incident", title: "Incident ITP-INC-2307", kind: "doc", body: INCIDENT },
    { id: "topic", title: "trade.executions", kind: "events", topics: [TOPIC], consumerLog: CONSUMER_LOG },
    { id: "quality", title: "Pipeline & quality report", kind: "quality", quality: QUALITY },
    { id: "policy", title: "Release quality policy", kind: "doc", body: POLICY },
    { id: "legacy", title: "LegacyCommission.java", kind: "files", files: [{ path: "LegacyCommission.java", language: "java", content: LEGACY }] },
  ],
  tasks: [
    {
      id: "diagnose",
      kind: "multi",
      title: "Which events were applied twice?",
      points: 10,
      prompt: "Using the committed offsets and the consumer log, select **every event that was applied to positions twice**.",
      options: TOPIC.records.map((r) => ({ id: String(r.value.eventId), label: `${r.value.eventId} · offset ${r.offset} · ${r.key} ${r.value.side} ${r.value.quantity} ${r.value.symbol}` })),
      why: "Kafka gives at-least-once delivery: anything processed after the last committed offset is delivered again after a rebalance. Reading offsets against the log tells you exactly what was replayed.",
    },
    {
      id: "listener",
      kind: "code",
      title: "Make the listener idempotent",
      points: 25,
      runner: "consumer",
      language: "java",
      fileName: "ExecutionListener.java",
      template: LISTENER_TEMPLATE,
      slots: [{ id: "skip", label: "When has this event already been applied?", initial: "event.getSequenceNo() == position.getLastSequenceNo()" }],
      tests: [
        { id: "c1", name: "eachEventOnce", description: "E1, E2, E3", input: { deliveries: "E1,E2,E3" } },
        { id: "c2", name: "immediateRedelivery", description: "E1, E2, E2, E3", input: { deliveries: "E1,E2,E2,E3" } },
        { id: "c3", name: "rebalanceReplaysBatch", description: "E1, E2, E3, E2, E3, E4", input: { deliveries: "E1,E2,E3,E2,E3,E4" } },
      ],
      context: "Events: E1 BUY 100 (seq 1) · E2 BUY 50 (seq 2) · E3 SELL 30 (seq 3) · E4 BUY 10 (seq 4). Expected: c1 quantity=120 · c2 quantity=120 · c3 quantity=130. Available: `event.getEventId()`, `event.getSequenceNo()`, `position.getLastSequenceNo()`, `processed.contains(id)`.",
      prompt: "Release 2.0's duplicate check is below. Run the tests, then rewrite the condition so **every redelivery is skipped and every new event is applied once**.",
      why: "With at-least-once delivery, correctness comes from idempotent consumers: recording what was applied in the same transaction as its effect.",
    },
    {
      id: "characterize",
      kind: "testcases",
      title: "Characterization tests",
      points: 20,
      runner: "legacy-fee",
      minRows: 5,
      maxRows: 12,
      fields: [
        { id: "channel", label: "Channel", type: "select", options: ["WEB", "MOBILE", "PHONE"] },
        { id: "quantity", label: "Quantity", type: "number", min: 1 },
        { id: "price", label: "Price", type: "number", min: 0.01, step: 0.01 },
      ],
      outcomes: [],
      prompt: "2.0 refactors `LegacyCommission` to reduce its complexity. Before anyone touches it, write **characterization tests**: choose inputs that exercise every branch and boundary, run the routine, and record **exactly what it returns today** — quirks included.",
      why: "Characterization tests pin down what legacy code actually does, so a refactor can prove it changed nothing — even behaviour that looks wrong but that statements depend on.",
    },
    {
      id: "stages",
      kind: "order",
      title: "Fail fast",
      points: 10,
      prompt: "Reorder the Jenkins stages so the cheapest checks fail first, every gate runs **before** anything is deployed, and the quality gate waits for the analysis it judges.",
      items: [
        { id: "checkout", label: "Checkout" },
        { id: "secrets", label: "Secret scan (gitleaks)" },
        { id: "build", label: "Build & unit tests" },
        { id: "sast", label: "SAST (Semgrep)" },
        { id: "deps", label: "Dependency scan" },
        { id: "sonar", label: "SonarQube analysis" },
        { id: "gate", label: "Quality gate" },
        { id: "deploy", label: "Deploy to UAT" },
      ],
      why: "A pipeline is a series of gates; ordering them cheapest-first gives fast feedback, and nothing reaches an environment until every gate has passed.",
    },
    {
      id: "findings",
      kind: "grid",
      title: "Decide each finding",
      points: 15,
      prompt: "Apply the **release quality policy** to each finding in the report.",
      rows: QUALITY.findings.map((f) => ({ id: f.id.toLowerCase(), label: `${f.id} · ${f.type} · ${f.message}` })),
      columns: [{ id: "action", label: "Action", type: "select", options: ["Block the release", "Fix in this release", "Accept with a tracked ticket", "False positive — suppress with justification"] }],
      why: "Quality gates only protect production when their outcomes are applied consistently, by policy rather than by deadline pressure.",
    },
    {
      id: "summary",
      kind: "text",
      title: "Release summary",
      points: 0,
      minWords: 80,
      prompt: "Write the release summary for 2.0: **root cause of ITP-INC-2307, how the idempotent listener and characterization tests reduce risk, what blocks the release now and what must happen before it ships**.",
      review: { max: 20, criteria: [{ id: "cause", label: "Root cause", description: "Slow processing exceeded max.poll.interval.ms, commit failed, rebalance redelivered offsets 42–44; consumer not idempotent.", max: 7 }, { id: "fix", label: "Fix and assurance", description: "Processed-event record in the same transaction; ack after commit (F6); characterization tests before refactor.", max: 7 }, { id: "release", label: "Release decision", description: "Lists the blockers by policy (secret, SAST injection, critical CVE, gate) and the path to green.", max: 6 }] },
      why: "A release decision is a risk statement; it should say what is fixed, what is proven and what still stands in the way.",
    },
  ],
  outcome: "**Every event counts once.** Redelivery no longer corrupts positions, the legacy fee behaviour is pinned before anyone changes it, and the release will ship only when its gates say it is safe.",
};

const UAT_PLAN = `# UAT — positions-updater 2.0 ("idempotent processing")

**Environment:** UAT, Dec 2 2026 run · **Data:** 140 execution events replayed through \`trade.executions\`, including a
forced consumer rebalance at 11:05 and events produced with **schema v4** (new field \`venueRef\`).

| Requirement | Statement |
| --- | --- |
| REQ-1 | Each execution event is applied to positions **exactly once**, including after redelivery. |
| REQ-2 | An event that cannot be processed goes to the dead-letter table **and raises an operations alert**. |
| REQ-3 | A position's quantity equals the sum of its BUY minus SELL executions (account + symbol). |
| REQ-4 | A position's \`last_sequence_no\` is the highest sequence number among the events applied to it. |
| REQ-5 | Events produced with schema v4 (with \`venueRef\`) are processed. |

Exit criteria: all REQs pass, or failures are accepted by the product owner. REQ-1 and REQ-3 are **critical**.
`;

const sa: ActivityContent = {
  key: "s8-sa",
  stage: 8,
  part: "sa",
  track: "sa",
  title: "User Acceptance",
  role: "Systems Analyst, UAT lead",
  minutes: 20,
  contentVersion: 1,
  intro: {
    epigraph: { text: "A record entered twice is as false as a record never entered.", source: "Restoration Desk working notes" },
    narrative: `The last box before the final file holds the institution's daybooks — events written down as they happened, one after another. The Restoration Desk will only trust a reconstruction of events once the ITP has proven, in acceptance testing, that its own events are recorded faithfully.

Release 2.0 of the positions-updater claims to fix duplicate processing. You lead its user acceptance test.`,
    briefing: "You have the UAT plan with five requirements and read-only SQL access to the UAT database after the test run. Write the test cases, validate the data with SQL, record the results, raise the defects and make the UAT recommendation.",
    objective: "Determine, from evidence, whether positions-updater 2.0 meets its acceptance criteria — and say whether it should go live.",
    deliverables: ["UAT test cases", "SQL validation of the test data", "Results per requirement", "JIRA-style defects", "A UAT recommendation"],
  },
  tools: ["The SQL workbench runs read-only queries against a real PostgreSQL database containing the UAT run's tables. Your queries cannot change data."],
  resources: [
    { id: "plan", title: "UAT plan", kind: "doc", body: UAT_PLAN },
    { id: "schema", title: "UAT database", kind: "schema", sandbox: "uat", note: "Read-only. `executions` is what was sent; `positions` and `apply_log` are what the updater did; `dead_letters` is what it refused." },
  ],
  tasks: [
    {
      id: "cases",
      kind: "form",
      title: "UAT test cases",
      points: 10,
      repeat: { min: 4, max: 8, noun: "test case" },
      prompt: "Write the UAT test cases you will execute. Each must trace to a requirement and have an observable expected result. **Every requirement needs at least one test case.**",
      fields: [
        { id: "requirement", label: "Requirement", type: "select", options: ["REQ-1", "REQ-2", "REQ-3", "REQ-4", "REQ-5"] },
        { id: "title", label: "Title", type: "text" },
        { id: "steps", label: "Steps and test data", type: "textarea" },
        { id: "expected", label: "Expected result", type: "textarea" },
      ],
      review: { max: 15, criteria: [{ id: "traceable", label: "Traceable and specific", description: "Each case targets one requirement with concrete data (rebalance, schema v4 event, account/symbol).", max: 8 }, { id: "observable", label: "Observable results", description: "Expected results can be checked in the data (counts, sums, alert_id).", max: 7 }] },
      why: "Acceptance tests are only as good as their traceability: every requirement covered, every result observable.",
    },
    {
      id: "q-mismatch",
      kind: "sql",
      title: "Validate positions (REQ-3)",
      points: 15,
      sandbox: "uat",
      starter: "select p.account_id, p.symbol, p.quantity\nfrom positions p\nlimit 20;",
      expect: "Return every position whose `quantity` differs from the net executed quantity for that account and symbol. Include `account_id`, `symbol`, the position's quantity and the expected quantity.",
      prompt: "Write a query that **finds every position that disagrees with its executions**.",
      why: "Reconciling a derived table against its source of truth is the most direct test of a data-processing requirement.",
    },
    {
      id: "q-double",
      kind: "sql",
      title: "Find repeated processing (REQ-1)",
      points: 10,
      sandbox: "uat",
      starter: "select event_id, applied_at, consumer_instance\nfrom apply_log\nlimit 20;",
      expect: "Return each `event_id` that was applied more than once, with the number of times it was applied.",
      prompt: "Write a query that **finds every event applied more than once**.",
      why: "Duplicate detection by grouping on the business key is how “exactly once” is verified, not assumed.",
    },
    {
      id: "q-dead",
      kind: "sql",
      title: "Check dead letters (REQ-2, REQ-5)",
      points: 10,
      sandbox: "uat",
      starter: "select *\nfrom dead_letters;",
      expect: "Return each dead-lettered event that has **no operations alert**, with its account, symbol and the reason it was refused.",
      prompt: "Write a query that **finds dead-lettered events without an alert**, joined to the execution they came from.",
      why: "Failure handling is a requirement too; checking that failures are visible is part of acceptance.",
    },
    {
      id: "results",
      kind: "grid",
      title: "Record the results",
      points: 15,
      prompt: "Record the UAT result for each requirement, based on your test data validation.",
      rows: ["REQ-1", "REQ-2", "REQ-3", "REQ-4", "REQ-5"].map((r) => ({ id: r.toLowerCase(), label: r })),
      columns: [{ id: "result", label: "Result", type: "select", options: ["Pass", "Fail", "Blocked"] }],
      why: "Results must follow from evidence; a requirement passes only when the data shows it does.",
    },
    {
      id: "defects",
      kind: "form",
      title: "Raise the defects",
      points: 10,
      repeat: { min: 1, max: 5, noun: "defect" },
      prompt: "Raise a JIRA-style defect for **each failed requirement** (one defect per root problem). Include the SQL evidence.",
      fields: [
        { id: "requirement", label: "Fails requirement", type: "select", options: ["REQ-1", "REQ-2", "REQ-3", "REQ-4", "REQ-5"] },
        { id: "summary", label: "Summary", type: "text" },
        { id: "severity", label: "Severity", type: "select", options: ["S1 — Critical", "S2 — Major", "S3 — Minor", "S4 — Trivial"] },
        { id: "steps", label: "Steps to reproduce", type: "textarea" },
        { id: "expected", label: "Expected", type: "textarea" },
        { id: "actual", label: "Actual (with evidence)", type: "textarea" },
      ],
      review: { max: 15, criteria: [{ id: "evidence", label: "Evidence", description: "Cites concrete rows (U-2003 HLEN, U-2007 NRTH, U-2010 MRDN) and the query used.", max: 8 }, { id: "quality", label: "Defect quality", description: "One root problem per defect, reproducible steps, severity justified by REQ criticality.", max: 7 }] },
      why: "A defect that names its evidence and requirement gets fixed; one that says “positions wrong” gets bounced.",
    },
    {
      id: "recommendation",
      kind: "form",
      title: "UAT recommendation",
      points: 5,
      prompt: "Make your recommendation to the product owner.",
      fields: [
        { id: "decision", label: "Recommendation", type: "select", options: ["Go — release as tested", "Go with conditions — release and fix the defects afterwards", "No-go — fix and re-test before release"] },
        { id: "rationale", label: "Rationale, against the exit criteria", type: "textarea" },
      ],
      review: { max: 10, criteria: [{ id: "criteria", label: "Exit criteria", description: "Applies the exit criteria: critical REQ-1/REQ-3 failed; names what re-test must show.", max: 6 }, { id: "clarity", label: "Clarity", description: "A clear decision a product owner can act on, with risks of the alternative.", max: 4 }] },
      why: "UAT ends in a decision. The analyst's job is to make it clear, evidence-based and tied to the agreed exit criteria.",
    },
  ],
  outcome: "**The daybook is tested.** The release's claims have been checked against its data, its failures are documented with evidence, and the go-live decision rests on the agreed criteria.",
};

export const STAGE_8: StageContent = {
  position: 8,
  numeral: "VIII",
  title: "The Event Processing and Quality Investigation",
  description: "Events were recorded twice, and the release meant to fix it cannot pass its own checks. Investigate how the platform processes what happens — and how it proves its work is sound.",
  config: "track_specific",
  internalLabel: "Program week 9 · tests Week 8: SWE Kafka, SonarQube, Jenkins gates, SAST/dependency/secret scanning, characterization tests; SA UAT, test cases, defects, SQL test-data validation",
  activities: [swe, sa],
};

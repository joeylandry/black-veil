import type { ActivityContent, StageContent } from "../types";

/*
 * Restoration II — The Trading Data Discrepancy. A shared core for both tracks plus a short extension for each
 * track. Tests the Week 2 curriculum: life of a trade, relational modelling, PostgreSQL/ANSI SQL, data quality,
 * batch/lineage (SA) and engineering practices / OWASP Top 10 2025 (SWE).
 */

const COMPLAINT = `# Client service case CS-48812

**Account:** A-10442 · Calder & Wynn Family Trust (Advised)
**Received:** Mon Nov 16 2026, 09:12 · **Channel:** Advisor phone call

> "The trust's statement shows a purchase of **600 shares of NRTH** on Friday the 13th. The trustees authorised
> **300**. The order confirmation we received on Friday also says 300. Which number is right?"

The advisor confirms: one order, 300 shares, limit order placed by the advisor desk at 09:41 on Nov 13.

**Escalated to:** Integrated Trading Platform (ITP) data investigation · Priority P2
`;

const LIFECYCLE = `# The life of a trade on the ITP

1. **Order** — the client (or their advisor) instructs a buy or sell. One row in \`orders\`.
2. **Execution** — the venue fills the order, possibly in several pieces (partial fills). Each fill has a
   **venue execution id** that is unique at that venue.
3. **End-of-day settlement load** — after the close, job **SETLD01** reads the day's executions file and loads
   one row per execution into \`trades\`, stamping the batch that loaded it.
4. **Settlement** — instructions to the custodian are generated from \`trades\` for the settlement date (T+1).
5. **Statements and positions** — customer statements and positions are calculated from \`trades\`.

Anything that goes wrong in step 3 flows into steps 4 and 5.
`;

const OPS = `# Operations log — Fri Nov 13 2026 (extract)

| Time | Source | Message |
| --- | --- | --- |
| 22:30:00 | Scheduler | SETLD01 started — batch B-20261113-01, input file EXEC.20261113.DAT (32 records) |
| 22:41:07 | SETLD01 | Step LOAD abended S0C7 (data exception) on record 8 |
| 22:41:09 | Scheduler | SETLD01 status FAILED — paged on-call operator |
| 23:12:40 | Operator | Record 8 price field corrected in the input file |
| 23:30:00 | Operator | SETLD01 restarted **from step 1** as batch B-20261113-01R |
| 23:36:40 | SETLD01 | Completed — 32 records loaded |
| 23:37:02 | Statements | Daily statement extract started |
`;

const core: ActivityContent = {
  key: "s2-core",
  stage: 2,
  part: "core",
  track: null,
  title: "The Trading Data Discrepancy",
  role: "Investigator, ITP data investigation",
  minutes: 35,
  contentVersion: 1,
  intro: {
    epigraph: { text: "Two ledgers that disagree are not a problem to be hidden; they are a question to be answered.", source: "Restoration Desk reconciliation notes" },
    narrative: `The Restoration Desk's next box is a run of ledgers — and before anyone reads a ledger, the Desk wants proof that its investigators can reconcile one. The platform team on the firm's Integrated Trading Platform (ITP) has a live case that is exactly that: two records of the same trade that disagree.

A family trust's statement says it bought twice as many shares as its trustees authorised. Somewhere between the order and the statement, a record multiplied. Your job is to find where, using the data itself.`,
    briefing: `You have read-only access to the ITP's **trading** database (PostgreSQL) through the SQL workbench, its schema and ER diagram, the client case and the operations log. All data is fictional.

Separate what the data **establishes** from what you **infer** — the case will be decided on evidence.`,
    objective: "Find the records that disagree, establish how they came to disagree, and explain the discrepancy with evidence.",
    deliverables: ["The relationships that matter in the data model", "The SQL queries that isolate the discrepancy", "The batch records involved", "An evidence-based explanation and the information still needed"],
  },
  tools: [
    "The SQL workbench runs your queries on a real PostgreSQL engine (PGlite) holding a fictional dataset. It is read-only: only SELECT (and WITH) queries run, results are capped at 500 rows, and queries that would scan an enormous number of rows are refused before they run.",
    "When you submit, the server runs your saved queries again and compares their results with the expected records.",
  ],
  resources: [
    { id: "case", title: "Client case CS-48812", kind: "doc", body: COMPLAINT },
    { id: "schema", title: "trading schema & ER diagram", kind: "schema", sandbox: "trading" },
    { id: "lifecycle", title: "Life of a trade", kind: "doc", body: LIFECYCLE },
    { id: "ops", title: "Operations log, Nov 13", kind: "doc", body: OPS },
  ],
  tasks: [
    {
      id: "model",
      kind: "grid",
      title: "Read the data model",
      points: 12,
      prompt: "Use the schema viewer. For each pair of tables, record the **cardinality** (read left to right) and the **foreign key column** that implements it.",
      rows: [
        { id: "cust_acct", label: "customers → accounts" },
        { id: "acct_order", label: "accounts → orders" },
        { id: "order_trade", label: "orders → trades" },
        { id: "sec_order", label: "securities → orders" },
        { id: "batch_trade", label: "settlement_batches → trades" },
      ],
      columns: [
        { id: "card", label: "Cardinality", type: "select", options: ["One-to-one", "One-to-many", "Many-to-many"] },
        { id: "fk", label: "Foreign key column", type: "select", options: ["accounts.customer_id", "orders.account_id", "orders.security_id", "trades.order_id", "trades.batch_id", "trades.venue_exec_id", "orders.order_id"] },
      ],
      why: "Knowing which side of a relationship is “many” tells you whether a join can legitimately multiply rows — the first question in any reconciliation.",
    },
    {
      id: "q-account",
      kind: "sql",
      title: "Query 1 — the client's trades",
      points: 10,
      sandbox: "trading",
      starter: "-- Trades for account A-10442 executed on 2026-11-13\nselect *\nfrom trades\nlimit 20;",
      prompt: "Write a query that lists **every trade for account A-10442 executed on 2026-11-13**, showing at least the trade id, the security symbol, the executed quantity and the batch that loaded it.",
      expect: "One row per trade row stored for that account and day.",
      why: "Joining from the business key the client gave you (the account) down to the stored rows is how a complaint becomes a reproducible query.",
    },
    {
      id: "q-dupes",
      kind: "sql",
      title: "Query 2 — executions stored more than once",
      points: 16,
      sandbox: "trading",
      starter: "-- Executions that appear more than once in trades\n",
      prompt: "A venue execution should appear in `trades` exactly once. Write a query that returns **one row per execution that is stored more than once**, with its `venue_exec_id` and the number of copies.",
      expect: "One row per duplicated venue execution.",
      why: "A natural key (the venue's execution id) identifies a real-world event; a surrogate key (trade_id) only identifies a row. Duplicates hide behind surrogate keys.",
    },
    {
      id: "q-impact",
      kind: "sql",
      title: "Query 3 — the impact",
      points: 14,
      sandbox: "trading",
      starter: "-- Over-reported quantity per account and security\n",
      prompt: "For each **account and security** affected, how many shares are over-reported because of the extra copies? Return the account id, the symbol and the over-reported quantity (count only the copies beyond the first).",
      expect: "One row per affected account and security, with the quantity of the extra copies.",
      why: "Quantifying impact per customer is what turns a data-quality finding into something operations, client service and compliance can act on.",
    },
    {
      id: "batches",
      kind: "multi",
      title: "Identify the batch records involved",
      points: 8,
      prompt: "Query `settlement_batches`. **Select the batch runs that explain the duplicates.**",
      options: [
        { id: "B-20261109-01", label: "B-20261109-01" },
        { id: "B-20261110-01", label: "B-20261110-01" },
        { id: "B-20261111-01", label: "B-20261111-01" },
        { id: "B-20261112-01", label: "B-20261112-01" },
        { id: "B-20261113-01", label: "B-20261113-01" },
        { id: "B-20261113-01R", label: "B-20261113-01R" },
      ],
      why: "Batch metadata — received versus loaded counts, status and restart notes — is often the only record of how data entered a system.",
    },
    {
      id: "claims",
      kind: "grid",
      title: "Separate evidence from inference",
      points: 15,
      prompt: "For each statement, decide what the data in front of you supports.",
      rows: [
        { id: "seven", label: "Seven venue executions are stored twice in trades." },
        { id: "rerun", label: "The extra copies were loaded by the restarted batch B-20261113-01R." },
        { id: "venue", label: "The trading venue sent those executions twice." },
        { id: "unique", label: "The trades table prevents the same venue execution being stored twice." },
        { id: "a10442", label: "Account A-10442's 600-share NRTH purchase is one 300-share execution stored twice." },
        { id: "fees", label: "The trust was charged commission twice for the NRTH purchase." },
      ],
      columns: [{ id: "verdict", label: "What the data supports", type: "select", options: ["Established by the data", "Needs more information", "Contradicted by the data"] }],
      why: "Investigations fail when an inference is reported as a fact. Saying exactly what is established — and what is not — is a professional discipline.",
    },
    {
      id: "explain",
      kind: "text",
      title: "Explain the discrepancy",
      points: 0,
      minWords: 80,
      placeholder: "What happened, the evidence for it, the impact, what you still need to know, and what should change.",
      prompt: "Write the finding for the ITP team: **what caused the discrepancy, the evidence (cite your queries and records), the impact, what additional information is required, and what should change.**",
      review: {
        max: 25,
        criteria: [
          { id: "cause", label: "Cause and evidence", description: "Identifies the restart-from-the-beginning of the failed load and the missing uniqueness control, supported by specific query results and batch records.", max: 10 },
          { id: "impact", label: "Business impact", description: "Explains who is affected (statements, settlement instructions, the trust) and how much.", max: 8 },
          { id: "gaps", label: "Gaps and next steps", description: "Names information still required (e.g. the venue's confirmations, loader logs, downstream consumers) and a sensible correction and prevention.", max: 7 },
        ],
      },
      why: "A finding that a colleague can verify from your evidence is worth more than a correct guess.",
    },
  ],
  outcome: `**The ledger reconciles.** The duplicated executions are identified, quantified and explained, and the trust's statement can be corrected from evidence rather than assumption.

Complete your track's extension to finish this restoration. When enough investigators in your office have done so, the next batch of case evidence is restored for your office.`,
};

const JENKINSFILE = `pipeline {
  agent { label 'linux' }
  environment {
    PGPASSWORD = 'Settle2026!'
  }
  stages {
    stage('Build')    { steps { sh './gradlew build' } }
    stage('Unit tests') { steps { sh './gradlew test' } }
    stage('Uniqueness test') {
      when { expression { return false } }   // TODO re-enable, too slow
      steps { sh 'psql -f tests/no_duplicate_executions.sql' }
    }
    stage('Load') {
      steps { sh './scripts/load-trades.sh "$BUSINESS_DATE"' }
    }
  }
}
`;

const WORKFLOW = `name: loader-ci
on: [pull_request]
jobs:
  validate:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:latest
    steps:
      - uses: actions/checkout@main
      - name: Data validation
        run: ./scripts/validate-sample.sh
        continue-on-error: true
      - name: Build
        run: ./gradlew build
`;

const COMPOSE = `services:
  settlement-db:
    image: docker.io/library/postgres:18
    environment:
      POSTGRES_PASSWORD: Settle2026!
    ports:
      - "0.0.0.0:5432:5432"
  loader:
    build: .
    depends_on: [settlement-db]
`;

const TERRAFORM = `# Read-only: managed by the platform team. Shown for review.
resource "aws_db_instance" "settlement" {
  identifier            = "itp-settlement"
  engine                = "postgres"
  engine_version        = "18.1"
  instance_class        = "db.r6g.large"
  publicly_accessible   = true
  storage_encrypted     = false
  backup_retention_period = 7
}
`;

const LOADER = `#!/usr/bin/env bash
# load-trades.sh BUSINESS_DATE — loads one day's execution file into trades
set -e
DATE="$1"
BATCH=$(psql -tAc "select next_batch_id('$DATE')")
while IFS='|' read -r order_id venue exec_id qty price ts; do
  psql -c "insert into trades (order_id, venue, venue_exec_id, executed_qty, exec_price, executed_at, batch_id)
           values ('$order_id', '$venue', '$exec_id', $qty, $price, '$ts', '$BATCH')"
done < "EXEC.$DATE.DAT"
`;

const swe: ActivityContent = {
  key: "s2-swe",
  stage: 2,
  part: "swe",
  track: "swe",
  title: "Pipeline Review",
  role: "Software Engineer, ITP settlement team",
  minutes: 15,
  contentVersion: 1,
  intro: {
    narrative: "The duplicates got into the ledger because nothing in the delivery pipeline stopped them. The settlement loader's build and runtime configuration is in front of you. Review it the way a security-minded engineer would.",
    briefing: "Five files: the Jenkins pipeline, the GitHub Actions workflow, the Podman Compose file used for local development, the Terraform for the production database (read-only) and the loader script. Flag what is unsafe or incomplete and say what should change.",
    objective: "Identify the configuration and validation weaknesses that let bad data — or an attacker — through, and choose the changes that close them.",
    deliverables: ["Flagged lines with an OWASP Top 10 (2025) category", "The changes you would make", "A short engineering explanation"],
  },
  tools: ["Files are shown read-only. Nothing is built or executed; you are reviewing configuration as code."],
  resources: [{ id: "lifecycle", title: "Life of a trade", kind: "doc", body: LIFECYCLE }, { id: "ops", title: "Operations log, Nov 13", kind: "doc", body: OPS }],
  tasks: [
    {
      id: "flags",
      kind: "linereview",
      title: "Flag the weaknesses",
      points: 50,
      maxFlags: 14,
      prompt: "Flag every line that is a security or data-integrity weakness and choose the **OWASP Top 10 (2025)** category that fits best. Harmless lines should not be flagged.",
      categories: ["A01 Broken Access Control", "A02 Security Misconfiguration", "A03 Software Supply Chain Failures", "A04 Cryptographic Failures", "A05 Injection", "A06 Insecure Design", "A07 Authentication Failures", "A08 Software or Data Integrity Failures", "A09 Security Logging and Alerting Failures", "A10 Mishandling of Exceptional Conditions"],
      files: [
        { path: "Jenkinsfile", language: "groovy", content: JENKINSFILE },
        { path: ".github/workflows/loader-ci.yml", language: "yaml", content: WORKFLOW },
        { path: "compose.yaml", language: "yaml", content: COMPOSE },
        { path: "terraform/rds.tf", language: "hcl", content: TERRAFORM },
        { path: "scripts/load-trades.sh", language: "bash", content: LOADER },
      ],
      why: "Most incidents are configuration, not code. Reviewing pipelines and infrastructure as code with the same rigour as application code is how they are prevented.",
    },
    {
      id: "fixes",
      kind: "multi",
      title: "Choose the changes",
      points: 30,
      prompt: "**Select every change you would make.** Leave out changes that would not help or would make things worse.",
      options: [
        { id: "unique", label: "Add a unique constraint on trades (venue, venue_exec_id) and make the loader skip rows that already exist" },
        { id: "blocking", label: "Make the data-validation step blocking (remove continue-on-error)" },
        { id: "reenable", label: "Re-enable the uniqueness test stage in Jenkins" },
        { id: "params", label: "Load with parameterised statements or COPY instead of building SQL from file fields" },
        { id: "secrets", label: "Move the database password into the CI secret store / credentials binding" },
        { id: "pin", label: "Pin the action and image versions instead of @main and :latest" },
        { id: "private", label: "Make the production database private and encrypted at rest" },
        { id: "timeout", label: "Increase the Jenkins timeout so the load never abends" },
        { id: "superuser", label: "Run the loader as a database superuser to avoid permission errors" },
        { id: "disable-recon", label: "Turn off the nightly reconciliation report to reduce alert noise" },
      ],
      why: "Defence in depth: a database constraint, a blocking test and safe loading each stop the same failure independently.",
    },
    {
      id: "explain",
      kind: "text",
      title: "Engineering explanation",
      points: 0,
      minWords: 50,
      prompt: "Explain to the settlement team which single change you would ship first and why, and how you would prove it works.",
      review: { max: 20, criteria: [{ id: "priority", label: "Prioritisation", description: "Picks a change that directly prevents duplicate executions (constraint/idempotent load) and justifies it.", max: 10 }, { id: "proof", label: "Verification", description: "Describes a test that would fail before and pass after (e.g. load the same file twice).", max: 10 }] },
      why: "Being able to say what to fix first, and how you will know it worked, is the difference between a review and a list of complaints.",
    },
  ],
  outcome: "**The pipeline is understood.** You have shown how a missing constraint and a non-blocking check let the duplicate load reach the ledger, and what would have stopped it.",
};

const LINEAGE = `# Data lineage — executions to statements (as documented, partly out of date)

- The **venue** reports each fill to the firm's **FIX gateway**.
- The gateway forwards fills to the **order management system (OMS)**, which updates order status in real time.
- After the close, the mainframe job **SETLX01** writes the day's executions file \`EXEC.<date>.DAT\`.
- The batch job **SETLD01** loads the file into the **trades** table. It has no checkpoint: a restart begins at
  record 1.
- **Settlement instructions** to the custodian, **customer statements** and the **finance P&L** read from trades.
- **Regulatory trade reports** and the **intraday trading screen** read from the OMS, not from trades.
`;

const STAKEHOLDERS = `# Stakeholder notes

- **Settlement Operations (owner of the trades ledger):** "We restart SETLD01 from the top when it abends; we
  were told the loader ignores rows it already has."
- **Client Service:** "Advisors need to know which statements were wrong before clients call us."
- **Finance:** "Our P&L reads trades nightly. If quantities are doubled, so is our commission accrual."
- **Compliance:** "Regulatory reports come from the OMS feed, so they should be unaffected — please confirm."
`;

const sa: ActivityContent = {
  key: "s2-sa",
  stage: 2,
  part: "sa",
  track: "sa",
  title: "Lineage and Impact",
  role: "Systems Analyst, ITP data investigation",
  minutes: 15,
  contentVersion: 1,
  intro: {
    narrative: "The engineers want a fix; the business wants to know what was affected and what the rule should have been. Trace the data's path, find where the duplication entered, and write the requirement that would have prevented it.",
    briefing: "You have the documented lineage, the operations log and stakeholder notes. Work from what is documented, and note where documentation and reality disagree.",
    objective: "Locate where the discrepancy entered the data flow, assess its impact on each consumer, and document the missing data requirement.",
    deliverables: ["The lineage in order", "The point of failure", "An impact assessment by consumer", "A data requirement with acceptance criteria"],
  },
  tools: ["All material is read-only documentation."],
  resources: [
    { id: "lineage", title: "Data lineage", kind: "doc", body: LINEAGE },
    { id: "ops", title: "Operations log, Nov 13", kind: "doc", body: OPS },
    { id: "stakeholders", title: "Stakeholder notes", kind: "doc", body: STAKEHOLDERS },
  ],
  tasks: [
    {
      id: "lineage",
      kind: "order",
      title: "Reconstruct the lineage",
      points: 20,
      prompt: "Put the steps an execution passes through, from the venue to the customer statement, **in order**.",
      items: [
        { id: "venue", label: "Venue reports the fill" },
        { id: "fix", label: "FIX gateway receives the fill" },
        { id: "oms", label: "OMS updates the order" },
        { id: "setlx", label: "SETLX01 writes the end-of-day executions file" },
        { id: "setld", label: "SETLD01 loads the file into trades" },
        { id: "stmt", label: "Customer statement is produced from trades" },
      ],
      why: "Lineage tells you where to look and who else is affected; without it every discrepancy is investigated from scratch.",
    },
    {
      id: "where",
      kind: "single",
      title: "Where did the duplication enter?",
      points: 15,
      prompt: "**At which point in the lineage were the duplicate rows created?**",
      options: [
        { id: "venue", label: "The venue reported the fills twice" },
        { id: "oms", label: "The OMS recorded the fills twice" },
        { id: "setlx", label: "SETLX01 wrote the executions file twice" },
        { id: "setld", label: "SETLD01 was restarted from record 1 after loading 7 records" },
        { id: "stmt", label: "The statement job double-counted correct data" },
      ],
      why: "Restart and recovery behaviour of batch jobs is a classic source of duplicates — and is rarely in the requirements.",
    },
    {
      id: "impact",
      kind: "grid",
      title: "Assess the impact",
      points: 25,
      prompt: "For each consumer, decide **whether it is affected** and the **severity** if it is (choose N/A if not affected).",
      rows: [
        { id: "stmt", label: "Customer statements" },
        { id: "settle", label: "Settlement instructions to the custodian" },
        { id: "pnl", label: "Finance P&L / commission accrual" },
        { id: "reg", label: "Regulatory trade reports" },
        { id: "screen", label: "Intraday trading screen" },
      ],
      columns: [
        { id: "affected", label: "Affected?", type: "select", options: ["Yes", "No", "Unknown — needs confirmation"] },
        { id: "severity", label: "Severity", type: "select", options: ["High", "Medium", "Low", "N/A"] },
      ],
      why: "Impact analysis by consumer is how analysts help the business prioritise corrections and communications.",
    },
    {
      id: "requirement",
      kind: "form",
      title: "Document the data requirement",
      points: 10,
      prompt: "Write the requirement that, had it existed, would have prevented this. Use one acceptance criterion per line in **Given / When / Then** form.",
      fields: [
        { id: "id", label: "Requirement ID", type: "text", placeholder: "DR-…" },
        { id: "statement", label: "Requirement statement", type: "textarea" },
        { id: "rationale", label: "Rationale", type: "textarea" },
        { id: "criteria", label: "Acceptance criteria (Given / When / Then, one per line)", type: "textarea" },
        { id: "owner", label: "Data owner", type: "select", options: ["Trading desk", "Settlement Operations", "Client Service", "Compliance", "Finance"] },
      ],
      review: { max: 30, criteria: [{ id: "clear", label: "Clear and testable", description: "States what must be true of the data (each venue execution stored once, including after a restart), unambiguously.", max: 12 }, { id: "ac", label: "Acceptance criteria", description: "Given/When/Then criteria cover the normal load and the restart-after-failure case.", max: 10 }, { id: "context", label: "Business context", description: "Rationale links the requirement to the affected consumers.", max: 8 }] },
      why: "Requirements about data — uniqueness, completeness, recovery — are as much requirements as screens and features.",
    },
  ],
  outcome: "**The flow is mapped.** You have shown where the duplicates entered, who they reached, and the requirement the platform was missing.",
};

export const STAGE_2: StageContent = {
  position: 2,
  numeral: "II",
  title: "The Trading Data Discrepancy",
  description: "Two records of the same trade disagree. Query the trading database, find where a record multiplied, and separate what the data establishes from what it does not.",
  config: "track_specific",
  internalLabel: "Program week 3 · tests Week 2: SQL/PostgreSQL, ER modelling, data quality; SWE extension: CI/CD, Compose, Terraform, OWASP; SA extension: lineage, batch, data requirements",
  activities: [core, swe, sa],
};

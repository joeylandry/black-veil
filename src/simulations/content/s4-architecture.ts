import type { ActivityContent, StageContent } from "../types";

/*
 * Restoration IV — The Architecture and Domain Investigation. Track-specific. Tests Week 4: Spring Boot, MyBatis,
 * OpenAPI 3.1, Postman/Bruno (SWE); OOAD, UML class and sequence diagrams in Mermaid, domain modelling (SA).
 * Shared incident: customer statements show blank quantities after a positions-service release.
 */

const INCIDENT = `# Incident ITP-INC-2241 — Statements show blank quantities

**Severity:** P1 · **Opened:** Mon Nov 23 2026 · **Systems:** positions-service, statement-service

After positions-service **2.8.0** was deployed, monthly statements for every client showed an empty
*Quantity* column. The web app's positions page shows quantity **null**. The statement team says: "We didn't
change anything — and some of our statements were fine because we read the positions table directly for the
quarterly ones."

Release 2.8.0 notes: *"Renamed SQL aliases for readability. Updated API spec."*
`;

const ARCH = `# ITP architecture — positions and statements (as deployed)

| Component | Responsibility | Talks to |
| --- | --- | --- |
| **web-app** | Client-facing positions page | positions-service (HTTP) |
| **positions-service** (Spring Boot) | Owns positions: calculates net positions from trades | its own **positions DB** (MyBatis) |
| **statement-service** | Builds monthly/quarterly statements | positions-service (HTTP) for monthly; **positions DB directly** (JDBC) for quarterly |
| **market-data-service** | Closing prices | — |
| **document-store** | Stores statement PDFs | — |

Team agreements: *each service owns its data; other services use its published API contract (OpenAPI).*
`;

const CONTROLLER = `@RestController
@RequestMapping("/accounts/{accountId}/positions")
class PositionsController {
    private final PositionService service;
    PositionsController(PositionService service) { this.service = service; }

    @GetMapping
    PositionResponse getPositions(@PathVariable String accountId,
                                  @RequestParam(required = false) @DateTimeFormat(iso = ISO.DATE) LocalDate asOf) {
        return service.positionsFor(accountId, asOf == null ? LocalDate.now() : asOf);
    }
}
`;

const SERVICE = `@Service
class PositionService {
    private final PositionMapper mapper;
    private final AccountMapper accounts;

    PositionResponse positionsFor(String accountId, LocalDate asOf) {
        if (!accounts.exists(accountId)) throw new AccountNotFoundException(accountId); // → 404
        return new PositionResponse(accountId, asOf, mapper.selectNetPositions(accountId, asOf));
    }
}
`;

const MAPPER_JAVA = `@Mapper
interface PositionMapper {
    List<Position> selectNetPositions(@Param("accountId") String accountId, @Param("asOf") LocalDate asOf);
}
`;

const MAPPER_XML = `<mapper namespace="com.itp.positions.PositionMapper">

  <resultMap id="PositionRow" type="com.itp.positions.Position">
    <result property="accountId"   column="account_id"/>
    <result property="symbol"      column="symbol"/>
    <result property="quantity"    column="net_qty"/>
    <result property="averageCost" column="avg_cost"/>
    <result property="asOf"        column="as_of_date"/>
  </resultMap>

  <select id="selectNetPositions" resultMap="PositionRow">
    select t.account_id,
           s.symbol,
           sum(case when o.side = 'BUY' then t.executed_qty else -t.executed_qty end) as net_quantity,
           round(avg(t.exec_price), 4)                                                as avg_cost,
           #{asOf}                                                                    as as_of_date
    from trades t
    join orders o     on o.order_id = t.order_id
    join securities s on s.security_id = o.security_id
    where t.account_id = #{accountId} and t.executed_at::date &lt;= #{asOf}
    group by t.account_id, s.symbol
  </select>
</mapper>
`;

const OPENAPI = `openapi: 3.1.0
info: { title: positions-service, version: 2.8.0 }
paths:
  /accounts/{accountId}/positions:
    get:
      parameters:
        - { name: accountId, in: path, required: true, schema: { type: string, pattern: "^A-[0-9]{5}$" } }
        - { name: asOf, in: query, required: false, schema: { type: string, format: date } }
      security: [ { bearerAuth: [] } ]
      responses:
        "200": { description: Positions, content: { application/json: { schema: { $ref: "#/components/schemas/PositionResponse" } } } }
        "400": { description: Invalid asOf date }
        "401": { description: Missing or invalid bearer token }
        "404": { description: Unknown account }
components:
  schemas:
    Position:
      type: object
      required: [accountId, symbol, qty]
      properties:
        accountId:   { type: string }
        symbol:      { type: string }
        qty:         { type: string }
        averageCost: { type: string }
        asOf:        { type: string, format: date-time }
        marketValue: { type: number }
`;

const CONSUMER = `# Consumer contract — what web-app and statement-service rely on

- Every position has **accountId**, **symbol**, **quantity**, **averageCost** and **asOf**; all are always present.
- **quantity** is a number and can be fractional (fund units, e.g. 410.5).
- **averageCost** is a number with up to 4 decimal places.
- **asOf** is a calendar date (no time), e.g. 2026-11-13.
- **marketValue** is a number that is *sometimes* omitted (when no closing price is available yet).
`;

const swe: ActivityContent = {
  key: "s4-swe",
  stage: 4,
  part: "swe",
  track: "swe",
  title: "The Positions Contract",
  role: "Software Engineer, positions team",
  minutes: 20,
  contentVersion: 1,
  intro: {
    epigraph: { text: "Every boundary is a promise. Find the promise that was broken.", source: "Restoration Desk working notes" },
    narrative: `The ledgers in the next box only make sense if you know how the parts of an institution spoke to each other. The ITP has a live example of what happens when they stop understanding one another: every client statement this month has an empty quantity column.

Nobody changed the statements. Somebody changed a boundary.`,
    briefing: "You have the positions-service code (controller, service, MyBatis mapper and SQL), its OpenAPI spec, the consumer contract and an API workbench pointed at a simulated instance of the service. Find where the data is lost, fix the mapping and the contract, prove the behaviour, and explain the architecture problem the incident exposed.",
    objective: "Restore correct positions data across the service boundary and the API contract, and validate the service's behaviour with real requests.",
    deliverables: ["The request path through the service", "The boundary violation", "A corrected MyBatis resultMap", "A corrected OpenAPI Position schema", "Validated requests and responses", "An architecture explanation"],
  },
  tools: [
    "The API workbench sends requests to a deterministic simulation of positions-service running inside the Restoration Bench. Its responses follow the service's code — including your resultMap decisions — but no real server is called.",
    "Nothing is compiled; the mapping and schema editors record your decisions, which the server re-checks when you submit.",
  ],
  resources: [
    { id: "incident", title: "Incident ITP-INC-2241", kind: "doc", body: INCIDENT },
    { id: "arch", title: "Architecture", kind: "doc", body: ARCH },
    { id: "code", title: "positions-service code", kind: "files", files: [
      { path: "PositionsController.java", language: "java", content: CONTROLLER },
      { path: "PositionService.java", language: "java", content: SERVICE },
      { path: "PositionMapper.java", language: "java", content: MAPPER_JAVA },
      { path: "PositionMapper.xml", language: "xml", content: MAPPER_XML },
    ] },
    { id: "openapi", title: "openapi.yaml (2.8.0)", kind: "files", files: [{ path: "openapi.yaml", language: "yaml", content: OPENAPI }] },
    { id: "consumer", title: "Consumer contract", kind: "doc", body: CONSUMER },
  ],
  tasks: [
    {
      id: "trace",
      kind: "order",
      title: "Trace the request",
      points: 10,
      prompt: "Put the steps of `GET /accounts/A-10442/positions` **in the order they happen** inside positions-service.",
      items: [
        { id: "filter", label: "Security filter checks the bearer token" },
        { id: "controller", label: "PositionsController.getPositions binds accountId and asOf" },
        { id: "service", label: "PositionService checks the account exists" },
        { id: "mapper", label: "PositionMapper.selectNetPositions runs the SQL" },
        { id: "resultmap", label: "resultMap PositionRow maps columns to Position properties" },
        { id: "json", label: "Jackson serialises the PositionResponse" },
      ],
      why: "Following one request through the layers tells you exactly where data can be lost — here, between the SQL alias and the mapped property.",
    },
    {
      id: "boundary",
      kind: "single",
      title: "Find the boundary violation",
      points: 10,
      prompt: "The incident note says some statements were fine. **Which design decision crosses a service boundary it should not?**",
      options: [
        { id: "direct-db", label: "statement-service reads the positions DB directly for quarterly statements" },
        { id: "web-http", label: "web-app calls positions-service over HTTP" },
        { id: "mybatis", label: "positions-service uses MyBatis rather than JPA" },
        { id: "market", label: "statement-service fetches closing prices from market-data-service" },
      ],
      why: "When a consumer bypasses a service's API, the service can no longer change safely — and the consumer silently diverges, as the quarterly statements did.",
    },
    {
      id: "mapping",
      kind: "grid",
      title: "Correct the resultMap",
      points: 15,
      prompt: "Bind each `Position` property to the **column alias the SQL actually returns**. The grid starts with the mapping deployed in 2.8.0. (The API workbench uses your mapping.)",
      rows: [
        { id: "accountId", label: "accountId" },
        { id: "symbol", label: "symbol" },
        { id: "quantity", label: "quantity" },
        { id: "averageCost", label: "averageCost" },
        { id: "asOf", label: "asOf" },
      ],
      columns: [{ id: "column", label: "column=", type: "select", options: ["account_id", "symbol", "net_qty", "net_quantity", "quantity", "avg_cost", "average_cost", "as_of_date", "as_of"] }],
      initial: { accountId: { column: "account_id" }, symbol: { column: "symbol" }, quantity: { column: "net_qty" }, averageCost: { column: "avg_cost" }, asOf: { column: "as_of_date" } },
      why: "Explicit result maps are a contract between SQL and objects; renaming an alias on one side without the other fails silently with nulls.",
    },
    {
      id: "schema",
      kind: "grid",
      title: "Correct the OpenAPI schema",
      points: 15,
      prompt: "Rewrite the `Position` schema so it matches the **consumer contract**. For each property choose the type, format and whether it is required.",
      rows: [
        { id: "accountId", label: "accountId" },
        { id: "symbol", label: "symbol" },
        { id: "quantity", label: "quantity" },
        { id: "averageCost", label: "averageCost" },
        { id: "asOf", label: "asOf" },
        { id: "marketValue", label: "marketValue" },
      ],
      columns: [
        { id: "type", label: "type", type: "select", options: ["string", "number", "integer", "boolean"] },
        { id: "format", label: "format", type: "select", options: ["(none)", "date", "date-time", "double", "int64"] },
        { id: "required", label: "required", type: "check" },
      ],
      why: "The OpenAPI document is the promise consumers code against. A schema that drifts from reality is worse than none, because it is trusted.",
    },
    {
      id: "validate",
      kind: "api",
      title: "Validate the behaviour",
      points: 25,
      service: "positions",
      prompt: "Use the API workbench to send requests to positions-service. For each expected behaviour, **attach a request from your history that demonstrates it**.",
      goals: [
        { id: "ok", label: "A valid request returns 200 and every position has a numeric quantity" },
        { id: "notfound", label: "An unknown account returns 404" },
        { id: "baddate", label: "An invalid asOf date returns 400" },
        { id: "noauth", label: "A request without a bearer token returns 401" },
      ],
      presets: [{ method: "GET", path: "/accounts/A-10442/positions?asOf=2026-11-13", headers: { Authorization: "Bearer demo-token", Accept: "application/json" }, body: "" }],
      why: "Contract tests exercise the edges — missing auth, bad input, unknown resources — not just the happy path.",
    },
    {
      id: "explain",
      kind: "text",
      title: "Architecture explanation",
      points: 0,
      minWords: 80,
      prompt: "Explain the incident to the architecture review: **the immediate cause, why the quarterly statements behaved differently, and the architecture decision you recommend** (and how the contract should be protected from now on).",
      review: { max: 25, criteria: [{ id: "cause", label: "Immediate cause", description: "Alias/resultMap mismatch producing null quantity; contract drift (qty as string).", max: 8 }, { id: "boundary", label: "Boundary reasoning", description: "Explains the direct-database integration and why it hid and will repeat the problem.", max: 9 }, { id: "recommend", label: "Recommendation", description: "Consumers use the API only; contract tests / spec validation in CI; versioning.", max: 8 }] },
      why: "Architecture decisions are judged by the incidents they prevent; explaining them in those terms is how they get adopted.",
    },
  ],
  outcome: "**The boundary holds again.** Quantities flow from the SQL to the API exactly as the contract promises, and the architecture review knows why a shortcut around the service hid the problem.",
};

const SCENARIO = `# Business scenario — monthly client statements

On the first business day of each month a **scheduler** asks the **statement service** to produce a statement
for every account. For each account, the statement lists the account's **positions** — how much of each
**security** it holds — valued at that security's **closing price**, together with the month's **trades**.
Every account belongs to exactly one **customer**; a customer can hold several accounts. A position is always for
one account and one security. A trade is for one account and one security. Statements are stored as PDFs in the
**document store**, and the customer is **notified** that a new statement is available.

Positions are owned by the positions service; other services must use its API. Prices come from market data.
`;

const GLOSSARY = `# Glossary (collected from the business)

| Term | Meaning given by the business |
| --- | --- |
| Customer | A person or organisation we hold accounts for |
| Account | A brokerage, IRA or trust account |
| Account number | The 5-digit identifier printed on statements |
| Position | How much of a security an account holds on a date |
| Security | A tradable instrument (share, fund) |
| Trade | An executed buy or sell for an account |
| Closing price | A security's price at the end of a day |
| Statement | The monthly document for one account |
| Statement PDF layout | The template the document store renders |
| Kafka topic | Where trade events are published |
`;

const AS_IS = `# Statement generation — as documented by the statement team

1. Scheduler triggers the statement run.
2. Statement service reads positions **from the positions database** (quarterly) or positions API (monthly).
3. Statement service stores the PDF.

*Not documented: where prices come from, how customers are told, what happens if positions are unavailable.*
`;

const sa: ActivityContent = {
  key: "s4-sa",
  stage: 4,
  part: "sa",
  track: "sa",
  title: "The Statement Domain",
  role: "Systems Analyst, statements",
  minutes: 20,
  contentVersion: 1,
  intro: {
    epigraph: { text: "Every boundary is a promise. Find the promise that was broken.", source: "Restoration Desk working notes" },
    narrative: `The ledgers in the next box only make sense if you can model the institution that kept them: who held what, and who asked whom. The ITP has a live example of a model that nobody wrote down — and it has just produced a month of statements with an empty quantity column.

The engineers are fixing the immediate defect. You have been asked for the model the statement process should have been built on.`,
    briefing: "You have the business scenario, a glossary, the statement team's description of today's process and the incident report. Identify the domain, model it in Mermaid class and sequence diagrams, and show where today's system departs from the model.",
    objective: "Produce a domain model and interaction model for statement generation that is consistent with the business scenario, and identify the missing and inconsistent interactions.",
    deliverables: ["Domain entities", "A class diagram with multiplicities", "A sequence diagram for statement generation", "The gaps between model and system", "A validation note"],
  },
  tools: ["The diagram editors parse Mermaid classDiagram and sequenceDiagram syntax and draw a preview. On submission the server checks the relationships, multiplicities and message order in your diagrams."],
  resources: [
    { id: "scenario", title: "Business scenario", kind: "doc", body: SCENARIO },
    { id: "glossary", title: "Glossary", kind: "doc", body: GLOSSARY },
    { id: "asis", title: "Statement process (as documented)", kind: "doc", body: AS_IS },
    { id: "incident", title: "Incident ITP-INC-2241", kind: "doc", body: INCIDENT },
    { id: "arch", title: "Architecture", kind: "doc", body: ARCH },
  ],
  tasks: [
    {
      id: "entities",
      kind: "grid",
      title: "Identify the domain",
      points: 15,
      prompt: "Classify each glossary term for the **statement domain model**.",
      rows: ["Customer", "Account", "Account number", "Position", "Security", "Trade", "Closing price", "Statement", "Statement PDF layout", "Kafka topic"].map((t) => ({ id: t.toLowerCase().replace(/\s+/g, "-"), label: t })),
      columns: [{ id: "kind", label: "Classification", type: "select", options: ["Entity", "Attribute or value", "Not part of the domain model"] }],
      why: "Deciding what is a thing, what is a property of a thing, and what is technology keeps a domain model about the business.",
    },
    {
      id: "classes",
      kind: "diagram",
      title: "Class diagram",
      points: 25,
      dialect: "class",
      palette: ["Customer", "Account", "Position", "Security", "Trade", "Statement"],
      starter: 'classDiagram\n  class Customer {\n    +customerId\n    +name\n  }\n  Customer "1" --> "1..*" Account : holds\n',
      help: 'Relationship with multiplicities: `Account "1" --> "0..*" Position : has`. Use `*` or `0..*` for “many”, `1..*` for “one or more”.',
      prompt: "Model the statement domain as a Mermaid class diagram: the **entities**, their **relationships** and the **multiplicity** on each end, as the business scenario describes them.",
      why: "Multiplicities encode business rules (“exactly one customer”) that become constraints, validations and test cases.",
    },
    {
      id: "sequence",
      kind: "diagram",
      title: "Sequence diagram",
      points: 25,
      dialect: "sequence",
      palette: ["Scheduler", "StatementService", "PositionsAPI", "PositionsDB", "MarketData", "DocumentStore", "Notification"],
      starter: "sequenceDiagram\n  participant Scheduler\n  participant StatementService\n  Scheduler->>StatementService: run monthly statements\n",
      help: "Messages: `A->>B: request` and replies `B-->>A: response`. Use the participant names from the palette.",
      prompt: "Model **one account's monthly statement** being produced, in the order the interactions should happen **in the target design** (services own their data).",
      why: "Sequence diagrams expose who owns each step and where a call is missing — such as prices or the customer notification.",
    },
    {
      id: "gaps",
      kind: "grid",
      title: "Compare model and system",
      points: 10,
      prompt: "Compare your model with the statement team's description and the architecture page.",
      rows: [
        { id: "db", label: "Statement service reads the positions database directly for quarterly statements" },
        { id: "prices", label: "Where closing prices come from" },
        { id: "notify", label: "Telling the customer a statement is available" },
        { id: "api", label: "Statement service calls the positions API for monthly statements" },
        { id: "unavailable", label: "What happens if positions are unavailable" },
      ],
      columns: [{ id: "status", label: "Assessment", type: "select", options: ["Consistent with the model", "Missing interaction", "Inconsistent with the model", "Undefined — needs a requirement"] }],
      why: "Gap analysis between the target model and the as-built system is where an analyst's model turns into a backlog.",
    },
    {
      id: "validate",
      kind: "text",
      title: "Validate the model",
      points: 0,
      minWords: 80,
      prompt: "Walk the scenario through your diagrams: **show that your model supports it, explain the interactions that are missing today, and state the gaps that need a decision**.",
      review: { max: 25, criteria: [{ id: "consistency", label: "Consistency", description: "Shows how the scenario's rules map to classes, relationships and multiplicities.", max: 9 }, { id: "interactions", label: "Interactions", description: "Explains the direct DB access, the missing price and notification interactions.", max: 9 }, { id: "decisions", label: "Decisions needed", description: "Identifies open behaviour (e.g. positions unavailable) as requiring a business decision.", max: 7 }] },
      why: "A model is only useful once it has been tested against the scenario it claims to describe.",
    },
  ],
  outcome: "**The platform has a map.** The statement domain and its interactions are modelled, and the places where today's system departs from that model are on record.",
};

export const STAGE_4: StageContent = {
  position: 4,
  numeral: "IV",
  title: "The Architecture and Domain Investigation",
  description: "Statements went out with an empty column. Investigate how the platform's components communicate and where a boundary — in an API contract or in the domain model — was broken.",
  config: "track_specific",
  internalLabel: "Program week 5 · tests Week 4: SWE Spring Boot/MyBatis/OpenAPI/Postman-Bruno; SA OOAD, UML class & sequence diagrams, domain modelling",
  activities: [swe, sa],
};

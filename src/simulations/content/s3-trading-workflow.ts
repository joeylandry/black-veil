import type { ActivityContent, StageContent } from "../types";

/*
 * Restoration III — Reconstructing the Trading Workflow. Track-specific. Tests Week 3: Java 25, JUnit 5,
 * Mockito, OOAD and UML in Mermaid (SWE); business analysis, process flows, user stories, acceptance criteria
 * and BRDs (SA). Both tracks investigate the same incident: partially filled orders reported as filled.
 */

const INCIDENT = `# Incident ITP-INC-2207 — Orders reported FILLED while only partly executed

**Severity:** P2 · **Opened:** Wed Nov 18 2026 · **Systems:** Order Management System (OMS)

Between Nov 16 and Nov 18, **41 orders** that were completed across **two or more** executions stayed
**PARTIALLY_FILLED**: the client's screen never showed them as complete, and the remaining-quantity alerts kept
firing for orders that had nothing left to fill.

In the same period, **6 executions** that arrived for orders that were already **FILLED** were reported to
operations as *overfills* instead of being refused as executions on a closed order — so they were routed to the
wrong team. A FILLED order, like a CANCELLED one, is final.

Release 4.12 of the OMS changed \`OrderFillService\`. The release notes say: *"Simplified fill status logic."*
`;

const ORDER_JAVA = `package com.itp.oms.domain;

public class Order {
    private final String orderId;
    private final long quantity;
    private long filledQuantity;
    private OrderStatus status = OrderStatus.NEW;

    public Order(String orderId, long quantity) {
        this.orderId = orderId;
        this.quantity = quantity;
    }

    public String getOrderId() { return orderId; }
    public long getQuantity() { return quantity; }
    public long getFilledQuantity() { return filledQuantity; }
    public OrderStatus getStatus() { return status; }

    public void setFilledQuantity(long filledQuantity) { this.filledQuantity = filledQuantity; }
    public void setStatus(OrderStatus status) { this.status = status; }
}
`;

const STATUS_JAVA = `package com.itp.oms.domain;

public enum OrderStatus {
    NEW(false), PARTIALLY_FILLED(false), FILLED(true), CANCELLED(true);

    private final boolean terminal;
    OrderStatus(boolean terminal) { this.terminal = terminal; }

    /** A terminal order accepts no further executions. */
    public boolean isTerminal() { return terminal; }
}
`;

const EXEC_JAVA = `package com.itp.oms.domain;

public record Execution(String execId, long quantity, java.math.BigDecimal price) {
    public String getExecId() { return execId; }
    public long getQuantity() { return quantity; }
}
`;

const EXCEPTIONS_JAVA = `package com.itp.oms.domain;

public class TradeProcessingException extends RuntimeException {
    public TradeProcessingException(String message) { super(message); }
}

public class OverfillException extends TradeProcessingException {
    public OverfillException(String orderId, long filled) {
        super("Order " + orderId + " would be overfilled: " + filled);
    }
}
`;

const SERVICE_TEMPLATE = `package com.itp.oms.service;

public class OrderFillService {
    private final OrderRepository repository;
    private final FillNotifier notifier;

    public OrderFillService(OrderRepository repository, FillNotifier notifier) {
        this.repository = repository;
        this.notifier = notifier;
    }

    public Order applyExecution(Order order, Execution execution) {
        if (⟦guard⟧) {
            throw new IllegalStateException("Order " + order.getOrderId() + " is " + order.getStatus());
        }
        long newFilled = order.getFilledQuantity() + execution.getQuantity();
        if (newFilled > order.getQuantity()) {
            throw new OverfillException(order.getOrderId(), newFilled);
        }
        order.setFilledQuantity(newFilled);
        order.setStatus(⟦complete⟧ ? OrderStatus.FILLED : OrderStatus.PARTIALLY_FILLED);
        repository.save(order);
        notifier.fillApplied(order, execution);
        return order;
    }
}
`;

const TESTS_JAVA = `class OrderFillServiceTest {
    OrderRepository repository = mock(OrderRepository.class);
    FillNotifier notifier = mock(FillNotifier.class);
    OrderFillService service = new OrderFillService(repository, notifier);

    @Test void singleFullExecutionFillsOrder()          { /* NEW 100, fill 100 → FILLED */ }
    @Test void partialExecutionLeavesOrderPartial()     { /* NEW 100, fill 40  → PARTIALLY_FILLED */ }
    @Test void secondExecutionCompletesOrder()          { /* PARTIALLY_FILLED 100 (60 filled), fill 40 → FILLED */ }
    @Test void executionOnCancelledOrderIsRejected()    { /* CANCELLED → IllegalStateException */ }
    @Test void overfillIsRejected()                     { /* NEW 100, fill 120 → OverfillException */ }
}
`;

const swe: ActivityContent = {
  key: "s3-swe",
  stage: 3,
  part: "swe",
  track: "swe",
  title: "The Fill Status Defect",
  role: "Software Engineer, OMS team",
  minutes: 50,
  contentVersion: 1,
  intro: {
    epigraph: { text: "Before you change what a system does, be certain you can say what it was meant to do.", source: "Restoration Desk working notes" },
    narrative: `To read the ledgers in the next box, the Restoration Desk needs investigators who can reconstruct how a transaction was *supposed* to behave — and prove it. The ITP's order management team has a live defect that demands exactly that.

Since release 4.12, the platform has been telling clients the wrong thing about their orders. Some complete orders never show as complete; some finished orders accept executions they should refuse.`,
    briefing: "You own `OrderFillService`. The domain model, the service and its unit tests are in front of you, along with the incident report. Find the defect, correct it, decide which tests prove the fix, and explain your design reasoning.",
    objective: "Correct `applyExecution` so that order status follows the business rules, and back the fix with the right tests and a clear walkthrough.",
    deliverables: ["Corrected guard and completion conditions", "Your unit-test cases with expected outcomes", "Test-double and design decisions", "A UML class diagram in Mermaid", "A code walkthrough"],
  },
  tools: [
    "The code workspace does not compile Java. Its test runner executes the control flow of applyExecution in a small interpreter that evaluates the Java expressions you type in the editable lines (comparisons, method calls on order/execution/OrderStatus, &&, ||, !). Results reflect your expressions honestly; anything outside that subset is reported as an error.",
    "On submission the server runs your expressions against the visible tests and additional hidden tests.",
  ],
  resources: [
    { id: "incident", title: "Incident ITP-INC-2207", kind: "doc", body: INCIDENT },
    { id: "domain", title: "Domain model", kind: "files", files: [
      { path: "domain/Order.java", language: "java", content: ORDER_JAVA },
      { path: "domain/OrderStatus.java", language: "java", content: STATUS_JAVA },
      { path: "domain/Execution.java", language: "java", content: EXEC_JAVA },
      { path: "domain/Exceptions.java", language: "java", content: EXCEPTIONS_JAVA },
      { path: "test/OrderFillServiceTest.java", language: "java", content: TESTS_JAVA },
    ] },
  ],
  tasks: [
    {
      id: "fix",
      kind: "code",
      title: "Correct applyExecution",
      points: 35,
      runner: "order-fill",
      language: "java",
      fileName: "service/OrderFillService.java",
      template: SERVICE_TEMPLATE,
      slots: [
        { id: "guard", label: "Which orders must refuse an execution?", initial: "order.getStatus() == OrderStatus.CANCELLED" },
        { id: "complete", label: "When is the order completely filled?", initial: "execution.getQuantity() >= order.getQuantity()" },
      ],
      tests: [
        { id: "t1", name: "singleFullExecutionFillsOrder", description: "NEW order of 100, execution of 100", input: { status: "NEW", quantity: 100, filled: 0, exec: 100 } },
        { id: "t2", name: "partialExecutionLeavesOrderPartial", description: "NEW order of 100, execution of 40", input: { status: "NEW", quantity: 100, filled: 0, exec: 40 } },
        { id: "t3", name: "secondExecutionCompletesOrder", description: "PARTIALLY_FILLED order of 100 with 60 filled, execution of 40", input: { status: "PARTIALLY_FILLED", quantity: 100, filled: 60, exec: 40 } },
        { id: "t4", name: "executionOnCancelledOrderIsRejected", description: "CANCELLED order of 100 with 20 filled, execution of 10", input: { status: "CANCELLED", quantity: 100, filled: 20, exec: 10 } },
        { id: "t5", name: "overfillIsRejected", description: "NEW order of 100, execution of 120", input: { status: "NEW", quantity: 100, filled: 0, exec: 120 } },
      ],
      context: "Expected outcomes: t1 FILLED · t2 PARTIALLY_FILLED · t3 FILLED · t4 IllegalStateException · t5 OverfillException.",
      prompt: "Run the tests to see the failure. Then rewrite the two highlighted conditions so that `applyExecution` follows the business rules described in the incident and in `OrderStatus`.",
      why: "A status is a fact about the whole order, not about the latest event. Deriving it from accumulated state — and guarding terminal states — is what makes a workflow trustworthy.",
    },
    {
      id: "tests",
      kind: "testcases",
      title: "Design the unit tests",
      points: 20,
      runner: "order-fill",
      minRows: 4,
      maxRows: 10,
      fields: [
        { id: "status", label: "Order status", type: "select", options: ["NEW", "PARTIALLY_FILLED", "FILLED", "CANCELLED"] },
        { id: "quantity", label: "Order qty", type: "number", min: 1 },
        { id: "filled", label: "Already filled", type: "number", min: 0 },
        { id: "exec", label: "Execution qty", type: "number", min: 1 },
      ],
      outcomes: ["FILLED", "PARTIALLY_FILLED", "IllegalStateException", "OverfillException"],
      prompt: "The existing five tests missed the defect. Write the test cases you would add or keep so that **every business rule is covered**, each with the outcome the specification requires. Aim for meaningful partitions and boundaries, not volume.",
      why: "Good tests are chosen by equivalence class and boundary — the cases where behaviour changes — so a regression cannot slip between them.",
    },
    {
      id: "doubles",
      kind: "grid",
      title: "Test doubles",
      points: 8,
      prompt: "In a **unit test of OrderFillService**, how should each collaborator be provided?",
      rows: [
        { id: "repo", label: "OrderRepository" },
        { id: "notifier", label: "FillNotifier" },
        { id: "order", label: "Order" },
        { id: "execution", label: "Execution" },
        { id: "status", label: "OrderStatus" },
      ],
      columns: [{ id: "how", label: "Provide as", type: "select", options: ["Real object", "Mockito mock", "Not needed"] }],
      why: "Mock the boundaries you don't own or that have side effects; use real value objects and domain logic so the test exercises behaviour, not your mocks.",
    },
    {
      id: "design",
      kind: "grid",
      title: "Design concepts",
      points: 7,
      prompt: "Match each observation about the code to the **object-oriented design concept** it illustrates.",
      rows: [
        { id: "terminal", label: "OrderStatus.isTerminal() decides which statuses accept executions" },
        { id: "inject", label: "OrderFillService receives OrderRepository through its constructor" },
        { id: "setter", label: "Order exposes setStatus(), so any class can put an order into any status" },
        { id: "overfill", label: "OverfillException extends TradeProcessingException" },
      ],
      columns: [{ id: "concept", label: "Concept", type: "select", options: ["Encapsulation", "Dependency injection / inversion", "Inheritance", "Design smell: weak encapsulation"] }],
      why: "Naming the design forces you to notice it — including where the model lets invalid states be written from outside.",
    },
    {
      id: "uml",
      kind: "diagram",
      title: "UML class diagram",
      points: 10,
      dialect: "class",
      palette: ["OrderFillService", "OrderRepository", "FillNotifier", "Order", "OrderStatus", "Execution", "OverfillException", "TradeProcessingException"],
      starter: "classDiagram\n  class OrderFillService {\n    +applyExecution(Order, Execution) Order\n  }\n  OrderFillService --> OrderRepository\n",
      help: "Associations: `A --> B` · dependency: `A ..> B` · inheritance: `Child --|> Parent` (or `Parent <|-- Child`).",
      prompt: "Complete the class diagram in Mermaid: show what `OrderFillService` depends on, what `Order` holds, and the exception hierarchy. Use the class names from the palette.",
      why: "A small, accurate class diagram is the fastest way to explain a design to a reviewer — and to spot a missing or wrong dependency.",
    },
    {
      id: "walkthrough",
      kind: "text",
      title: "Code walkthrough",
      points: 0,
      minWords: 80,
      prompt: "Write the walkthrough you would attach to your pull request: **what was wrong, what you changed and why, which tests prove it, and one design improvement** you would propose next (for example, moving status transitions into `Order`).",
      review: { max: 20, criteria: [{ id: "defect", label: "Defect explained", description: "Explains both defects: status derived from the single execution, and FILLED orders not treated as terminal.", max: 8 }, { id: "tests", label: "Test reasoning", description: "Links specific tests to the rules they protect, including boundaries.", max: 6 }, { id: "design", label: "Design improvement", description: "Proposes a sound OOAD improvement (e.g. encapsulate transitions in Order, remove the public setter).", max: 6 }] },
      why: "A walkthrough is how a fix earns trust from the people who will maintain it after you.",
    },
  ],
  outcome: "**The workflow behaves as intended.** Orders now complete when — and only when — their executions add up, finished orders refuse further executions, and your tests will catch it if that ever changes again.",
};

const PROCESS = `# ORD-PROC — Order lifecycle (Confluence page, v1.3, last edited 14 months ago)

1. An order is **received** from the web, mobile or advisor channel.
2. The order is **validated**: account open, security tradable, buying power or holdings sufficient.
   Invalid orders are **rejected** and the client is told why.
3. Valid orders are **routed** to a venue.
4. When the venue reports an execution, the order is set to **Filled**.
5. The client is **notified** that the order is filled.

## Documented requirements

| ID | Requirement |
| --- | --- |
| REQ-ORD-01 | Orders are validated for account status and buying power before routing. |
| REQ-ORD-02 | Rejected orders show the client the reason. |
| REQ-ORD-03 | Clients can cancel an order that has not been filled. |
| REQ-ORD-07 | An execution that would take the filled quantity above the order quantity is rejected and investigated. |
`;

const INTERVIEWS = `# Stakeholder interviews — Nov 19 (notes)

**Priya Shah, Head of Equity Trading:** "Large orders almost always fill in pieces. When an order is partly
filled, the remainder must stay working at the venue until it fills, the client cancels it, or the day ends."

**Marcus Lee, Client Service lead:** "Clients must be able to see when an order is only partly filled and how
much is still outstanding. Right now they either see 'Filled' too early or never see it at all."

**Ana Ruiz, Settlement Operations:** "If an execution shows up after an order is cancelled, it must not change the
order — and we need an alert, because someone has to call the venue."

**Tom Becker, Compliance:** "Overfills must be rejected and investigated. That's already in the requirements."

**Marcus Lee (again):** "Honestly the confirmation email should look nicer."

**Jin Park, Engineering manager:** "We should rewrite the OMS in a modern language while we're at it."

**Priya Shah:** "Validation of buying power before routing is fine as it is."
`;

const sa: ActivityContent = {
  key: "s3-sa",
  stage: 3,
  part: "sa",
  track: "sa",
  title: "The Order Lifecycle",
  role: "Systems Analyst, OMS team",
  minutes: 50,
  contentVersion: 1,
  intro: {
    epigraph: { text: "Before you change what a system does, be certain you can say what it was meant to do.", source: "Restoration Desk working notes" },
    narrative: `To read the ledgers in the next box, the Restoration Desk needs investigators who can reconstruct how a transaction was *supposed* to behave. The ITP's order management team has a live defect that demands exactly that.

Since release 4.12, the platform has been telling clients the wrong thing about their orders. The engineers will fix the code — but the code was written to a process description that was already incomplete. Nobody wrote down what should happen when an order fills in pieces.`,
    briefing: "You have the incident report, the out-of-date process page and this week's stakeholder interviews. Reconstruct the intended workflow, find what the requirements never said, and write it down so it can be built and tested.",
    objective: "Reconstruct the intended order lifecycle, identify the missing requirements, and express them as user stories with testable acceptance criteria.",
    deliverables: ["A process flow in Mermaid", "Classified stakeholder statements", "User stories with acceptance criteria", "Exception handling decisions", "An analysis summary"],
  },
  tools: ["The flow editor parses Mermaid flowchart syntax and draws a preview. On submission, the server checks the connections in your flow against the intended lifecycle; labels are yours to write."],
  resources: [
    { id: "incident", title: "Incident ITP-INC-2207", kind: "doc", body: INCIDENT },
    { id: "process", title: "ORD-PROC v1.3", kind: "doc", body: PROCESS },
    { id: "interviews", title: "Stakeholder interviews", kind: "doc", body: INTERVIEWS },
  ],
  tasks: [
    {
      id: "flow",
      kind: "diagram",
      title: "Reconstruct the workflow",
      points: 25,
      dialect: "flowchart",
      palette: ["Received", "Validate", "Rejected", "Route", "Execution", "OverfillCheck", "Alert", "FillCheck", "PartiallyFilled", "Filled", "Notify", "CancelRequest", "Cancelled"],
      starter: "flowchart TD\n  Received[Order received] --> Validate{Valid?}\n  Validate -->|no| Rejected[Rejected]\n",
      help: "Use the node ids in the palette so your flow can be checked; write any labels you like, e.g. `FillCheck{Fully filled?}`. Decisions: `A -->|yes| B`.",
      prompt: "Model the **intended** order lifecycle as a Mermaid flowchart — including what happens on a partial fill, on an overfill, and on a cancel request. Use the node ids from the palette.",
      why: "Drawing the flow exposes the paths nobody wrote down — here, the partial fill and the exceptions — before they become defects.",
    },
    {
      id: "statements",
      kind: "grid",
      title: "Find the missing requirements",
      points: 15,
      prompt: "Classify each stakeholder statement against the documented requirements in ORD-PROC v1.3.",
      rows: [
        { id: "remain", label: "The remainder of a partly filled order stays working until it fills, is cancelled or the day ends." },
        { id: "visible", label: "Clients can see when an order is partly filled and how much is outstanding." },
        { id: "after-cancel", label: "An execution after cancellation must not change the order, and raises an alert." },
        { id: "overfill", label: "Overfills are rejected and investigated." },
        { id: "email", label: "The confirmation email should look nicer." },
        { id: "rewrite", label: "Rewrite the OMS in a modern language." },
        { id: "buying-power", label: "Buying power is validated before routing." },
      ],
      columns: [{ id: "class", label: "Classification", type: "select", options: ["Already documented", "Missing requirement", "Not a requirement as stated"] }],
      why: "Separating needs from solutions and preferences keeps requirements testable and keeps the team building the right thing.",
    },
    {
      id: "stories",
      kind: "stories",
      title: "Write the user stories",
      points: 5,
      minStories: 2,
      maxStories: 4,
      minCriteria: 2,
      prompt: "Write **at least two user stories** for the missing requirements, in JIRA style, each with **acceptance criteria in Given / When / Then form** — including at least one exception path.",
      review: { max: 20, criteria: [{ id: "value", label: "User value", description: "Each story names a real role and a benefit tied to the incident (client visibility, remaining quantity working, safe handling after cancel).", max: 6 }, { id: "ac", label: "Acceptance criteria", description: "Criteria are specific, testable and include quantities/status values and at least one exception path.", max: 10 }, { id: "scope", label: "Scope", description: "Stories are small, independent and do not prescribe implementation.", max: 4 }] },
      why: "Acceptance criteria are the contract between analysis, engineering and testing; vague ones are how “Simplified fill status logic” reached production.",
    },
    {
      id: "exceptions",
      kind: "grid",
      title: "Exception handling",
      points: 15,
      prompt: "For each situation, choose the **expected business outcome**.",
      rows: [
        { id: "overfill", label: "An execution would take the filled quantity above the order quantity" },
        { id: "after-cancel", label: "An execution arrives after the cancellation was confirmed" },
        { id: "cancel-partial", label: "The client cancels an order that is partly filled" },
        { id: "venue-reject", label: "The venue rejects the routed order" },
        { id: "duplicate", label: "The venue repeats an execution report it already sent (same execution id)" },
      ],
      columns: [{ id: "outcome", label: "Expected outcome", type: "select", options: ["Reject the execution and alert operations", "Cancel the remaining quantity and confirm to the client", "Mark the order rejected and notify the client with the reason", "Ignore it as already processed and log it", "Apply it normally"] }],
      why: "Exception paths are where workflows break; deciding them explicitly is a core analyst responsibility.",
    },
    {
      id: "summary",
      kind: "text",
      title: "Analysis summary",
      points: 0,
      minWords: 80,
      prompt: "Summarise for the product owner: **what the process should do, what was missing from ORD-PROC v1.3, the expected business outcome once fixed,** and any open questions.",
      review: { max: 20, criteria: [{ id: "outcome", label: "Business outcome", description: "States clearly how status, client visibility and remaining quantity should behave.", max: 8 }, { id: "gaps", label: "Gaps", description: "Links the incident to the missing requirements, not just to the code change.", max: 7 }, { id: "questions", label: "Open questions", description: "Raises sensible open questions (e.g. end-of-day handling, notification frequency).", max: 5 }] },
      why: "A clear summary lets a product owner make decisions without reading every artifact you produced.",
    },
  ],
  outcome: "**The workflow is reconstructed.** The order lifecycle now has a documented path for every partial fill and exception, and the stories you wrote can be built and tested.",
};

export const STAGE_3: StageContent = {
  position: 3,
  numeral: "III",
  title: "Reconstructing the Trading Workflow",
  description: "A trade-processing workflow is reporting the wrong status. Reconstruct what the system was supposed to do — in code or in requirements — and prove it.",
  config: "track_specific",
  internalLabel: "Program week 4 · tests Week 3: SWE Java/JUnit/Mockito/OOAD/UML in Mermaid; SA BA foundations, process flows, user stories, acceptance criteria",
  activities: [swe, sa],
};

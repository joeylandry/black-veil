import type { ActivityContent, StageContent } from "../types";

/*
 * Restoration V — The Customer-Facing Trade Experience. Track-specific. Tests Week 5: SWE Angular, TypeScript,
 * reactive forms/validation, route guards, HTTP interceptors with JWT, Playwright; SA UI/UX design, WCAG 2.2,
 * state diagrams, acceptance criteria for screens.
 */

const COMPLAINTS = `# Trade ticket — complaints since web release 6.3 (Nov 2026)

| Ref | Channel | What the customer reported |
| --- | --- | --- |
| CX-3301 | Chat | "It let me send a sell order for 2.5 shares of NRTH. Then it was rejected by the back office an hour later." |
| CX-3307 | Phone | "I tried to **buy** 300 shares and it said I didn't hold enough shares. I don't need to hold shares to buy them!" |
| CX-3312 | Email | "I submitted an order for 0 shares by accident. Why was that even possible?" |
| CX-3318 | Phone | Screen-reader user: "When something's wrong the field just turns red. My reader says nothing. I can't tell what failed." |
| CX-3320 | Chat | "I left the ticket open over lunch, pressed Submit and got a blank error page." |
| CX-3326 | Accessibility audit | "The Buy/Sell toggle can't be reached with the keyboard; the focus outline is removed." |
| CX-3329 | Security review | "Our customer's bearer token appeared in the market-data CDN's access logs." |
`;

const RULES = `# Trade ticket — business rules (Trading Product, v6)

1. Quantity is **required** and must be a **whole number of shares, at least 1**. (Fractional orders are not offered in v6.)
2. A **SELL** cannot exceed the shares held in the account. **BUY** orders are limited by buying power, which the server checks — the ticket does **not** limit buys by holdings.
3. **Limit** orders require a limit price greater than 0; **market** orders have no price.
4. Before sending, the customer sees a **review step** summarising the order and confirms it.
5. Only an **authenticated session with an unexpired token** may open the ticket. An expired session goes to the sign-in page and returns to the ticket afterwards.
6. The customer's bearer token is sent **only to the ITP API** (\`https://api.itp.example/\`), never to third parties such as the market-data CDN.
7. Errors are shown next to the field **in text**, are announced to assistive technology, and say how to fix them.
`;

const VALIDATOR_TEMPLATE = `// trade-ticket/quantity.validator.ts
import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export function quantityValidator(side: () => 'BUY' | 'SELL', held: () => number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const qty: number | null = control.value;      // <input type="number"> gives a number, or null when empty
    const holdings = held();
    if (qty === null) return { required: true };
    if (⟦invalid⟧) return { invalidQuantity: true };
    if (⟦exceeds⟧) return { exceedsHoldings: { held: holdings } };
    return null;
  };
}
`;

const AUTH_TEMPLATE = `// core/auth.interceptor.ts
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(AuthService).token;          // string | null
  if (token && ⟦attach⟧) {
    req = req.clone({ setHeaders: { Authorization: \`Bearer \${token}\` } });
  }
  return next(req);
};

// core/auth.guard.ts
export const authGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthService);                 // hasToken(), isExpired(), isAuthenticated()
  return ⟦allow⟧ ? true : inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};
`;

const COMPONENT = `// trade-ticket/trade-ticket.component.ts (excerpt)
@Component({ selector: 'itp-trade-ticket', templateUrl: './trade-ticket.component.html' })
export class TradeTicketComponent {
  private fb = inject(NonNullableFormBuilder);
  side = signal<'BUY' | 'SELL'>('BUY');
  held = signal(0);   // shares of the selected symbol held in the account

  form = this.fb.group({
    symbol: ['', Validators.required],
    side: ['BUY' as 'BUY' | 'SELL'],
    orderType: ['MARKET' as 'MARKET' | 'LIMIT'],
    quantity: this.fb.control<number | null>(null, quantityValidator(this.side, this.held)),
    limitPrice: this.fb.control<number | null>(null),
  });
}

// app.routes.ts
export const routes: Routes = [
  { path: 'trade', component: TradeTicketComponent, canActivate: [authGuard] },
  { path: 'login', component: LoginComponent },
];

// app.config.ts
provideHttpClient(withInterceptors([authInterceptor]))
`;

const swe: ActivityContent = {
  key: "s5-swe",
  stage: 5,
  part: "swe",
  track: "swe",
  title: "The Trade Ticket",
  role: "Software Engineer, web trading",
  minutes: 20,
  contentVersion: 1,
  intro: {
    epigraph: { text: "What the customer saw is part of the record too.", source: "Restoration Desk working notes" },
    narrative: `The next recovered box holds the institution's correspondence with the people it served — the face it showed the public. The Restoration Desk will only sign off on reading it once the ITP's own public face is trustworthy.

Since web release 6.3 the trade ticket has been accepting orders it should refuse, refusing orders it should accept, and sending customers' tokens where they should never go.`,
    briefing: "You have the complaints log, the ticket's business rules, the Angular code for the quantity validator, HTTP interceptor and route guard, and an interactive copy of the ticket as released. Reproduce the defects, correct the validator and the security plumbing, and design the end-to-end tests that would have caught them.",
    objective: "Make the trade ticket enforce the business rules on the client, protect the customer's token and session, and prove it with end-to-end test scenarios.",
    deliverables: ["A corrected quantity validator", "A corrected interceptor and route guard", "Playwright test scenarios with expected results", "Locator and assertion choices", "An engineering summary"],
  },
  tools: [
    "The ticket preview is an interactive model of release 6.3 inside the Restoration Bench — it does not call a real API.",
    "“Run tests” evaluates your TypeScript conditions with the Restoration Bench expression runner inside a model of the validator, interceptor and guard. It is not the Angular compiler or a browser test runner; the server re-runs the same checks (plus hidden ones) when you submit.",
  ],
  resources: [
    { id: "complaints", title: "Complaints log", kind: "doc", body: COMPLAINTS },
    { id: "rules", title: "Business rules", kind: "doc", body: RULES },
    { id: "ticket", title: "Ticket preview (release 6.3)", kind: "ticket" },
    { id: "code", title: "Angular code", kind: "files", files: [{ path: "trade-ticket.component.ts", language: "typescript", content: COMPONENT }] },
  ],
  tasks: [
    {
      id: "validator",
      kind: "code",
      title: "Correct the quantity validator",
      points: 25,
      runner: "trade-ticket",
      language: "typescript",
      fileName: "trade-ticket/quantity.validator.ts",
      template: VALIDATOR_TEMPLATE,
      slots: [
        { id: "invalid", label: "When is the quantity itself invalid?", initial: "qty < 0" },
        { id: "exceeds", label: "When does the order exceed holdings?", initial: "qty > holdings" },
      ],
      tests: [
        { id: "v1", name: "buy 100 with no holdings is valid", description: "BUY 100, holds 0", input: { side: "BUY", qty: "100", holdings: 0 } },
        { id: "v2", name: "empty quantity is required", description: "BUY (empty), holds 0", input: { side: "BUY", qty: "", holdings: 0 } },
        { id: "v3", name: "sell more than held is refused", description: "SELL 600, holds 500", input: { side: "SELL", qty: "600", holdings: 500 } },
        { id: "v4", name: "zero shares is invalid", description: "BUY 0, holds 0", input: { side: "BUY", qty: "0", holdings: 0 } },
        { id: "v5", name: "fractional shares are invalid", description: "SELL 2.5, holds 500", input: { side: "SELL", qty: "2.5", holdings: 500 } },
      ],
      context: "Expected: v1 valid · v2 required · v3 exceedsHoldings · v4 invalidQuantity · v5 invalidQuantity. Available: `qty`, `side` ('BUY' | 'SELL'), `holdings`, `Number.isInteger(x)`.",
      prompt: "Run the tests, then rewrite the two conditions so the validator enforces **rules 1 and 2** exactly.",
      why: "Client-side validation is a usability feature that must mirror the server's rules precisely — too loose lets bad orders through, too strict blocks legitimate customers.",
    },
    {
      id: "security",
      kind: "code",
      title: "Correct the interceptor and guard",
      points: 20,
      runner: "auth-http",
      language: "typescript",
      fileName: "core/auth.interceptor.ts · core/auth.guard.ts",
      template: AUTH_TEMPLATE,
      slots: [
        { id: "attach", label: "Interceptor: which requests get the token?", initial: "true" },
        { id: "allow", label: "Guard: who may open the ticket?", initial: "auth.hasToken()" },
      ],
      tests: [
        { id: "s1", name: "API call carries the token", description: "GET https://api.itp.example/v6/orders with a token", input: { kind: "interceptor", url: "https://api.itp.example/v6/orders", token: true } },
        { id: "s2", name: "CDN call never carries the token", description: "GET https://cdn.marketdata.example/quotes/NRTH with a token", input: { kind: "interceptor", url: "https://cdn.marketdata.example/quotes/NRTH", token: true } },
        { id: "s3", name: "valid session opens the ticket", description: "token expiring in 900s", input: { kind: "guard", token: true, expiresInSec: 900 } },
        { id: "s4", name: "expired session goes to sign-in", description: "token expired 60s ago", input: { kind: "guard", token: true, expiresInSec: -60 } },
      ],
      context: "Expected: s1 Authorization attached · s2 No Authorization header · s3 Ticket opens · s4 Redirect to /login. Available: `req.url`, `API_BASE`, `token`, `auth.hasToken()`, `auth.isExpired()`, `auth.isAuthenticated()`, string `startsWith`.",
      prompt: "Rewrite the interceptor condition (**rule 6**) and the guard condition (**rule 5**).",
      why: "A bearer token is a key: send it only to the audience it was issued for, and check expiry before a customer invests time in a form that will fail.",
    },
    {
      id: "e2e",
      kind: "testcases",
      title: "Design the Playwright scenarios",
      points: 20,
      runner: "trade-ticket",
      minRows: 5,
      maxRows: 12,
      fields: [
        { id: "side", label: "Side", type: "select", options: ["BUY", "SELL"] },
        { id: "qty", label: "Quantity typed", type: "text" },
        { id: "holdings", label: "Shares held", type: "number", min: 0 },
      ],
      outcomes: ["valid", "required", "invalidQuantity", "exceedsHoldings"],
      prompt: "Each row becomes a Playwright test that fills the ticket and asserts the validation result. Choose scenarios that cover **every partition and boundary** of rules 1–2, each with the result the rules require.",
      why: "End-to-end tests are expensive, so each one must earn its place by covering a distinct partition or boundary the customer can actually hit.",
    },
    {
      id: "locators",
      kind: "grid",
      title: "Locators and assertions",
      points: 10,
      prompt: "For each step of the Playwright test for CX-3318, choose the **most robust** approach.",
      rows: [
        { id: "find-qty", label: "Find the quantity field" },
        { id: "submit", label: "Click the review button" },
        { id: "error", label: "Check the quantity error is shown to every user" },
        { id: "wait", label: "Wait for the review summary to appear" },
      ],
      columns: [
        {
          id: "how",
          label: "Approach",
          type: "select",
          options: [
            "page.getByLabel('Quantity')",
            "page.locator('#mat-input-3')",
            "page.getByRole('button', { name: 'Review order' })",
            "page.locator('div > form > button:nth-child(5)')",
            "expect(page.getByRole('alert')).toHaveText(/whole number/)",
            "expect(page.locator('.ng-invalid')).toHaveCSS('color', 'rgb(255, 0, 0)')",
            "await expect(page.getByRole('heading', { name: 'Review your order' })).toBeVisible()",
            "await page.waitForTimeout(3000)",
          ],
        },
      ],
      why: "User-facing locators (role, label) survive refactors and double as accessibility checks; fixed sleeps and CSS-colour assertions make tests slow and test the wrong thing.",
    },
    {
      id: "summary",
      kind: "text",
      title: "Engineering summary",
      points: 0,
      minWords: 70,
      prompt: "Summarise for the release review: **what was wrong in 6.3, how your changes fix each complaint you addressed, and what still needs the server (or another team) to be safe**.",
      review: { max: 25, criteria: [{ id: "defects", label: "Defects explained", description: "Validator (zero/fraction, buy blocked by holdings), interceptor token leak, guard ignoring expiry — linked to complaints.", max: 9 }, { id: "defence", label: "Defence in depth", description: "Recognises client validation is not a control: server must re-validate, token audience, refresh/expiry handling.", max: 8 }, { id: "tests", label: "Testing", description: "Explains how the e2e scenarios and locator choices prevent regression, including accessibility.", max: 8 }] },
      why: "The release reviewer needs to know what is fixed, what is only mitigated, and where responsibility lies.",
    },
  ],
  outcome: "**The public face is honest again.** The ticket refuses what the rules refuse, accepts what they allow, keeps the customer's token to the ITP API and sends expired sessions to sign in — and there are tests that will say so on every release.",
};

const TEMPLATE_HTML = `<form [formGroup]="form" class="ticket">
  <h2 class="ticket-title">Trade</h2>
  <div class="toggle">
    <div class="opt" (click)="setSide('BUY')">Buy</div>
    <div class="opt" (click)="setSide('SELL')">Sell</div>
  </div>
  <label for="symbol">Symbol</label>
  <input id="symbol" formControlName="symbol" />
  <input formControlName="quantity" type="number" placeholder="Qty" />
  <div class="err" *ngIf="qtyInvalid" style="color:#ff0000"></div>
  <select formControlName="orderType">
    <option value="MARKET">Market</option>
    <option value="LIMIT">Limit</option>
  </select>
  <label for="limit">Limit price</label>
  <input id="limit" formControlName="limitPrice" type="number" />
  <span class="hint" style="color:#b8b8b8">Prices in USD</span>
  <img src="assets/info.svg" class="info" (click)="openHelp()" />
  <button type="submit" class="send" style="outline:none">Send</button>
  <a class="cancel" style="font-size:9px">x</a>
</form>
`;

const STATE_NOTES = `# Ticket behaviour — notes from the product owner

- The ticket opens **empty** for editing. Any change re-validates.
- When the customer presses **Review**, an invalid form stays in editing with errors shown; a valid form moves to **review**.
- From review the customer can go **back to editing** or **confirm**.
- Confirming **submits** the order. The API answers **accepted** (confirmation screen), **rejected** (reason shown, back to editing) or the request **times out** (customer must not be told it failed if it may have been placed — show "pending, check your orders").
- If the session **expires** at any point, the customer signs in again and **returns to the ticket with their entries kept**.
- From the confirmation screen the customer can start a **new order**.
`;

const sa: ActivityContent = {
  key: "s5-sa",
  stage: 5,
  part: "sa",
  track: "sa",
  title: "The Customer's View",
  role: "Systems Analyst, digital experience",
  minutes: 20,
  contentVersion: 1,
  intro: {
    epigraph: { text: "What the customer saw is part of the record too.", source: "Restoration Desk working notes" },
    narrative: `The next recovered box holds the institution's correspondence with the people it served — the face it showed the public. The Restoration Desk will only sign off on reading it once the ITP's own public face is trustworthy.

Since web release 6.3 complaints about the trade ticket have been arriving from every channel, including from customers who use assistive technology.`,
    briefing: "You have the complaints log, the business rules, the product owner's notes on how the ticket should behave, its markup and an interactive copy of the ticket as released. Audit it against WCAG 2.2, model its behaviour as a state diagram and write testable acceptance criteria for the screen.",
    objective: "Define what a correct, accessible trade ticket must do, in a form engineering and testing can build and verify against.",
    deliverables: ["A WCAG 2.2 audit of the ticket", "Prioritised usability findings", "A state diagram of the ticket", "Acceptance criteria for the screen", "A recommendation"],
  },
  tools: ["The ticket preview is an interactive model of release 6.3 — use the keyboard and try invalid inputs. The state-diagram editor parses Mermaid stateDiagram-v2 syntax; the server checks the transitions when you submit."],
  resources: [
    { id: "complaints", title: "Complaints log", kind: "doc", body: COMPLAINTS },
    { id: "rules", title: "Business rules", kind: "doc", body: RULES },
    { id: "notes", title: "Product owner's notes", kind: "doc", body: STATE_NOTES },
    { id: "ticket", title: "Ticket preview (release 6.3)", kind: "ticket" },
  ],
  tasks: [
    {
      id: "audit",
      kind: "linereview",
      title: "WCAG 2.2 audit",
      points: 25,
      maxFlags: 12,
      prompt: "Flag each line of the ticket markup that fails **WCAG 2.2 (level AA)** and choose the success criterion it fails. Lines that conform should not be flagged.",
      categories: ["1.1.1 Non-text Content", "1.3.1 Info and Relationships", "1.4.3 Contrast (Minimum)", "2.1.1 Keyboard", "2.4.7 Focus Visible", "2.5.8 Target Size (Minimum)", "3.3.1 Error Identification", "3.3.2 Labels or Instructions", "4.1.2 Name, Role, Value"],
      files: [{ path: "trade-ticket.component.html", language: "html", content: TEMPLATE_HTML }],
      why: "WCAG criteria make accessibility testable. Naming the exact criterion tells engineering what “fixed” means.",
    },
    {
      id: "findings",
      kind: "grid",
      title: "Prioritise the usability findings",
      points: 15,
      prompt: "Rate each finding using the severity scale the digital team uses: **Critical** — blocks a task or causes financial harm; **Major** — causes errors or significant delay; **Minor** — friction or cosmetic.",
      rows: [
        { id: "fraction", label: "Fractional and zero quantities can be submitted (CX-3301, CX-3312)" },
        { id: "buy-blocked", label: "Buy orders are blocked by holdings (CX-3307)" },
        { id: "sr-errors", label: "Errors are shown only by colour (CX-3318)" },
        { id: "keyboard", label: "Buy/Sell toggle unreachable by keyboard (CX-3326)" },
        { id: "expiry", label: "Expired session ends in a blank error page and loses entries (CX-3320)" },
        { id: "cancel", label: "The cancel link is a small “x”" },
      ],
      columns: [{ id: "severity", label: "Severity", type: "select", options: ["Critical", "Major", "Minor"] }],
      why: "Severity tied to customer harm decides what blocks a release and what goes to the backlog.",
    },
    {
      id: "states",
      kind: "diagram",
      title: "State diagram",
      points: 25,
      dialect: "state",
      palette: ["Editing", "Review", "Submitting", "Confirmed", "Rejected", "Pending", "SignIn"],
      starter: "stateDiagram-v2\n  [*] --> Editing\n  Editing --> Editing : change / revalidate\n",
      help: "Transitions: `Editing --> Review : review [valid]`. Start with `[*]`. Use the state names in the palette.",
      prompt: "Model the ticket's behaviour from the product owner's notes as a **Mermaid state diagram**: every state, and every transition with its event (and guard, where there is one).",
      why: "A state diagram makes every path explicit — including the timeout and session-expiry paths that complaints show were never designed.",
    },
    {
      id: "criteria",
      kind: "stories",
      title: "Acceptance criteria",
      points: 5,
      minStories: 2,
      maxStories: 4,
      minCriteria: 3,
      prompt: "Write **user stories with Given / When / Then acceptance criteria** for the ticket: cover quantity validation, accessible error messages, and session expiry.",
      review: { max: 20, criteria: [{ id: "testable", label: "Testable", description: "Criteria name concrete inputs and observable results (e.g. message text, focus, announced error).", max: 8 }, { id: "coverage", label: "Coverage", description: "Covers rules 1–2, accessible errors (WCAG 3.3.1/4.1.2) and expiry returning with entries kept.", max: 8 }, { id: "form", label: "Form", description: "Stories have role, need and benefit; criteria do not prescribe implementation.", max: 4 }] },
      why: "Screen acceptance criteria that include accessibility are how “accessible” stops being an afterthought.",
    },
    {
      id: "recommend",
      kind: "text",
      title: "Recommendation",
      points: 0,
      minWords: 60,
      prompt: "Recommend **what must be fixed before the ticket stays in production, and what can follow**. Justify the order using customer harm and WCAG obligations.",
      review: { max: 10, criteria: [{ id: "priority", label: "Prioritisation", description: "Financial-harm and access-blocking issues first, with reasons.", max: 5 }, { id: "evidence", label: "Evidence", description: "Ties recommendations to complaints, rules and criteria.", max: 5 }] },
      why: "An analyst's audit becomes change only when it ends in a prioritised, defensible recommendation.",
    },
  ],
  outcome: "**The customer's view is defined.** Engineering and testing now have an audited, modelled and testable description of what the trade ticket must do — for every customer, on every path.",
};

export const STAGE_5: StageContent = {
  position: 5,
  numeral: "V",
  title: "The Customer-Facing Trade Experience",
  description: "Customers have been placing orders the platform should refuse — and some cannot place orders at all. Investigate what the public face of the platform actually lets people do.",
  config: "track_specific",
  internalLabel: "Program week 6 · tests Week 5: SWE Angular/TypeScript forms, route guards, JWT interceptor, Playwright; SA UI/UX, WCAG 2.2, state diagrams, screen acceptance criteria",
  activities: [swe, sa],
};

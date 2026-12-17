import type { ActivityContent, StageContent } from "../types";
import { DEMO_TOKENS } from "../services/accounts";

/*
 * Restoration VI — The Identity and Integration Investigation. Track-specific. Tests Week 6: SWE NestJS, JWT,
 * bcrypt, Jest, OpenAPI; SA API contracts (OpenAPI), SOAP/WSDL, COBOL/CICS integration, Kafka awareness,
 * sequence diagrams, defect reporting.
 */

const SWE_INCIDENT = `# Security incident ITP-SEC-0412 — account data visible to the wrong customer

**Opened:** Mon Nov 23 2026 09:12 · **Service:** identity-service (NestJS) 3.4.0

A penetration tester reports two findings against \`GET /accounts/:id\`:

1. While signed in as customer **C-1017**, they could read account **A-10450**, which belongs to customer C-1022.
2. They edited a token's header to \`{"alg":"none"}\`, removed the signature, changed \`sub\` — and the API accepted it.

They also note that \`POST /auth/login\` answers *"User not found"* for unknown usernames and *"Wrong password"* for
known ones, and that the login request body appears in the application log.

**Access rules (Identity policy IP-3):** a customer may read only accounts they own. An advisor may read accounts
for which they are the assigned advisor. Tokens are HS256, issued by \`itp-identity\`, and valid for 15 minutes.
`;

const TOKENS = `# Token vault (test environment)

Simulated clock: **Mon 23 Nov 2026 10:00 UTC**. Paste a token after \`Bearer \` in the Authorization header.

| Token | Claims |
| --- | --- |
| customer | HS256 · iss itp-identity · sub **C-1017** · customer · valid 10 min |
| advisor | HS256 · iss itp-identity · sub **ADV-07** · advisor · valid 13 min |
| expired | HS256 · iss itp-identity · sub C-1017 · customer · **expired** 6 min ago |
| forged | **alg none** · no signature · sub C-1022 · customer |
| foreign | HS256 · iss **partner-sso** · sub C-1022 · customer |

\`\`\`
customer  ${DEMO_TOKENS.customer}
advisor   ${DEMO_TOKENS.advisor}
expired   ${DEMO_TOKENS.expired}
forged    ${DEMO_TOKENS.forged}
foreign   ${DEMO_TOKENS.foreign}
\`\`\`

Accounts: **A-10442** owner C-1017, advisor ADV-07 · **A-10450** owner C-1022, advisor ADV-11 · **A-10468** owner C-1022, advisor ADV-07.
Test login: username \`m.calder\`, password \`Harbour-Light-42\`.
`;

const GUARDS_TEMPLATE = `// auth/jwt-auth.guard.ts
@Injectable()
export class JwtAuthGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const token = decodeBearer(ctx);            // { alg, iss, sub, role, exp } — null if absent
    const now = Math.floor(Date.now() / 1000);
    if (!token || !(⟦valid⟧)) throw new UnauthorizedException();
    ctx.switchToHttp().getRequest().user = { sub: token.sub, role: token.role };
    return true;
  }
}

// accounts/account-access.guard.ts
@Injectable()
export class AccountAccessGuard implements CanActivate {
  constructor(private readonly accounts: AccountsService) {}
  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    const user = req.user;                       // { sub, role }
    const account = await this.accounts.findOne(req.params.id);   // { id, ownerId, advisorId } or NotFoundException
    if (!(⟦canRead⟧)) throw new ForbiddenException();
    return true;
  }
}
`;

const AUTH_SERVICE = `@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  constructor(private users: UsersService, private jwt: JwtService) {}

  async login(dto: LoginDto) {
    this.logger.log(\`login attempt \${JSON.stringify(dto)}\`);
    const user = await this.users.findByUsername(dto.username);
    if (!user) throw new NotFoundException('User not found');
    const ok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Wrong password');
    return { access_token: this.jwt.sign({ sub: user.id, role: user.role }, { expiresIn: '30d' }) };
  }

  async register(dto: RegisterDto) {
    const passwordHash = await bcrypt.hash(dto.password, 12);
    return this.users.create({ ...dto, passwordHash });
  }
}
`;

const JWT_MODULE = `JwtModule.register({
  secret: 'itp-dev-secret',
  signOptions: { issuer: 'itp-identity' },
  verifyOptions: { issuer: 'itp-identity' },
}),
`;

const OPENAPI = `paths:
  /auth/login:
    post:
      requestBody: { content: { application/json: { schema: { $ref: '#/components/schemas/LoginDto' } } } }
      responses:
        '200': { description: Token issued }
        '404': { description: User not found }
  /accounts/{id}:
    get:
      responses:
        '200': { content: { application/json: { schema: { $ref: '#/components/schemas/Account' } } } }
components:
  schemas:
    Account:
      properties:
        id: { type: string }
        ownerId: { type: string }
        ownerPasswordHash: { type: string }
`;

const swe: ActivityContent = {
  key: "s6-swe",
  stage: 6,
  part: "swe",
  track: "swe",
  title: "Who May Read This Account",
  role: "Software Engineer, identity platform",
  minutes: 20,
  contentVersion: 1,
  intro: {
    epigraph: { text: "A name on a page is only as good as whoever vouches for it.", source: "Restoration Desk working notes" },
    narrative: `The next box is a register of names — who was admitted, on whose word, to which rooms. The Restoration Desk will not open a register of identities on a platform that cannot keep its own straight.

This morning a penetration tester read another customer's account by changing a few characters in a token.`,
    briefing: "You have the security incident, a token vault with test tokens, the NestJS guards, the auth service and module configuration, the OpenAPI excerpt, and an API workbench pointed at a simulation of identity-service that runs your guard code. Fix authentication and authorisation, design the Jest tests, prove the fix with requests, and review the rest of the login path.",
    objective: "Make identity-service authenticate tokens properly and authorise access to accounts according to policy IP-3, and prove it.",
    deliverables: ["Corrected token and access guards", "Jest test cases for the guards", "Validated API behaviour", "A security review of the login path", "A remediation summary"],
  },
  tools: [
    "“Run tests” evaluates your TypeScript conditions with the Restoration Bench expression runner inside a model of the two guards. It is not Node or Jest; the server re-runs the same checks plus hidden ones on submission.",
    "The API workbench calls a deterministic simulation of identity-service. Its guards run your conditions. Password checks are simulated: no bcrypt hashing runs in the browser.",
  ],
  resources: [
    { id: "incident", title: "Incident ITP-SEC-0412", kind: "doc", body: SWE_INCIDENT },
    { id: "tokens", title: "Token vault", kind: "doc", body: TOKENS },
    { id: "code", title: "identity-service code", kind: "files", files: [
      { path: "auth/auth.service.ts", language: "typescript", content: AUTH_SERVICE },
      { path: "auth/auth.module.ts", language: "typescript", content: JWT_MODULE },
      { path: "openapi.yaml", language: "yaml", content: OPENAPI },
    ] },
  ],
  tasks: [
    {
      id: "authz",
      kind: "code",
      title: "Correct the guards",
      points: 30,
      runner: "authz",
      language: "typescript",
      fileName: "auth/jwt-auth.guard.ts · accounts/account-access.guard.ts",
      template: GUARDS_TEMPLATE,
      slots: [
        { id: "valid", label: "JwtAuthGuard: when is a token acceptable?", initial: "token.exp > now" },
        { id: "canRead", label: "AccountAccessGuard: who may read this account?", initial: "user.role == 'customer' || user.role == 'advisor'" },
      ],
      tests: [
        { id: "g1", name: "owner reads own account", description: "customer C-1017 → A-10442", input: { alg: "HS256", iss: "itp-identity", sub: "C-1017", role: "customer", expIn: 600, account: "A-10442" } },
        { id: "g2", name: "customer cannot read another customer's account", description: "customer C-1017 → A-10450", input: { alg: "HS256", iss: "itp-identity", sub: "C-1017", role: "customer", expIn: 600, account: "A-10450" } },
        { id: "g3", name: "unsigned token is rejected", description: "alg none, C-1022 → A-10450", input: { alg: "none", iss: "itp-identity", sub: "C-1022", role: "customer", expIn: 600, account: "A-10450" } },
        { id: "g4", name: "expired token is rejected", description: "expired C-1017 → A-10442", input: { alg: "HS256", iss: "itp-identity", sub: "C-1017", role: "customer", expIn: -400, account: "A-10442" } },
        { id: "g5", name: "assigned advisor may read", description: "advisor ADV-07 → A-10442", input: { alg: "HS256", iss: "itp-identity", sub: "ADV-07", role: "advisor", expIn: 600, account: "A-10442" } },
      ],
      context: "Expected: g1 200 OK · g2 403 Forbidden · g3 401 Unauthorized · g4 401 Unauthorized · g5 200 OK. Available: `token.alg`, `token.iss`, `token.exp`, `now`, `user.sub`, `user.role`, `account.ownerId`, `account.advisorId`.",
      prompt: "Rewrite the two conditions so the guards enforce the token rules and **access policy IP-3**.",
      why: "Authentication answers “who are you?”; authorisation answers “may you touch this?”. Broken object-level authorisation — checking the role but not the owner — is the most common API vulnerability.",
    },
    {
      id: "jest",
      kind: "testcases",
      title: "Design the Jest tests",
      points: 15,
      runner: "authz",
      minRows: 5,
      maxRows: 12,
      fields: [
        { id: "alg", label: "alg", type: "select", options: ["HS256", "none", "RS256"] },
        { id: "iss", label: "iss", type: "select", options: ["itp-identity", "partner-sso"] },
        { id: "expIn", label: "Expires in (s)", type: "number" },
        { id: "sub", label: "sub", type: "select", options: ["C-1017", "C-1022", "ADV-07", "ADV-11"] },
        { id: "role", label: "role", type: "select", options: ["customer", "advisor"] },
        { id: "account", label: "Account", type: "select", options: ["A-10442", "A-10450", "A-10468"] },
      ],
      outcomes: ["200 OK", "401 Unauthorized", "403 Forbidden"],
      prompt: "Each row becomes a Jest test of the guards with mocked `AccountsService`. Choose cases that cover **every rule of the token check and of IP-3**, including the boundaries, each with the response the policy requires.",
      why: "Security tests must cover the negative space — every way to be refused — not just the happy path.",
    },
    {
      id: "probe",
      kind: "api",
      title: "Prove it against the API",
      points: 20,
      service: "accounts",
      prompt: "Use the API workbench and the token vault. For each behaviour, **attach a request from your history that demonstrates it** with your corrected guards.",
      goals: [
        { id: "own", label: "A customer reads their own account (200)" },
        { id: "other", label: "A customer is refused another customer's account (403)" },
        { id: "forged", label: "A forged, unsigned token is refused (401)" },
        { id: "advisor", label: "An advisor reads an account they are assigned to (200)" },
        { id: "login", label: "A failed login does not reveal whether the username exists (401)" },
      ],
      presets: [
        { method: "GET", path: "/accounts/A-10442", headers: { Authorization: `Bearer ${DEMO_TOKENS.customer}` }, body: "" },
        { method: "POST", path: "/auth/login", headers: { "Content-Type": "application/json" }, body: '{\n  "username": "m.calder",\n  "password": "Harbour-Light-42"\n}' },
      ],
      why: "A fix is proven by exercising the attack that found it — and by confirming legitimate users still get in.",
    },
    {
      id: "review",
      kind: "linereview",
      title: "Review the login path",
      points: 15,
      maxFlags: 10,
      prompt: "Flag each line that is a security weakness and choose the **OWASP Top 10 (2025)** category that fits best. Lines that are sound should not be flagged.",
      categories: ["A01 Broken Access Control", "A02 Security Misconfiguration", "A04 Cryptographic Failures", "A07 Authentication Failures", "A09 Security Logging and Alerting Failures"],
      files: [
        { path: "auth/auth.service.ts", language: "typescript", content: AUTH_SERVICE },
        { path: "auth/auth.module.ts", language: "typescript", content: JWT_MODULE },
        { path: "openapi.yaml", language: "yaml", content: OPENAPI },
      ],
      why: "Identity flaws compound: a logged password, an enumerable username and a month-long token together make one compromise into many.",
    },
    {
      id: "summary",
      kind: "text",
      title: "Remediation summary",
      points: 0,
      minWords: 80,
      prompt: "Write the remediation summary for ITP-SEC-0412: **each finding, its root cause, your fix, and how the tests and contract now prevent it returning**.",
      review: { max: 20, criteria: [{ id: "findings", label: "Findings and causes", description: "IDOR (role not ownership), alg none / unverified signature and issuer, enumeration, password logging, 30-day tokens.", max: 8 }, { id: "fixes", label: "Fixes", description: "Ownership/advisor check, algorithm pinning and issuer verification, generic 401, no body logging, short expiry, secret from config.", max: 7 }, { id: "assurance", label: "Assurance", description: "Jest negative cases, OpenAPI security scheme and 401/403 responses, no hashes in schemas.", max: 5 }] },
      why: "Security fixes are only durable when the reasoning and the guarding tests are on record.",
    },
  ],
  outcome: "**Identities hold.** Tokens are verified properly, customers see only their own accounts, advisors only their clients', and the login path no longer leaks who is a customer or what they typed.",
};

const SA_INCIDENT = `# Defect report request — address changes (raised by Customer Operations)

Since the new **Profile API** went live on Nov 9, customers who change their address in the app see "Address
updated" and receive a confirmation e-mail — but statements and tax forms still go to **wrong addresses**.

Examples from the customer master (CICS/VSAM, viewed in the operations console):

| Customer | Address entered in the app | What the customer master holds |
| --- | --- | --- |
| C-2214 | 1180 Commonwealth Avenue, Apartment 4B, Allston Village | \`1180 COMMONWEALTH AVENUE, APAR\` |
| C-2231 | 14 Merrion Square North, Dublin · Eircode **D02 XY45** | postcode \`00000\` |
| C-2240 | 77 Harbour Road · effective date 2026-12-01 | effective \`20261201\` ✓ |
| C-2252 | 9 Elm Street (change failed: CICS abend ACUP) | unchanged — **but the confirmation e-mail was sent** |
`;

const PROFILE_OPENAPI = `paths:
  /customers/{customerId}/address:
    put:
      summary: Change a customer's mailing address
      requestBody:
        content:
          application/json:
            schema:
              type: object
              properties:
                line1:         { type: string, maxLength: 60 }
                city:          { type: string, maxLength: 40 }
                postalCode:    { type: string, maxLength: 10 }
                country:       { type: string, pattern: "^[A-Z]{2}$" }
                effectiveDate: { type: string }
      responses:
        "200": { description: Address updated }
`;

const WSDL = `<wsdl:definitions name="CustomerMaintenance" targetNamespace="urn:itp:custmaint">
  <wsdl:types>
    <xsd:element name="UpdateAddressRequest">
      <xsd:complexType><xsd:sequence>
        <xsd:element name="CustNo"   type="xsd:string"/>
        <xsd:element name="AddrLine1" type="xsd:string"/>
        <xsd:element name="CityName" type="xsd:string"/>
        <xsd:element name="PostCd"   type="xsd:string"/>
        <xsd:element name="CntryCd"  type="xsd:string"/>
        <xsd:element name="EffDt"    type="xsd:string"/>   <!-- CCYYMMDD -->
      </xsd:sequence></xsd:complexType>
    </xsd:element>
    <xsd:element name="UpdateAddressResponse">
      <xsd:complexType><xsd:sequence>
        <xsd:element name="RespCd" type="xsd:string"/>     <!-- 00 = OK, otherwise CICS abend/condition code -->
      </xsd:sequence></xsd:complexType>
    </xsd:element>
  </wsdl:types>
  <wsdl:portType name="CustomerMaintenancePort">
    <wsdl:operation name="UpdateAddress"> ... </wsdl:operation>
  </wsdl:portType>
</wsdl:definitions>
`;

const COPYBOOK = `      * CUSTREC — customer master record (VSAM KSDS), used by CICS program CUSTUPD
       01  CUST-RECORD.
           05  CUST-NO            PIC X(8).
           05  CUST-ADDR-1        PIC X(30).
           05  CUST-CITY          PIC X(20).
           05  CUST-ZIP           PIC 9(5).
           05  CUST-CNTRY         PIC X(2).
           05  CUST-EFF-DT        PIC 9(8).
`;

const INTEGRATION = `# Integration notes (from the Profile API team)

- **Profile API** (REST, JSON) validates the request, then calls the **SOAP adapter**.
- The **SOAP adapter** calls **CICS transaction CUSTUPD** synchronously; CUSTUPD updates the VSAM customer master.
- The Profile API publishes **ProfileAddressChanged** to the Kafka topic \`customer.profile.v1\` (key: customerId).
  The **Notification service** consumes it and sends the confirmation e-mail.
- Current implementation publishes the event **as soon as the request passes validation**, "so the customer gets the
  e-mail quickly".
- The **API Gateway** validates the bearer token with the **Identity service** before routing.
`;

const sa: ActivityContent = {
  key: "s6-sa",
  stage: 6,
  part: "sa",
  track: "sa",
  title: "The Address That Never Arrived",
  role: "Systems Analyst, customer platforms",
  minutes: 20,
  contentVersion: 1,
  intro: {
    epigraph: { text: "A name on a page is only as good as whoever vouches for it.", source: "Restoration Desk working notes" },
    narrative: `The next box is a register of names and addresses — who was where, recorded by whom. The Restoration Desk will not open it on a platform that loses its own customers' addresses between one system and the next.

Customers are told their address was updated. The mainframe disagrees.`,
    briefing: "You have Customer Operations' examples, the Profile API's OpenAPI contract, the SOAP adapter's WSDL, the CICS program's COBOL copybook and the integration notes. Trace the data across the systems, model the interaction, decide the event requirements, review the contract and write the defect report.",
    objective: "Explain exactly where and why address changes are lost or misreported across the REST, SOAP, CICS and Kafka boundary, and document it so it can be fixed and tested.",
    deliverables: ["A field mapping across REST, SOAP and COBOL", "A sequence diagram of the intended flow", "Event requirements", "A contract review", "A defect report"],
  },
  tools: ["The diagram editor parses Mermaid sequenceDiagram syntax; the server checks the participants, messages and their order when you submit. No real mainframe, SOAP service or Kafka cluster is involved."],
  resources: [
    { id: "incident", title: "Customer Operations examples", kind: "doc", body: SA_INCIDENT },
    { id: "integration", title: "Integration notes", kind: "doc", body: INTEGRATION },
    { id: "contracts", title: "Contracts", kind: "files", files: [
      { path: "profile-api.openapi.yaml", language: "yaml", content: PROFILE_OPENAPI },
      { path: "CustomerMaintenance.wsdl", language: "xml", content: WSDL },
      { path: "CUSTREC.cpy", language: "cobol", content: COPYBOOK },
    ] },
  ],
  tasks: [
    {
      id: "mapping",
      kind: "grid",
      title: "Map the data across systems",
      points: 20,
      prompt: "For each field in the REST request, identify the **WSDL element** and **COBOL field** it becomes, and the **risk** at that boundary.",
      rows: [
        { id: "line1", label: "line1 (string ≤ 60)" },
        { id: "city", label: "city (string ≤ 40)" },
        { id: "postalCode", label: "postalCode (string ≤ 10)" },
        { id: "country", label: "country (2 letters)" },
        { id: "effectiveDate", label: "effectiveDate (string)" },
      ],
      columns: [
        { id: "wsdl", label: "WSDL element", type: "select", options: ["AddrLine1", "CityName", "PostCd", "CntryCd", "EffDt", "CustNo"] },
        { id: "cobol", label: "COBOL field", type: "select", options: ["CUST-ADDR-1 X(30)", "CUST-CITY X(20)", "CUST-ZIP 9(5)", "CUST-CNTRY X(2)", "CUST-EFF-DT 9(8)", "CUST-NO X(8)"] },
        { id: "risk", label: "Risk", type: "select", options: ["None", "Truncation", "Type mismatch — data lost", "Format conversion required"] },
      ],
      why: "Integration defects live in the gaps between contracts; a field-by-field mapping across every layer is how analysts find them before customers do.",
    },
    {
      id: "sequence",
      kind: "diagram",
      title: "Sequence diagram",
      points: 25,
      dialect: "sequence",
      palette: ["App", "Gateway", "Identity", "ProfileAPI", "SOAPAdapter", "CUSTUPD", "Kafka", "Notification"],
      starter: "sequenceDiagram\n  participant App\n  participant Gateway\n  App->>Gateway: PUT /customers/{id}/address\n",
      help: "`A->>B: message` for calls, `B-->>A: reply` for responses. You may use `alt` / `else` / `end` for the failure path.",
      prompt: "Model the **intended** address-change flow — the one that would make the confirmation e-mail trustworthy — from the app to the notification, including the token check and the replies.",
      why: "Ordering is a requirement: whether the event is published before or after the system of record commits decides whether the e-mail can lie.",
    },
    {
      id: "events",
      kind: "grid",
      title: "Event requirements",
      points: 10,
      prompt: "Decide which statements belong in the requirements for the **ProfileAddressChanged** event.",
      rows: [
        { id: "after-commit", label: "Publish only after CUSTUPD returns RespCd 00" },
        { id: "key", label: "Key events by customerId so one customer's changes are consumed in order" },
        { id: "duplicates", label: "Consumers must tolerate receiving the same event more than once" },
        { id: "full-record", label: "Include the full customer record, including date of birth and tax id" },
        { id: "global-order", label: "Kafka guarantees order across all customers, so no key is needed" },
        { id: "failure", label: "When CUSTUPD fails, the customer is told the change did not happen" },
      ],
      columns: [{ id: "decision", label: "Decision", type: "select", options: ["Include as a requirement", "Reject — incorrect or unsafe"] }],
      why: "Event-driven integration needs explicit rules on ordering, duplicates, timing and data minimisation; Kafka provides ordering only within a partition.",
    },
    {
      id: "contract",
      kind: "linereview",
      title: "Review the API contract",
      points: 15,
      maxFlags: 8,
      prompt: "Flag the lines of the Profile API contract that would let this defect — or a related one — happen, and classify each.",
      categories: ["Constraint does not match the system of record", "Missing format", "Missing error response", "Missing security requirement"],
      files: [{ path: "profile-api.openapi.yaml", language: "yaml", content: PROFILE_OPENAPI }],
      why: "A contract that promises more than the system of record can store is a defect waiting for a customer.",
    },
    {
      id: "defect",
      kind: "form",
      title: "Defect report",
      points: 10,
      prompt: "Write the defect report for the **postcode** problem (customer C-2231) in the team's JIRA format. Report what is observed and expected; keep the analysis of cause in its own field.",
      fields: [
        { id: "summary", label: "Summary", type: "text", placeholder: "One line: what is wrong, where" },
        { id: "type", label: "Defect type", type: "select", options: ["Data integrity", "Performance", "Usability", "Security", "Documentation"] },
        { id: "severity", label: "Severity", type: "select", options: ["S1 — Critical", "S2 — Major", "S3 — Minor", "S4 — Trivial"] },
        { id: "component", label: "Component where the data is lost", type: "select", options: ["Profile API", "SOAP adapter", "CUSTUPD / CUSTREC copybook", "Kafka", "Notification service"] },
        { id: "steps", label: "Steps to reproduce", type: "textarea" },
        { id: "expected", label: "Expected result", type: "textarea" },
        { id: "actual", label: "Actual result", type: "textarea" },
        { id: "analysis", label: "Analysis and related defects", type: "textarea" },
      ],
      review: { max: 20, criteria: [{ id: "repro", label: "Reproducible", description: "Precise steps with data (customer, Eircode, endpoint) that another tester could follow.", max: 7 }, { id: "expected", label: "Expected vs actual", description: "Observable, specific results; no speculation in these fields.", max: 6 }, { id: "analysis", label: "Analysis", description: "Traces PostCd → CUST-ZIP 9(5); notes related truncation and the premature event/e-mail as linked defects.", max: 7 }] },
      why: "A defect report is a reproducible observation first and an analysis second; mixing them slows the fix.",
    },
  ],
  outcome: "**The address trail is traced.** Every boundary where a customer's address is cut, zeroed or misreported is documented, the intended flow is modelled, and the defect is ready for engineering and test.",
};

export const STAGE_6: StageContent = {
  position: 6,
  numeral: "VI",
  title: "The Identity and Integration Investigation",
  description: "Someone read an account that was not theirs; customers are told changes happened that never reached the system of record. Investigate who the platform trusts — and what it tells the systems behind it.",
  config: "track_specific",
  internalLabel: "Program week 7 · tests Week 6: SWE NestJS/JWT/bcrypt/Jest/OpenAPI; SA OpenAPI, SOAP/WSDL, COBOL/CICS, Kafka awareness, sequence diagrams, defect reports",
  activities: [swe, sa],
};

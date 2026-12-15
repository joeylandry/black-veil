import type { ActivityContent, StageContent } from "../types";

/*
 * Restoration VII — The Pattern Behind the Records. Track-specific. Tests Week 7: SWE data analytics with Python
 * (pandas-style DataFrame work, data quality, interpretation); SA user research, personas, customer journeys,
 * MoSCoW and RICE prioritisation.
 */

const SWE_BRIEF = `# Request from Mobile Product — "orders disappearing"

Since **Nov 9**, the support desk has logged a rising number of calls from mobile customers saying their orders
"disappear" late in the day. Mobile app **4.12.0** was released on **Nov 9**. Product needs facts before deciding
between a hotfix and a rollback.

You have a sample of **600 order events** (Nov 2–20) exported from the warehouse table \`order_events\`.

**Data dictionary**

| Column | Meaning |
| --- | --- |
| order_id | Unique order identifier — one row per order is expected |
| submitted_at | Exchange local time the order was submitted (market closes 16:00) |
| customer_id | Customer |
| channel | web, mobile or phone (recorded by the gateway) |
| app_version | Mobile app version (only for mobile orders) |
| status | FILLED, CANCELLED or REJECTED |
| reject_reason | Why an order was rejected (only for REJECTED) |

*Note from the data team: the export job was re-run once after a timeout on Nov 18.*
`;

const swe: ActivityContent = {
  key: "s7-swe",
  stage: 7,
  part: "swe",
  track: "swe",
  title: "Orders That Disappear",
  role: "Software Engineer, data and analytics",
  minutes: 50,
  contentVersion: 1,
  intro: {
    epigraph: { text: "One record is an anecdote. A thousand are a pattern — once you trust them.", source: "Restoration Desk working notes" },
    narrative: `The next recovered box is not letters but ledgers: thousands of small entries, each meaningless alone. The Restoration Desk wants to know the ITP can find a true pattern in its own records before it trusts anyone to read those.

Mobile customers say their orders vanish late in the day. Support has anecdotes. You have the data.`,
    briefing: "You have Product's request, a data dictionary and a sample of 600 order events. Clean the data, build the analyses that locate the problem, decide which claims the data supports, and write the analytics note Product will act on.",
    objective: "Find and quantify the pattern behind the disappearing orders from trustworthy data, and state what the data does and does not show.",
    deliverables: ["A cleaned dataset", "Rejection rate by channel, app version and hour", "Data-quality findings", "Supported and unsupported claims", "An analytics note"],
  },
  tools: [
    "The analytics workbench is a pandas-style DataFrame pipeline that runs inside the Restoration Bench. It is not a Python kernel: you build the pipeline from operations (filter, derive, group, sort, deduplicate…) and it shows the equivalent pandas code. The server re-runs your pipelines on the same data when you submit.",
  ],
  resources: [
    { id: "brief", title: "Request from Mobile Product", kind: "doc", body: SWE_BRIEF },
    { id: "data", title: "order_events sample", kind: "dataset", dataset: "orders", note: "600 rows · the workbench's starting DataFrame is called `trades`." },
  ],
  tasks: [
    {
      id: "analyses",
      kind: "pipeline",
      title: "Build the analyses",
      points: 40,
      dataset: "orders",
      slots: [
        { id: "clean", label: "Clean data", detail: "One row per order, keeping only orders whose channel was recorded. Every other analysis should start from clean data." },
        { id: "by-channel", label: "Rejection rate by channel", detail: "For each channel, the share of orders that were REJECTED (0–1)." },
        { id: "by-version", label: "Mobile rejection rate by app version", detail: "For mobile orders only, the share REJECTED for each app_version." },
        { id: "by-hour", label: "App 4.12.0 rejection rate by hour", detail: "For app 4.12.0 orders, the share REJECTED for each hour of submission." },
      ],
      prompt: "Build one pipeline for each analysis. Tip: a derived **flag** column (1 when status is REJECTED) averaged per group gives a rate.",
      why: "Rates by segment, computed on deduplicated data, separate a real pattern from volume and from artefacts of how the data was collected.",
    },
    {
      id: "quality",
      kind: "multi",
      title: "Data-quality findings",
      points: 10,
      prompt: "Which **data-quality problems** does the export actually have? Select all that apply.",
      options: [
        { id: "dupes", label: "Some orders appear more than once" },
        { id: "null-channel", label: "Some orders have no channel recorded" },
        { id: "version-nonmobile", label: "app_version is empty for web and phone orders" },
        { id: "reason-filled", label: "reject_reason is empty for orders that were not rejected" },
        { id: "negative", label: "Some quantities are negative" },
        { id: "future", label: "Some orders are dated after the export" },
      ],
      why: "Telling real quality defects from values that are legitimately empty is the first step of any trustworthy analysis.",
    },
    {
      id: "claims",
      kind: "grid",
      title: "What does the data show?",
      points: 20,
      prompt: "Assess each claim from the support and product teams **against your cleaned analyses**.",
      rows: [
        { id: "mobile-more", label: "Mobile orders are rejected far more often than web or phone orders" },
        { id: "rate-19", label: "About 19% of mobile orders are rejected" },
        { id: "version", label: "The problem is specific to app 4.12.0" },
        { id: "hour", label: "For 4.12.0, rejections concentrate in the last hour before the close" },
        { id: "reason", label: "The excess rejections are SESSION_EXPIRED" },
        { id: "phone", label: "Phone orders are affected too" },
        { id: "churn", label: "Affected customers are leaving the platform" },
      ],
      columns: [{ id: "verdict", label: "Verdict", type: "select", options: ["Supported", "Not supported", "Cannot tell from this data"] }],
      why: "Analysts are trusted when they distinguish what the data shows, what it contradicts and what it cannot answer.",
    },
    {
      id: "note",
      kind: "text",
      title: "Analytics note",
      points: 0,
      minWords: 90,
      prompt: "Write the note to Mobile Product: **the pattern, the numbers (from clean data), the data-quality caveats and how you handled them, and what you would check next** before a hotfix-or-rollback decision.",
      review: { max: 30, criteria: [{ id: "finding", label: "Finding", description: "States the 4.12.0 / last-hour / SESSION_EXPIRED pattern with rates and a comparison baseline.", max: 10 }, { id: "quality", label: "Data quality", description: "Explains duplicates (export re-run) and missing channel, and how they would have inflated or distorted results.", max: 10 }, { id: "limits", label: "Limits and next steps", description: "Sample size, correlation not cause, what further data (session logs, full volume) would confirm it.", max: 10 }] },
      why: "An analysis is only as useful as the decision it informs — and the caveats that keep that decision honest.",
    },
  ],
  outcome: "**The pattern is real — and now it is measured.** Product has rates from clean data, the artefacts that would have exaggerated them, and the limits of what the sample can say.",
};

const RESEARCH = `# User research — mobile trading (6 interviews, Nov 16–18)

**P1** — "I trade on the train home, usually in the last half hour before the close. Twice this month my order just bounced and by the time I noticed the market had closed."

**P2** — "I log in on my laptop once a month to add to my funds. I read the statement and that's it."

**P3** — "My advisor calls me with ideas and places the trades. I don't use the app."

**P4** — "Since the update, when I open the app at ten to four it makes me sign in again — and when I do, the order I'd started is gone."

**P5** — "I rebalance every quarter on the website. I like the charts."

**P6** — "I ring the service line. My grandson installed the app for me but I find it confusing."
`;

const SUPPORT = `# Support summary — mobile, Nov 9–20

- 312 calls tagged *order missing / rejected*; median wait **25 minutes**; most arrive **after 16:00**.
- Customers say the rejection notice says only **"Error 4012"** and arrives after the market has closed.
- 41 calls mention having to **sign in again** "in the middle of placing an order".
`;

const ANALYTICS = `# Product analytics — monthly figures (Nov)

| Measure | Customers / month |
| --- | --- |
| Customers placing mobile orders on app 4.12.0 after 15:00 | 3,400 |
| Customers who receive any order rejection | 5,100 |
| Customers forced to sign in again while an order is in progress | 2,600 |
| Customers with push notifications enabled who place orders | 18,000 |

Measured in production: SESSION_EXPIRED rejections for app 4.12.0 after 15:00 run at **~65%** of those orders
(vs ~3% for app 4.11.2). The rejection message and re-sign-in findings come from support calls and interviews
only.
`;

const BACKLOG = `# Release 4.12.1 — candidate backlog and rules

4.12.1 is a **two-week hotfix**. The mobile team prioritises with these rules:

- **Must** — fixes a failure that loses customers' orders or money, or breaches an obligation.
- **Should** — removes significant pain where a workaround exists.
- **Could** — a desirable improvement with small impact.
- **Won't (this release)** — new features or redesigns; out of scope for a hotfix.

| Item | Notes |
| --- | --- |
| Refresh the session in the background so orders placed before the close are not rejected | Orders are lost; no workaround once the market closes |
| Show a plain-language message immediately when an order is rejected | Customers learn late; they can check the Orders tab |
| Keep the order the customer was entering when they must sign in again | They can re-enter it |
| Push notification when an order fills | Customers can check the Orders tab |
| Redesign the watchlist | New design |
| Dark mode | New feature |

**Engineering estimates (person-weeks):** session refresh 2 · rejection message 1 · keep entries 3 · push notification 4.

**RICE scales:** *Impact* — 3 prevents a failed order or financial loss · 2 removes a failure the customer must recover
from · 1 removes noticeable friction · 0.5 convenience · 0.25 minimal. *Confidence* — 100% measured in production
data · 80% supported by research but not measured · 50% assumption. *Reach* — customers per month.
`;

const sa: ActivityContent = {
  key: "s7-sa",
  stage: 7,
  part: "sa",
  track: "sa",
  title: "The People Behind the Pattern",
  role: "Systems Analyst, mobile product",
  minutes: 50,
  contentVersion: 1,
  intro: {
    epigraph: { text: "One record is an anecdote. A thousand are a pattern — once you trust them.", source: "Restoration Desk working notes" },
    narrative: `The next recovered box is not letters but ledgers: thousands of small entries, each meaningless alone, kept by people with reasons of their own. The Restoration Desk wants to know the ITP can see the people behind its own records before it trusts anyone to read those.

Mobile customers say their orders vanish late in the day. The data team has numbers; the mobile team needs to know whom to fix it for, and what first.`,
    briefing: "You have six interviews, the support summary, product analytics and the hotfix backlog with its prioritisation rules. Identify the personas, map the affected customer's journey, prioritise the backlog with MoSCoW and RICE, and recommend the hotfix scope.",
    objective: "Turn research and data into a prioritised, evidence-based scope for the 4.12.1 hotfix.",
    deliverables: ["Interviewees mapped to personas", "A journey map with pain points", "MoSCoW priorities", "RICE scores", "A scope recommendation"],
  },
  tools: ["Everything here is analysis work done in the Restoration Bench. The RICE table calculates scores from your inputs as you type; the server recalculates them on submission."],
  resources: [
    { id: "research", title: "Interview notes", kind: "doc", body: RESEARCH },
    { id: "support", title: "Support summary", kind: "doc", body: SUPPORT },
    { id: "analytics", title: "Product analytics", kind: "doc", body: ANALYTICS },
    { id: "backlog", title: "Hotfix backlog and rules", kind: "doc", body: BACKLOG },
  ],
  tasks: [
    {
      id: "personas",
      kind: "grid",
      title: "Personas",
      points: 12,
      prompt: "The mobile team uses three personas. Assign each interviewee to the persona their behaviour fits.",
      rows: ["P1", "P2", "P3", "P4", "P5", "P6"].map((p) => ({ id: p.toLowerCase(), label: p })),
      columns: [{ id: "persona", label: "Persona", type: "select", options: ["Ana — end-of-day mobile trader", "Ben — periodic web investor", "Carol — assisted, phone-first"] }],
      why: "Personas built from evidence keep a team designing for the people actually affected, not an average user.",
    },
    {
      id: "journey",
      kind: "grid",
      title: "Ana's journey",
      points: 18,
      prompt: "Map Ana's end-of-day order journey. For each step, record what the evidence shows. **Failure point** — she cannot complete the step; **Friction** — she completes it with extra effort, delay or confusion.",
      rows: [
        { id: "open", label: "Opens the app shortly before the close" },
        { id: "watchlist", label: "Checks her watchlist" },
        { id: "enter", label: "Enters the order (signing in again first, if asked)" },
        { id: "submit", label: "Submits the order before 16:00" },
        { id: "learn", label: "Finds out what happened to the order" },
        { id: "support", label: "Contacts support" },
      ],
      columns: [
        { id: "pain", label: "What the evidence shows", type: "select", options: ["No issue observed", "Friction", "Failure point"] },
        { id: "source", label: "Strongest evidence", type: "select", options: ["Production data", "Interviews", "Support summary", "None"] },
      ],
      why: "A journey map locates pain in the sequence of a real task, and grading each pain point by its evidence keeps the map honest.",
    },
    {
      id: "moscow",
      kind: "grid",
      title: "MoSCoW",
      points: 15,
      prompt: "Prioritise the hotfix backlog **using the team's MoSCoW rules**.",
      rows: [
        { id: "refresh", label: "Background session refresh" },
        { id: "message", label: "Plain-language rejection message" },
        { id: "keep", label: "Keep entries after sign-in" },
        { id: "push", label: "Push notification on fill" },
        { id: "watchlist", label: "Watchlist redesign" },
        { id: "dark", label: "Dark mode" },
      ],
      columns: [{ id: "priority", label: "Priority", type: "select", options: ["Must", "Should", "Could", "Won't (this release)"] }],
      why: "MoSCoW works only when the categories have agreed rules; applied consistently, they turn opinion into a defensible scope.",
    },
    {
      id: "rice",
      kind: "grid",
      title: "RICE",
      points: 25,
      prompt: "Score the four candidate items with **RICE = Reach × Impact × Confidence ÷ Effort**, taking each input from the evidence and the team's scales.",
      rows: [
        { id: "refresh", label: "Background session refresh" },
        { id: "message", label: "Plain-language rejection message" },
        { id: "keep", label: "Keep entries after sign-in" },
        { id: "push", label: "Push notification on fill" },
      ],
      columns: [
        { id: "reach", label: "Reach (customers/month)", type: "number", min: 0, step: 100 },
        { id: "impact", label: "Impact", type: "select", options: ["3", "2", "1", "0.5", "0.25"] },
        { id: "confidence", label: "Confidence", type: "select", options: ["100%", "80%", "50%"] },
        { id: "effort", label: "Effort (person-weeks)", type: "number", min: 0.5, step: 0.5 },
      ],
      why: "RICE makes the trade-off between how many people benefit, how much, how sure we are and what it costs explicit — and open to challenge.",
    },
    {
      id: "recommend",
      kind: "text",
      title: "Scope recommendation",
      points: 0,
      minWords: 80,
      prompt: "Recommend the **4.12.1 scope** to the mobile team. Explain how the personas, the journey and the two prioritisation methods support it — and where MoSCoW and RICE disagree, which you follow and why.",
      review: { max: 30, criteria: [{ id: "evidence", label: "Evidence-based", description: "Grounds the scope in the persona and journey failure points, citing data vs. research evidence.", max: 10 }, { id: "methods", label: "Use of methods", description: "Reconciles MoSCoW and RICE (e.g. high-reach message vs. must-fix refresh; push's reach vs. confidence).", max: 10 }, { id: "scope", label: "Scope judgement", description: "A realistic two-week scope with what is deferred and why.", max: 10 }] },
      why: "Prioritisation frameworks inform a decision; the analyst's job is to make the decision and its trade-offs explicit.",
    },
  ],
  outcome: "**The pattern has faces.** The hotfix is scoped around the people it fails, in an order the team can defend from evidence.",
};

export const STAGE_7: StageContent = {
  position: 7,
  numeral: "VII",
  title: "The Pattern Behind the Records",
  description: "Orders are disappearing late in the day, and only for some customers. Investigate what the records reveal when they are read together — and who they are about.",
  config: "track_specific",
  internalLabel: "Program week 8 · tests Week 7: SWE data analytics with Python/pandas (simulated DataFrame pipeline); SA user research, personas, journeys, MoSCoW, RICE",
  activities: [swe, sa],
};

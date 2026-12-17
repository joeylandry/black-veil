/**
 * Period document renderers. Server components: the document text is rendered on the server after the
 * release check and arrives as HTML, never as data in a client bundle. Period typography lives inside the
 * paper only; application chrome stays modern.
 */
import type { FloorPlanContent } from "@/content/batch-01/floor-plan";
import { FloorSvg, ScaleBar } from "./floor-plan-svg";
import { PhotoPrint } from "./photo-print";
import { Papers, PoliceLetter, PropertyRegister, Statement } from "./batch-02";
import { Dossier, HotelExtract, Letter, PrivateRooms } from "./batch-03";

type Content = Record<string, unknown>;
export type RenderMode = "full" | "thumb";

function Classification({ value }: { value: string | null }) {
  if (!value) return null;
  return <p className="doc-classification">{value}</p>;
}

/* ───────────────────────────── BV-001 Police report ───────────────────────────── */
type ReportSection = { heading: string; paragraphs?: string[]; items?: string[]; text?: string };

function PoliceReport({ c }: { c: Content }) {
  const fields = c.fields as [string, string][];
  const sections = c.sections as ReportSection[];
  return (
    <div className="paper paper-form police">
      <header className="police-head">
        <p className="police-dept">{String(c.department)}</p>
        <div className="police-title-row">
          <h2 className="police-title">{String(c.heading)}</h2>
          <p className="police-no">
            No. <span className="tw">{String(c.reportNumber)}</span>
          </p>
        </div>
      </header>
      <dl className="form-fields">
        {fields.map(([label, value]) => (
          <div key={label} className="form-field">
            <dt>{label}</dt>
            <dd className="tw">{value}</dd>
          </div>
        ))}
      </dl>
      {sections.map((s) => (
        <section key={s.heading} className="form-section">
          <h3>{s.heading}</h3>
          {s.paragraphs?.map((p, i) => (
            <p key={i} className="tw">{p}</p>
          ))}
          {s.items && (
            <ol className="tw">
              {s.items.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ol>
          )}
        </section>
      ))}
      <footer className="signature-block">
        <span className="sig-line tw">{String(c.signature)}</span>
        <span className="sig-label">{String(c.signatureTitle)}</span>
      </footer>
    </div>
  );
}

/* ───────────────────────────── BV-002 Medical examiner ───────────────────────────── */
function MedicalReport({ c }: { c: Content }) {
  const letterhead = c.letterhead as string[];
  const fields = c.fields as [string, string][];
  const sections = c.sections as ReportSection[];
  return (
    <div className="paper medical">
      <header className="medical-letterhead">
        <p className="lh-1">{letterhead[0]}</p>
        <p className="lh-2">{letterhead[1]}</p>
        <p className="lh-3">{letterhead[2]}</p>
      </header>
      <h2 className="medical-title">{String(c.heading)}</h2>
      <table className="medical-fields">
        <tbody>
          {fields.map(([label, value]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td className="tw">{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {sections.map((s) => (
        <section key={s.heading} className="medical-section">
          <h3>{s.heading}</h3>
          <p className="tw">{s.text}</p>
        </section>
      ))}
      <p className="medical-foot">{String(c.footnote)}</p>
      <footer className="signature-block">
        <span className="sig-line sig-hand">{String(c.signature)}</span>
        <span className="sig-label">{String(c.signatureTitle)}, Suffolk County</span>
      </footer>
    </div>
  );
}

/* ───────────────────────────── BV-003 Programme ───────────────────────────── */
function Programme({ c, classification }: { c: Content; classification: string | null }) {
  const schedule = c.schedule as { time: string; item: string }[];
  return (
    <div className="programme">
      <div className="programme-frame">
        <div className="deco-fan" aria-hidden />
        <p className="programme-the">The</p>
        <h2 className="programme-venue">{String(c.venue).replace(/^The\s+/i, "")}</h2>
        <p className="programme-title">{String(c.title)}</p>
        <div className="deco-rule" aria-hidden />
        <p className="programme-date">{String(c.date)}</p>
        <p className="programme-addr">{String(c.address)}</p>
        <div className="deco-rule" aria-hidden />
        <p className="programme-order">Order of the Evening</p>
        <ul className="programme-schedule">
          {schedule.map((row) => (
            <li key={row.time}>
              <span className="t">{row.time}</span>
              <span className="lead" aria-hidden />
              <span className="i">{row.item}</span>
            </li>
          ))}
        </ul>
        <div className="deco-rule" aria-hidden />
        <p className="programme-note">{String(c.note)}</p>
        <p className="programme-class">{classification}</p>
        <div className="deco-fan deco-fan-bottom" aria-hidden />
      </div>
    </div>
  );
}

/* ───────────────────────────── BV-004 Registry ledger ───────────────────────────── */
type Entry = { name: string; business: string; attendance: string };
function Registry({ c, classification, mode }: { c: Content; classification: string | null; mode: RenderMode }) {
  const sections = c.sections as { heading: string; entries: Entry[] }[];
  const per = Number(c.entriesPerPage ?? 20);
  const columns = c.columns as string[];
  const pages: { heading: string; entries: Entry[]; start: number; cont: boolean }[] = [];
  for (const s of sections) {
    for (let i = 0; i < s.entries.length; i += per) {
      pages.push({ heading: s.heading, entries: s.entries.slice(i, i + per), start: i, cont: i > 0 });
    }
  }
  const shown = mode === "thumb" ? pages.slice(0, 1) : pages;
  return (
    <div className="ledger-book">
      {shown.map((page, pi) => (
        <div key={pi} className="paper ledger">
          <header className="ledger-head">
            <p className="ledger-house">{String(c.title)}</p>
            <h2>
              {page.heading}
              {page.cont ? " (continued)" : ""}
            </h2>
            <p className="ledger-sub">{String(c.subtitle)}</p>
          </header>
          <table className="ledger-table">
            <thead>
              <tr>
                <th className="n">No.</th>
                {columns.map((col) => (
                  <th key={col}>{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {page.entries.map((e, i) => (
                <tr key={i}>
                  <td className="n">{page.start + i + 1}</td>
                  <td className="hand">{e.name}</td>
                  <td className="hand">{e.business}</td>
                  <td className="hand att">{e.attendance}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <footer className="ledger-foot">
            <Classification value={classification} />
            <span className="folio">Folio {pi + 1}</span>
          </footer>
        </div>
      ))}
    </div>
  );
}

/* ───────────────────────────── BV-005 Floor plan ───────────────────────────── */
function FloorPlan({ c, mode }: { c: Content; mode: RenderMode }) {
  const plan = c as unknown as FloorPlanContent;
  const floors = mode === "thumb" ? plan.floors.slice(0, 1) : plan.floors;
  return (
    <div className="paper plan-sheet">
      <header className="plan-title">
        <h2>{plan.title}</h2>
        <p>{plan.address}</p>
      </header>
      {floors.map((floor) => (
        <section key={floor.id} className="plan-floor">
          <h3>{floor.name}</h3>
          <FloorSvg plan={plan} floor={floor} title={`${plan.title} — ${floor.name}`} />
        </section>
      ))}
      {mode === "full" && (
        <footer className="plan-foot">
          <ScaleBar />
        </footer>
      )}
    </div>
  );
}

/* ───────────────────────────── BV-006 / BV-007 Registers ───────────────────────────── */
const money = (n: number) => `$${n.toLocaleString("en-US")}`;

function EmployeeRegister({ c, classification }: { c: Content; classification: string | null }) {
  const rows = c.employees as { name: string; appointment: string; salary: number; duties: string }[];
  const columns = c.columns as string[];
  return (
    <div className="paper register">
      <header className="register-head">
        <p className="register-house">The Black Veil</p>
        <h2>{String(c.title)}</h2>
        <p className="register-sub">{String(c.subtitle)}</p>
      </header>
      <table className="register-table">
        <thead>
          <tr>{columns.map((col) => <th key={col}>{col}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name}>
              <td className="name">{r.name}</td>
              <td>{r.appointment}</td>
              <td className="num">{money(r.salary)}</td>
              <td className="duties">{r.duties}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Classification value={classification} />
    </div>
  );
}

function EngagementsRegister({ c, classification }: { c: Content; classification: string | null }) {
  const rows = c.engagements as { contractor: string; engagement: string; occupation: string; fee: number }[];
  const columns = c.columns as string[];
  return (
    <div className="paper register">
      <header className="register-head">
        <p className="register-house">The Black Veil</p>
        <h2>{String(c.title)}</h2>
        <p className="register-sub">{String(c.subtitle)}</p>
      </header>
      <table className="register-table">
        <thead>
          <tr>{columns.map((col) => <th key={col}>{col}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.contractor}>
              <td className="name">{r.contractor}</td>
              <td>{r.engagement}</td>
              <td>{r.occupation}</td>
              <td className="num">{money(r.fee)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Classification value={classification} />
    </div>
  );
}

/* ───────────────────────────── BV-008 Butler's service orders ───────────────────────────── */
function ServiceOrders({ c }: { c: Content }) {
  const staff = c.staff as { name: string; role: string; station: string }[];
  const duties = c.responsibilities as { name: string; duty: string }[];
  return (
    <div className="paper orders">
      <header className="orders-head">
        <p className="orders-office">{String(c.office)}</p>
        <h2>{String(c.title)}</h2>
        <p className="orders-date tw">{String(c.date)}</p>
      </header>
      <h3>{String(c.staffHeading)}</h3>
      <table className="orders-table tw">
        <thead>
          <tr>
            <th className="n">No.</th>
            <th>Name</th>
            <th>Appointment</th>
            <th>Station</th>
          </tr>
        </thead>
        <tbody>
          {staff.map((s, i) => (
            <tr key={s.name}>
              <td className="n">{i + 1}.</td>
              <td>{s.name}</td>
              <td>{s.role}</td>
              <td>{s.station}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3>{String(c.responsibilitiesHeading)}</h3>
      <ul className="orders-duties tw">
        {duties.map((d) => (
          <li key={d.name}>
            <span className="who">{d.name}</span> — {d.duty}
          </li>
        ))}
      </ul>
      {Array.isArray(c.particularOrders) && (
        <>
          <h3>{String(c.particularHeading)}</h3>
          <ol className="orders-particular tw">
            {(c.particularOrders as string[]).map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ol>
        </>
      )}
      <footer className="signature-block">
        <span className="sig-line sig-hand">{String(c.signature)}</span>
        <span className="sig-label">{String(c.signatureTitle)}</span>
      </footer>
    </div>
  );
}

/* ───────────────────────────── Uploaded assets ───────────────────────────── */
function Asset({ code, title, mode, src = `/api/evidence/${code}/asset` }: { code: string; title: string; mode: RenderMode; src?: string }) {
  return (
    <div className="asset-frame">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={title} loading={mode === "thumb" ? "lazy" : "eager"} />
    </div>
  );
}

export type RenderableDoc = {
  code: string;
  title: string;
  renderer: string;
  content: Content;
  classification: string | null;
  hasAsset: boolean;
  assetSrc?: string;
};

/** Renders a document. Content must already have canon tokens applied. */
export function DocumentRenderer({ doc, mode = "full" }: { doc: RenderableDoc; mode?: RenderMode }) {
  const c = doc.content;
  switch (doc.renderer) {
    case "police-report":
      return <PoliceReport c={c} />;
    case "medical-report":
      return <MedicalReport c={c} />;
    case "programme":
      return <Programme c={c} classification={doc.classification} />;
    case "registry":
      return <Registry c={c} classification={doc.classification} mode={mode} />;
    case "floor-plan":
      return <FloorPlan c={c} mode={mode} />;
    case "employee-register":
      return <EmployeeRegister c={c} classification={doc.classification} />;
    case "engagements-register":
      return <EngagementsRegister c={c} classification={doc.classification} />;
    case "service-orders":
      return <ServiceOrders c={c} />;
    case "police-letter":
      return <PoliceLetter c={c} />;
    case "statement":
      return <Statement c={c} />;
    case "papers":
      return <Papers c={c} mode={mode} />;
    case "property-register":
      return <PropertyRegister c={c} />;
    case "hotel-extract":
      return <HotelExtract c={c} mode={mode} />;
    case "letter":
      return <Letter c={c} mode={mode} />;
    case "private-rooms":
      return <PrivateRooms c={c} classification={doc.classification} />;
    case "dossier":
      return <Dossier c={c} classification={doc.classification} />;
    case "photograph":
      return (
        <PhotoPrint
          mode={mode}
          imageSrc={doc.hasAsset ? (doc.assetSrc ?? `/api/evidence/${doc.code}/asset`) : undefined}
          alt={String(c.description ?? doc.title)}
          inscription={String(c.reverseInscription ?? "")}
        />
      );
    default:
      return doc.hasAsset ? <Asset code={doc.code} title={doc.title} mode={mode} src={doc.assetSrc} /> : <div className="paper"><p>Document file pending upload.</p></div>;
  }
}

/** Natural width of each document type, used to scale thumbnails and fit-to-screen. */
export function documentWidth(renderer: string) {
  switch (renderer) {
    case "programme":
      return 560;
    case "photograph":
      return 720;
    case "floor-plan":
      return 900;
    case "letter":
      return 700;
    case "private-rooms":
      return 640;
    default:
      return 816;
  }
}

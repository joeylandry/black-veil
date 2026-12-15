/**
 * Renderers for the Batch 03 supplemental investigation (BV-014 … BV-020). Each issuing body has its own
 * paper: a typed police letter, typed witness statements, a jeweler's and a mask maker's billheads, the house
 * cash book, the kitchen book in ink, and a police property register. Server components; text stays text.
 */
import type { ReactNode } from "react";

type Content = Record<string, unknown>;
type Mode = "full" | "thumb";

/** Dollars and cents in separate ruled columns, as in a ledger or on a billhead. */
function Money({ value }: { value: number }) {
  const [d, c] = value.toFixed(2).split(".");
  return (
    <>
      <td className="amt-d">{Number(d).toLocaleString("en-US")}</td>
      <td className="amt-c">{c}</td>
    </>
  );
}

/**
 * The Proprietor's device as engraved on Johnson's glass and sketched in the property register: the house
 * monogram, B over V, above a fan, inside an oval. Drawn as a pen sketch.
 */
export function ProprietorDevice({ size = 64, title = "Sketch of the device engraved on the glass" }: { size?: number; title?: string }) {
  const rays = Array.from({ length: 7 }, (_, i) => {
    const a = Math.PI * (0.15 + (0.7 * i) / 6);
    return [32 - 13 * Math.cos(a), 49 - 13 * Math.sin(a) * 0.62] as const;
  });
  return (
    <svg className="device-sketch" viewBox="0 0 64 64" width={size} height={size} role="img" aria-label={title}>
      <ellipse cx="32" cy="32" rx="22" ry="27" fill="none" stroke="currentColor" strokeWidth="1.1" />
      <ellipse cx="32" cy="32" rx="19.5" ry="24.5" fill="none" stroke="currentColor" strokeWidth=".5" />
      <text x="27.5" y="31" fontFamily="Georgia, serif" fontSize="15" fill="currentColor" textAnchor="middle">B</text>
      <text x="36" y="39" fontFamily="Georgia, serif" fontSize="15" fill="currentColor" textAnchor="middle">V</text>
      {rays.map(([x, y], i) => (
        <line key={i} x1="32" y1="50.5" x2={x} y2={y} stroke="currentColor" strokeWidth=".7" />
      ))}
      <path d="M19.5 46 Q32 37.5 44.5 46" fill="none" stroke="currentColor" strokeWidth=".7" />
    </svg>
  );
}

/* ───────────────────────────── BV-014 Supplementary police report ───────────────────────────── */
export function PoliceLetter({ c }: { c: Content }) {
  const paragraphs = c.paragraphs as string[];
  const stamp = c.stamp as string[] | undefined;
  return (
    <div className="paper letter-police">
      <header className="lp-head">
        <p className="lp-dept">{String(c.department)}</p>
        <p className="lp-office">{String(c.office)}</p>
      </header>
      {stamp && (
        <div className="rubber-stamp lp-stamp" aria-label={stamp.join(" ")}>
          {stamp.map((line, i) => (
            <span key={i}>{line}</span>
          ))}
        </div>
      )}
      <div className="tw lp-typed">
        <p className="lp-ref">
          {String(c.caseNo)}
          <br />
          {String(c.date)}
        </p>
        <p className="lp-to">{String(c.to)}</p>
        <p className="lp-subject">{String(c.subject)}</p>
        <p className="lp-salutation">{String(c.salutation)}</p>
        {paragraphs.map((p, i) => (
          <p key={i} className="lp-para">
            {p}
          </p>
        ))}
        <div className="lp-close">
          <p>{String(c.closing)}</p>
          <p className="sig-signed">{String(c.signature)}</p>
          <p>
            {String(c.signature)}
            <br />
            {String(c.signatureTitle)}
          </p>
        </div>
      </div>
      {typeof c.annotation === "string" && <p className="pencil lp-annotation">{c.annotation}</p>}
    </div>
  );
}

/* ───────────────────────────── BV-015, BV-017A, BV-018 Statements ───────────────────────────── */
export function Statement({ c }: { c: Content }) {
  const particulars = c.particulars as [string, string][];
  const paragraphs = c.paragraphs as string[];
  return (
    <div className="paper statement tw">
      <p className="st-case">{String(c.caseNo)}</p>
      <h2 className="st-title">{String(c.heading)}</h2>
      <dl className="st-particulars">
        {particulars.map(([k, v]) => (
          <div key={k}>
            <dt>{k}:</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <hr className="st-rule" />
      {paragraphs.map((p, i) => (
        <p key={i} className="st-para">
          {p}
        </p>
      ))}
      <p className="st-attest">{String(c.attestation)}</p>
      <div className="st-sigs">
        <div className="st-sig">
          <span className="sig-signed">{String(c.witness)}</span>
          <span className="st-sig-label">
            Witness: {String(c.witness)}, {String(c.witnessTitle)}
          </span>
        </div>
        <div className="st-sig">
          <span className="sig-signed">{String(c.signature)}</span>
          <span className="st-sig-label">(Signed) {String(c.signature)}</span>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────────── BV-016 Billheads ───────────────────────────── */
type BillLine = { date: string; text: string; amount?: number };
type Receipt = { stamp?: string; date?: string; firm?: string; initials?: string; written?: string; signature?: string };

function Bill({ p }: { p: Content }) {
  const lines = p.lines as BillLine[];
  const to = p.to as string[];
  const trade = p.trade as string[];
  const receipt = p.receipt as Receipt;
  return (
    <div className={`paper bill bill-${String(p.style)}`}>
      <header className="bill-head">
        <p className="bill-no">{String(p.billNo)}</p>
        <h2 className="bill-firm">{String(p.firm)}</h2>
        {trade.map((t) => (
          <p key={t} className="bill-trade">
            {t}
          </p>
        ))}
        <p className="bill-addr">{String(p.address)}</p>
      </header>
      <p className="bill-date">
        Boston, <span className="ink">{String(p.date)}</span>
      </p>
      <div className="bill-to">
        {to.map((line, i) => (
          <p key={i} className="ink">
            {line}
          </p>
        ))}
      </div>
      <p className="bill-bought">
        <span>Bought of</span> {String(p.firm).toUpperCase()}
      </p>
      <p className="bill-terms">{String(p.terms)}</p>
      <table className="bill-table">
        <tbody>
          {lines.map((l, i) => (
            <tr key={i} className="ink">
              <td className="bill-d">{l.date}</td>
              <td className="bill-t">{l.text}</td>
              {l.amount != null ? <Money value={l.amount} /> : (<><td className="amt-d" /><td className="amt-c" /></>)}
            </tr>
          ))}
          <tr className="bill-total ink">
            <td />
            <td className="bill-t">Total</td>
            <Money value={Number(p.total)} />
          </tr>
        </tbody>
      </table>
      <div className="bill-receipt">
        {receipt.stamp ? (
          <div className="rubber-stamp paid-stamp" aria-label={`${receipt.stamp} ${receipt.date} ${receipt.firm}`}>
            <span className="paid-word">{receipt.stamp}</span>
            <span>{receipt.date}</span>
            <span>{receipt.firm}</span>
            <span className="ink paid-initials">per {receipt.initials}</span>
          </div>
        ) : (
          <p className="ink bill-received">
            {receipt.written}
            <span className="sig-signed">{receipt.signature}</span>
          </p>
        )}
      </div>
    </div>
  );
}

/* ───────────────────────────── BV-016 House cash book ───────────────────────────── */
type CashLine = { date: string; particulars: string; account: string; amount: number };

function CashBook({ p }: { p: Content }) {
  const lines = p.lines as CashLine[];
  const columns = p.columns as string[];
  const blank = Math.max(0, 14 - lines.length);
  return (
    <div className="paper cashbook">
      <header className="cb-head">
        <span className="cb-house">{String(p.house)} — Cash Paid</span>
        <span className="cb-folio">{String(p.folio)}</span>
      </header>
      <p className="ink cb-title">{String(p.title)}</p>
      <table className="cb-table">
        <thead>
          <tr>
            <th className="cb-date">{columns[0]}</th>
            <th>{columns[1]}</th>
            <th className="cb-acct">{columns[2]}</th>
            <th className="amt-d">$</th>
            <th className="amt-c">cts.</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={i} className="ink">
              <td className="cb-date">{l.date}</td>
              <td>{l.particulars}</td>
              <td className="cb-acct">{l.account}</td>
              <Money value={l.amount} />
            </tr>
          ))}
          {Array.from({ length: blank }, (_, i) => (
            <tr key={`b${i}`} aria-hidden>
              <td className="cb-date" />
              <td />
              <td className="cb-acct" />
              <td className="amt-d" />
              <td className="amt-c" />
            </tr>
          ))}
          <tr className="ink cb-forward">
            <td className="cb-date" />
            <td>Carried forward</td>
            <td className="cb-acct" />
            <Money value={Number(p.carriedForward)} />
          </tr>
        </tbody>
      </table>
    </div>
  );
}

/* ───────────────────────────── BV-017B Kitchen book ───────────────────────────── */
type KitchenEntry = { time: string; entry: string; initials: string };

function KitchenBook({ p }: { p: Content }) {
  const entries = p.entries as KitchenEntry[];
  return (
    <div className="paper kitchen-book">
      <header className="kb-head">
        <span className="kb-title">{String(p.title)}</span>
        <span className="kb-folio">{String(p.folio)}</span>
      </header>
      <p className="ink kb-date">{String(p.date)}</p>
      <table className="kb-table ink">
        <tbody>
          {entries.map((e, i) => (
            <tr key={i}>
              <td className="kb-time">{e.time}</td>
              <td className="kb-entry">{e.entry}</td>
              <td className="kb-init">{e.initials}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ───────────────────────────── Multi-sheet artifacts (BV-016, BV-017) ───────────────────────────── */
export function Papers({ c, mode }: { c: Content; mode: Mode }) {
  const parts = c.parts as Content[];
  const shown = mode === "thumb" ? parts.slice(0, 1) : parts;
  const render = (p: Content): ReactNode => {
    switch (p.kind) {
      case "statement":
        return <Statement c={p} />;
      case "bill":
        return <Bill p={p} />;
      case "cash-book":
        return <CashBook p={p} />;
      case "kitchen-book":
        return <KitchenBook p={p} />;
      default:
        return null;
    }
  };
  return (
    <div className="papers">
      {shown.map((p, i) => (
        <section key={i} className="papers-sheet" aria-label={String(p.label)}>
          {render(p)}
        </section>
      ))}
    </div>
  );
}

/* ───────────────────────────── BV-020 Property register ───────────────────────────── */
type PropertyEntry = { no: number; date: string; article: string; from: string; disposition: string; sketch?: boolean };

export function PropertyRegister({ c }: { c: Content }) {
  const entries = c.entries as PropertyEntry[];
  const columns = c.columns as string[];
  return (
    <div className="paper property">
      <header className="pr-head">
        <p className="pr-dept">{String(c.department)}</p>
        <h2 className="pr-title">{String(c.title)}</h2>
      </header>
      <div className="pr-fields">
        <p>
          <span className="pr-label">Case No.</span> <span className="tw">{String(c.caseNo)}</span>
        </p>
        <p>
          <span className="pr-label">Matter</span> <span className="tw">{String(c.matter)}</span>
        </p>
      </div>
      <table className="pr-table">
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col}>{col}</th>
            ))}
          </tr>
        </thead>
        <tbody className="ink">
          {entries.map((e) => (
            <tr key={e.no}>
              <td className="pr-no">{e.no}</td>
              <td className="pr-date">{e.date}</td>
              <td className="pr-article">
                {e.sketch && (
                  <figure className="pr-sketch">
                    <ProprietorDevice size={84} />
                    <figcaption>{String(c.sketchCaption)}</figcaption>
                  </figure>
                )}
                {e.article}
              </td>
              <td className="pr-from">{e.from}</td>
              <td className="pr-disp">{e.disposition}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <footer className="pr-foot">
        <p className="ink">
          {String(c.certification)} {String(c.date)}
        </p>
        <p className="pr-sign">
          <span className="sig-signed">{String(c.signature)}</span>
          <span className="pr-label">{String(c.signatureTitle)}</span>
        </p>
      </footer>
    </div>
  );
}

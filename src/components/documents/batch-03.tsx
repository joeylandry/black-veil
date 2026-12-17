/**
 * Renderers for Batch 03 (BV-021 … BV-028). Each issuer keeps its own paper:
 *   - the Hotel Vendome: one engraved letterhead and one certifying office for both of its extracts — a long
 *     typed transcript of the register (BV-021) and a page of the parlour register filled in by hand (BV-026);
 *   - three private letters, each in its writer's own hand and on his or her own paper (BV-022, 027, 028);
 *   - a typed dossier from the Proprietor's private files, under the house's own marks (BV-024).
 * The police statements (BV-023, BV-025) use the Batch 02 statement form, as the same detective took them.
 * Server components; text stays text.
 */
import { Fragment, type ReactNode } from "react";
import { ProprietorDevice } from "./batch-02";

type Content = Record<string, unknown>;
type Mode = "full" | "thumb";

/* ───────────────────────────── Hotel Vendome ───────────────────────────── */
type Hotel = { name: string; address: string; city: string; office: string };
type Notation = { heading: string; text: string; initials: string };
type Visit = { year: string; date: string; name: string; room: string; arrived: string; left: string; clerk: string; remarks: string };

function HotelHead({ hotel, title, subtitle }: { hotel: Hotel; title: string; subtitle: string }) {
  return (
    <header className="hv-head">
      <div className="hv-crest" aria-hidden>
        <span>H</span>
        <span>V</span>
      </div>
      <p className="hv-name">{hotel.name}</p>
      <p className="hv-addr">
        {hotel.address} <span className="hv-dot">·</span> {hotel.city}
      </p>
      <p className="hv-office">{hotel.office}</p>
      <div className="hv-rule" aria-hidden />
      <h2 className="hv-title">{title}</h2>
      <p className="hv-sub">{subtitle}</p>
    </header>
  );
}

function HotelCertificate({ c }: { c: Content }) {
  const stamp = c.stamp as string[];
  const notation = c.notation as Notation | undefined;
  return (
    <>
      {notation && (
        <div className="hv-note">
          <span className="hv-note-head">{notation.heading}.</span>
          <span className="ink"> {notation.text} </span>
          <span className="ink hv-note-init">{notation.initials}</span>
        </div>
      )}
      <footer className="hv-cert">
        <div className="rubber-stamp hv-stamp" aria-label={stamp.join(" ")}>
          {stamp.map((line, i) => (
            <span key={i}>{line}</span>
          ))}
        </div>
        <div className="hv-cert-text tw">
          <p>{String(c.certification)}</p>
          <p>{String(c.certifiedAt)}</p>
          <p className="hv-sign">
            <span className="sig-signed">{String(c.signature)}</span>
            <span>
              {String(c.signature)}, {String(c.signatureTitle)}
            </span>
          </p>
        </div>
      </footer>
    </>
  );
}

/** BV-021: the typed transcript of the register, year by year, on as many sheets as it needs. */
function HotelRegisterExtract({ c, mode }: { c: Content; mode: Mode }) {
  const hotel = c.hotel as Hotel;
  const entries = c.entries as Visit[];
  const columns = c.columns as string[];
  const per = Number(c.entriesPerPage ?? 21);
  const pages: Visit[][] = [];
  for (let i = 0; i < entries.length; i += per) pages.push(entries.slice(i, i + per));
  const shown = mode === "thumb" ? pages.slice(0, 1) : pages;
  return (
    <div className="papers">
      {shown.map((rows, pi) => {
        const last = pi === pages.length - 1;
        return (
          <section key={pi} className="papers-sheet" aria-label={`Sheet ${pi + 1}`}>
            <div className="paper hotel">
              {pi === 0 ? (
                <>
                  <HotelHead hotel={hotel} title={String(c.title)} subtitle={String(c.subtitle)} />
                  <p className="tw hv-preface">{String(c.preface)}</p>
                </>
              ) : (
                <p className="hv-cont">
                  {hotel.name} <span className="hv-dot">·</span> Extract, continued
                </p>
              )}
              <table className="hv-table tw">
                <thead>
                  <tr>
                    {columns.map((col) => (
                      <th key={col}>{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => {
                    const prev = i > 0 ? rows[i - 1] : pi > 0 ? pages[pi - 1].at(-1) : undefined;
                    return (
                      <Fragment key={`${r.year}-${r.date}`}>
                        {prev?.year !== r.year && (
                          <tr className="hv-year">
                            <td colSpan={columns.length}>{r.year}</td>
                          </tr>
                        )}
                        <tr>
                          <td className="hv-date">{r.date}</td>
                          <td>{r.name}</td>
                          <td className="hv-c">{r.room}</td>
                          <td className="hv-c">{r.arrived}</td>
                          <td className="hv-c">{r.left}</td>
                          <td className="hv-c">{r.clerk}</td>
                          <td className="hv-rem">{r.remarks}</td>
                        </tr>
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
              {last ? <HotelCertificate c={c} /> : <p className="tw hv-over">(Over.)</p>}
              <p className="hv-sheet">Sheet {pi + 1} of {pages.length}</p>
            </div>
          </section>
        );
      })}
    </div>
  );
}

/** BV-026: one entry from the parlour register, the printed ruling filled in by the desk clerk. */
function ParlourExtract({ c }: { c: Content }) {
  const hotel = c.hotel as Hotel;
  const particulars = c.particulars as [string, string][];
  const columns = c.columns as string[];
  return (
    <div className="paper hotel hotel-parlour">
      <HotelHead hotel={hotel} title={String(c.title)} subtitle={String(c.subtitle)} />
      <table className="hv-form">
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col}>{col}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {particulars.map(([k, v]) => (
            <tr key={k}>
              <th scope="row">{k}</th>
              <td className="ink">{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <HotelCertificate c={c} />
    </div>
  );
}

export function HotelExtract({ c, mode }: { c: Content; mode: Mode }) {
  return c.layout === "parlour" ? <ParlourExtract c={c} /> : <HotelRegisterExtract c={c} mode={mode} />;
}

/* ───────────────────────────── Private letters ───────────────────────────── */

/** A writer's second thoughts: ~~word~~ is struck through, as on the page. */
function Hand({ text }: { text: string }) {
  const parts = text.split(/~~(.+?)~~/);
  return <>{parts.map((p, i) => (i % 2 ? <del key={i}>{p}</del> : <Fragment key={i}>{p}</Fragment>))}</>;
}

type Letterhead = { firm: string; trade: string; address: string };

export function Letter({ c, mode }: { c: Content; mode: Mode }) {
  const sheets = c.sheets as string[][];
  const shown = mode === "thumb" ? sheets.slice(0, 1) : sheets;
  const letterhead = c.letterhead as Letterhead | undefined;
  const sheet = (paragraphs: string[], i: number): ReactNode => {
    const first = i === 0;
    const last = i === sheets.length - 1;
    return (
      <div className={`paper letter letter-${String(c.paper)} hand-${String(c.hand)}`}>
        {first && letterhead && (
          <header className="lt-letterhead">
            <p className="lt-firm">{letterhead.firm}</p>
            <p className="lt-trade">{letterhead.trade}</p>
            <p className="lt-addr">{letterhead.address}</p>
          </header>
        )}
        {first && typeof c.monogram === "string" && (
          <div className="lt-monogram" aria-hidden>
            <span>{c.monogram}</span>
          </div>
        )}
        {!first && <p className="lt-page">{i + 1}</p>}
        <div className="lt-body">
          {first && typeof c.marking === "string" && <p className="lt-marking">{c.marking}</p>}
          {first && <p className="lt-date">{String(c.date)}</p>}
          {first && typeof c.salutation === "string" && <p className="lt-salutation">{c.salutation}</p>}
          {paragraphs.map((p, pi) => (
            <p key={pi} className="lt-para">
              <Hand text={p} />
            </p>
          ))}
          {last && (
            <div className="lt-close">
              {typeof c.closing === "string" && <p>{c.closing}</p>}
              <p className="lt-signature">{String(c.signature)}</p>
            </div>
          )}
          {last && typeof c.addressee === "string" && <p className="lt-addressee">{c.addressee}</p>}
        </div>
      </div>
    );
  };
  return (
    <div className="papers papers-letter">
      {shown.map((paragraphs, i) => (
        <section key={i} className="papers-sheet" aria-label={`Sheet ${i + 1}`}>
          {sheet(paragraphs, i)}
        </section>
      ))}
    </div>
  );
}

/* ───────────────────────────── BV-024 Black Veil dossier ───────────────────────────── */
type DossierSection = { heading: string; paragraphs: string[] };

export function Dossier({ c, classification }: { c: Content; classification: string | null }) {
  const sections = c.sections as DossierSection[];
  return (
    <div className="paper dossier">
      <header className="ds-head">
        <ProprietorDevice size={58} title="The device of The Black Veil" />
        <p className="ds-house">{String(c.house)}</p>
        <p className="ds-marking">{String(c.marking)}</p>
      </header>
      <div className="tw ds-typed">
        <p className="ds-subject">
          <span>Subject:</span> {String(c.subject)}
        </p>
        <p className="ds-prepared">{String(c.prepared)}</p>
        {sections.map((s) => (
          <section key={s.heading} className="ds-section">
            <h3>{s.heading}</h3>
            {s.paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </section>
        ))}
        <p className="ds-footer">{String(c.footer)}</p>
      </div>
      {classification && <p className="doc-classification ds-class">{classification}</p>}
    </div>
  );
}

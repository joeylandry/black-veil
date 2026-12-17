/**
 * Renderers for Batch 03 (BV-021 … BV-028). Each issuer keeps its own paper:
 *   - the Hotel Vendome: selected entries from its register, typed on the hotel's paper (BV-021);
 *   - a slip from The Black Veil's book of private-room appointments, on the house's black-and-gold card (BV-026);
 *   - three private letters, each in its writer's own hand and on his or her own paper (BV-022, 027, 028);
 *   - a typed dossier from the Proprietor's private files, on the house's black-and-gold file paper; its
 *     classification is given once, at the foot (BV-024).
 * The police statements (BV-023, BV-025) use the Batch 02 statement form, as the same detective took them.
 * Server components; text stays text.
 */
import { Fragment, type ReactNode } from "react";
import { ProprietorDevice } from "./batch-02";

type Content = Record<string, unknown>;
type Mode = "full" | "thumb";

/* ───────────────────────────── Hotel Vendome ───────────────────────────── */
type Hotel = { name: string; address: string; city: string };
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
      <div className="hv-rule" aria-hidden />
      <h2 className="hv-title">{title}</h2>
      <p className="hv-sub">{subtitle}</p>
    </header>
  );
}

/** BV-021: selected entries from the register, typed out year by year on as many sheets as they need. */
export function HotelExtract({ c, mode }: { c: Content; mode: Mode }) {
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
                <HotelHead hotel={hotel} title={String(c.title)} subtitle={String(c.subtitle)} />
              ) : (
                <p className="hv-cont">
                  {hotel.name} <span className="hv-dot">·</span> {String(c.title)}, continued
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
              {!last && <p className="tw hv-over">(Over.)</p>}
              <p className="hv-sheet">Sheet {pi + 1} of {pages.length}</p>
            </div>
          </section>
        );
      })}
    </div>
  );
}

/* ───────────────────────────── BV-026 The Black Veil's appointment slip ───────────────────────────── */

/**
 * A slip from the house's book of private-room appointments: a small card printed black and gold like the
 * masquerade programme (BV-003), with its counterfoil edge, filled in by hand and stamped paid. Kept a while
 * in a pocket or a drawer: folded once, rubbed at the corners, ringed by a cup.
 */
export function PrivateRooms({ c, classification }: { c: Content; classification: string | null }) {
  const particulars = c.particulars as [string, string][];
  return (
    <div className="bv-slip-wrap">
      <div className="bv-slip">
        <div className="bv-slip-stub" aria-hidden>
          <span>{String(c.slip)}</span>
        </div>
        <div className="bv-slip-body">
          <header className="bv-slip-head">
            <div className="deco-fan bv-slip-fan" aria-hidden />
            <p className="bv-slip-house">{String(c.house)}</p>
            <p className="bv-slip-addr">{String(c.address)}</p>
          </header>
          <div className="bv-slip-titles">
            <p className="bv-slip-title">{String(c.title)}</p>
            <p className="bv-slip-sub">
              {String(c.subtitle)} <span className="bv-slip-no">{String(c.slip)}</span>
            </p>
          </div>
          <dl className="bv-slip-fields">
            <div className="bv-slip-row bv-slip-date">
              <dt>Date</dt>
              <dd className="ink">{String(c.date)}</dd>
            </div>
            {particulars.map(([k, v]) => (
              <div key={k} className="bv-slip-row">
                <dt>{k}</dt>
                <dd className="ink">
                  {v.split(" / ").map((line, i) => (
                    <span key={i}>{line}</span>
                  ))}
                </dd>
              </div>
            ))}
            <div className="bv-slip-row bv-slip-remarks">
              <dt>Remarks</dt>
              <dd className="ink">{String(c.remarks)}</dd>
            </div>
          </dl>
          {typeof c.stamp === "string" && (
            <div className="rubber-stamp bv-slip-stamp" aria-label={c.stamp}>
              <span>{c.stamp}</span>
            </div>
          )}
          {classification && <p className="bv-slip-class">{classification}</p>}
        </div>
      </div>
    </div>
  );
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
      <header className="ds-band">
        <div className="deco-fan ds-fan" aria-hidden />
        <div className="ds-seal">
          <ProprietorDevice size={54} title="The device of The Black Veil" />
        </div>
        <p className="ds-house">{String(c.house)}</p>
        <div className="deco-rule ds-rule" aria-hidden />
        <p className="ds-file">{String(c.file)}</p>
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
      </div>
      {classification && (
        <footer className="ds-foot">
          <p>{classification}</p>
        </footer>
      )}
    </div>
  );
}

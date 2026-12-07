import type { Metadata } from "next";
import Link from "next/link";
import { ArchiveToolbar } from "@/components/archive-toolbar";
import { DocThumb } from "@/components/documents/doc-thumb";
import { DocTypeIcon } from "@/components/doc-type-icon";
import { IconLock } from "@/components/icons";
import { applyCanonDeep } from "@/content/canon";
import { requireParticipant } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db/client";
import { batchLabel, getBatchTabs, getCanon, getUploadingBatchNumbers, listEvidenceTypes, listReleasedEvidence } from "@/server/evidence";
import { asParticipant } from "@/server/participant";

export const metadata: Metadata = { title: "Evidence Archive" };

const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

export default async function EvidenceArchivePage({ searchParams }: PageProps<"/evidence">) {
  const user = await requireParticipant();
  const params = await searchParams;
  const str = (v: unknown) => (typeof v === "string" ? v : undefined);
  const batchParam = Number(str(params.batch));
  const batch = Number.isInteger(batchParam) && batchParam > 0 ? batchParam : undefined;
  const filters = { q: str(params.q), type: str(params.type), sort: str(params.sort) === "title" ? ("title" as const) : ("released" as const), batch };
  const view = str(params.view) === "list" ? "list" : "grid";

  const db = await getDb();
  const canon = await getCanon(db);
  const uploading = await getUploadingBatchNumbers(db);
  const { tabs, items, types } = await asParticipant(user, async (tx) => ({
    tabs: await getBatchTabs(tx, uploading),
    items: await listReleasedEvidence(tx, filters),
    types: await listEvidenceTypes(tx),
  }));
  const selectedTab = batch ? tabs.find((t) => t.number === batch) : undefined;
  const locked = Boolean(batch && (!selectedTab || !selectedTab.released));

  const tabHref = (n?: number) => {
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (typeof v === "string" && k !== "batch") next.set(k, v);
    if (n) next.set("batch", String(n));
    const qs = next.toString();
    return qs ? `/evidence?${qs}` : "/evidence";
  };

  return (
    <div className="content">
      <header className="banner">
        <div>
          <h1 className="page-title">Evidence Archive</h1>
          <p className="page-lede">Browse all restored records from the Black Veil investigation. Filter by release batch or document type to focus your investigation.</p>
        </div>
      </header>

      <nav className="batch-tabs" aria-label="Release batches">
        <Link href={tabHref()} aria-current={!batch ? "page" : undefined}>All Documents</Link>
        {tabs.map((t) => (
          <Link
            key={t.number}
            href={tabHref(t.number)}
            aria-current={batch === t.number ? "page" : undefined}
            className={t.released ? "" : "is-locked"}
          >
            <span>{batchLabel(t.number)}</span>
            {t.uploading && (
              <span className="uploading">
                <span className="spinner" aria-hidden /> Uploading…
              </span>
            )}
          </Link>
        ))}
      </nav>

      {locked ? (
        <div className="panel empty" style={{ marginTop: "1.5rem" }}>
          <IconLock size={28} />
          <h3>{batchLabel(batch!)} has not been restored yet</h3>
          <p>This batch becomes available to your office when its restoration is complete.</p>
        </div>
      ) : (
        <>
          <ArchiveToolbar types={types} />
          <h2 className="result-count">
            {items.length} Restored Document{items.length === 1 ? "" : "s"}
          </h2>
          {items.length === 0 ? (
            <div className="panel empty">
              <h3>{filters.q || filters.type ? "No documents match" : "No documents restored yet"}</h3>
              <p>
                {filters.q || filters.type
                  ? "Try a different search or document type."
                  : "Evidence appears here when a batch is restored for your office."}
              </p>
            </div>
          ) : view === "grid" ? (
            <ul className="doc-grid">
              {items.map((item) => (
                <li key={item.id}>
                  <Link className="doc-card" href={`/evidence/${item.code}`}>
                    <DocThumb width={132} doc={{ ...item, content: applyCanonDeep(item.content, canon) }} />
                    <span className="doc-card-text">
                      <span className="doc-type">
                        <DocTypeIcon type={item.docType} size={18} /> {item.docType}
                      </span>
                      <strong>{item.title}</strong>
                      <span className="doc-code">{item.code}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <table className="doc-table">
              <thead>
                <tr>
                  <th scope="col"><span className="sr-only">Preview</span></th>
                  <th scope="col">Title</th>
                  <th scope="col">Evidence ID</th>
                  <th scope="col">Type</th>
                  <th scope="col">Batch</th>
                  <th scope="col">Released</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td><DocThumb width={46} doc={{ ...item, content: applyCanonDeep(item.content, canon) }} /></td>
                    <td><Link className="row-link" href={`/evidence/${item.code}`}>{item.title}</Link></td>
                    <td className="mono">{item.code}</td>
                    <td>{item.docType}</td>
                    <td>{batchLabel(item.batchNumber)}</td>
                    <td>{item.releasedAt ? dateFmt.format(item.releasedAt) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </div>
  );
}

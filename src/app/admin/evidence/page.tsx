import Link from "next/link";
import { asc } from "drizzle-orm";
import { AdminHeader, Flash } from "@/components/admin/flash";
import { programSettings, programStages } from "@/lib/db/schema";
import { listBatchesAdmin } from "@/server/admin";
import { asGameMaster } from "@/server/gm";
import { updateBatchAction } from "../actions";

export const metadata = { title: "Evidence" };

const local = (d: Date | null) => (d ? new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");

export default async function AdminEvidencePage({ searchParams }: PageProps<"/admin/evidence">) {
  const params = await searchParams;
  const { evidence, stages, settings } = await asGameMaster(async (tx) => ({
    evidence: await listBatchesAdmin(tx),
    stages: await tx.select({ id: programStages.id, title: programStages.title }).from(programStages).orderBy(asc(programStages.position)),
    settings: (await tx.select().from(programSettings).limit(1))[0],
  }));

  return (
    <div className="content admin">
      <AdminHeader title="Evidence" lede="Batches, their release rules, and the documents inside them. Only documents marked ready are released. Documents held back from every batch are listed under Evidence Reserve, at the foot of the page.">
        <Link href="/admin/evidence/new" className="btn btn-primary">New document</Link>
      </AdminHeader>
      <Flash params={params} />
      {evidence.batches.map((b) => (
        <section key={b.id} className="panel panel-pad stack batch-admin" id={`batch-${b.number}`}>
          <div className="section-head">
            <h2 className="panel-title">Batch {String(b.number).padStart(2, "0")}{b.internalTitle ? <span className="faint"> — {b.internalTitle}</span> : null}</h2>
            <span className="faint">{b.items.filter((i) => i.isReady).length} of {b.items.length} documents ready</span>
          </div>
          <details className="sub-panel">
            <summary><strong>Release rule</strong> <span className="faint">{b.releaseStageId ? `after ${stages.find((s) => s.id === b.releaseStageId)?.title} · ${b.releaseThresholdPct ?? settings?.defaultReleaseThresholdPct}%` : "no linked stage"}{b.autoRelease ? "" : " · automatic release off"}{b.scheduledReleaseAt ? ` · scheduled ${b.scheduledReleaseAt.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}` : ""}</span></summary>
            <form action={updateBatchAction} className="stack">
              <input type="hidden" name="id" value={b.id} />
              <div className="form-grid">
                <label className="field span-2">
                  <span className="field-label">Internal title (Game Masters only)</span>
                  <input className="input" name="internalTitle" defaultValue={b.internalTitle ?? ""} maxLength={120} />
                </label>
                <label className="field span-2">
                  <span className="field-label">Released after stage</span>
                  <select className="input select" name="releaseStageId" defaultValue={b.releaseStageId ?? ""}>
                    <option value="">No linked stage</option>
                    {stages.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                  </select>
                </label>
                <label className="field">
                  <span className="field-label">Threshold %</span>
                  <input className="input" name="releaseThresholdPct" type="number" min={1} max={100} step="0.1" placeholder={`Default ${settings?.defaultReleaseThresholdPct ?? 80}`} defaultValue={b.releaseThresholdPct ?? ""} />
                </label>
                <label className="field span-2">
                  <span className="field-label">Scheduled release (optional, all offices)</span>
                  <input className="input" name="scheduledReleaseAt" type="datetime-local" defaultValue={local(b.scheduledReleaseAt)} />
                </label>
                <label className="check" style={{ alignSelf: "end", paddingBottom: ".7rem" }}>
                  <input type="checkbox" name="autoRelease" defaultChecked={b.autoRelease} /> Release automatically at threshold
                </label>
              </div>
              <div><button className="btn btn-primary btn-sm" type="submit">Save release rule</button></div>
            </form>
          </details>
          {b.items.length === 0 ? (
            <p className="faint" style={{ margin: 0 }}>No documents yet{b.number > 1 ? " — this batch's content is pending." : "."}</p>
          ) : (
            <EvidenceTable items={b.items} />
          )}
        </section>
      ))}
      <section className="panel panel-pad stack batch-admin" id="reserve">
        <div className="section-head">
          <h2 className="panel-title">Evidence Reserve</h2>
          <span className="faint">{evidence.reserve.length} {evidence.reserve.length === 1 ? "document" : "documents"} held</span>
        </div>
        <p className="muted" style={{ margin: 0 }}>
          Documents held back from the release sequence. They belong to no batch, so no office can see them, whether or not they are marked ready. To release one later, open it and choose a batch.
        </p>
        {evidence.reserve.length === 0 ? (
          <p className="faint" style={{ margin: 0 }}>Nothing is held in reserve.</p>
        ) : (
          <EvidenceTable items={evidence.reserve} held />
        )}
      </section>
    </div>
  );
}

type AdminItem = Awaited<ReturnType<typeof listBatchesAdmin>>["reserve"][number];

function EvidenceTable({ items, held = false }: { items: AdminItem[]; held?: boolean }) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead><tr><th scope="col">Code</th><th scope="col">Title</th><th scope="col">Type</th><th scope="col">Renderer</th><th scope="col">Classification</th><th scope="col">State</th></tr></thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.id}>
              <td><Link className="link" href={`/admin/evidence/${i.id}`}>{i.code}</Link></td>
              <td>{i.title}</td>
              <td className="muted">{i.docType}</td>
              <td className="muted">{i.renderer}{i.hasAsset ? " + file" : ""}</td>
              <td className="muted">{i.classification ?? "—"}</td>
              <td>{held ? <span className="chip">Held</span> : <span className={`chip ${i.isReady ? "chip-green" : ""}`}>{i.isReady ? "Ready" : "Draft"}</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

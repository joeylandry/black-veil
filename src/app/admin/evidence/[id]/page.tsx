import Link from "next/link";
import { notFound } from "next/navigation";
import { asc } from "drizzle-orm";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { AdminHeader, Flash } from "@/components/admin/flash";
import { DocumentRenderer, documentWidth } from "@/components/documents/renderers";
import { applyCanonDeep } from "@/content/canon";
import { getDb } from "@/lib/db/client";
import { evidenceBatches } from "@/lib/db/schema";
import { getEvidenceAdmin } from "@/server/admin";
import { getCanon } from "@/server/evidence";
import { asGameMaster } from "@/server/gm";
import { deleteEvidenceAction, removeAssetAction, uploadAssetAction } from "../../actions";
import { EvidenceForm } from "../evidence-form";

export const metadata = { title: "Document" };

export default async function AdminEvidenceDetail({ params, searchParams }: PageProps<"/admin/evidence/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const canon = await getCanon(await getDb());
  const data = await asGameMaster(async (tx) => ({
    doc: await getEvidenceAdmin(tx, id),
    batches: await tx.select({ id: evidenceBatches.id, number: evidenceBatches.number }).from(evidenceBatches).orderBy(asc(evidenceBatches.number)),
  }));
  if (!data.doc) notFound();
  const { item, assets } = data.doc;
  const original = assets.find((a) => a.kind === "original");

  return (
    <div className="content admin">
      <AdminHeader title={`${item.code} · ${item.title}`} lede={data.doc.batchNumber === null ? "Evidence reserve · held back from every batch; not released to any office" : `Batch ${String(data.doc.batchNumber).padStart(2, "0")} · ${item.isReady ? "Ready for release" : "Draft — not released"}`}>
        <Link href="/admin/evidence" className="btn btn-sm">All evidence</Link>
      </AdminHeader>
      <Flash params={sp} />
      <div className="admin-two">
        <section className="panel panel-pad">
          <EvidenceForm
            batches={data.batches}
            values={{ id: item.id, code: item.code, title: item.title, docType: item.docType, batchId: item.batchId, renderer: item.renderer, classification: item.classification, preparedDate: item.preparedDate, sortOrder: item.sortOrder, isReady: item.isReady, content: item.content }}
          />
        </section>
        <div className="stack">
          <section className="panel panel-pad stack">
            <h2 className="panel-title">File</h2>
            <p className="muted" style={{ margin: 0 }}>
              {original ? `${original.mimeType}, ${(original.byteSize / 1024).toFixed(0)} KB, uploaded ${original.createdAt.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}.` : "No file uploaded."} PNG, JPEG or WebP up to 8 MB.
              {item.renderer === "photograph" && " For the photograph, the uploaded print replaces the illustrated stand-in."}
            </p>
            <form action={uploadAssetAction} className="btn-row">
              <input type="hidden" name="id" value={item.id} />
              <input className="input" type="file" name="file" accept="image/png,image/jpeg,image/webp" required style={{ flex: 1 }} />
              <button className="btn btn-sm" type="submit">{original ? "Replace" : "Upload"}</button>
            </form>
            {original && (
              <form action={removeAssetAction}>
                <input type="hidden" name="id" value={item.id} />
                <ConfirmSubmit label="Remove file" danger title="Remove the uploaded file?" body="Participants will see the document without its file." confirmLabel="Remove" />
              </form>
            )}
          </section>
          <section className="panel panel-pad stack">
            <h2 className="panel-title">Delete</h2>
            <form action={deleteEvidenceAction}>
              <input type="hidden" name="id" value={item.id} />
              <ConfirmSubmit label="Delete document" danger title={`Delete ${item.code}?`} body="It is removed from the archive and from every participant's case folders. This cannot be undone." confirmLabel="Delete" />
            </form>
          </section>
        </div>
      </div>
      <section className="panel panel-pad">
        <h2 className="panel-title">Preview</h2>
        <p className="faint" style={{ marginTop: ".3rem" }}>Exactly as participants will see it, with the current story names applied.</p>
        <div className="admin-preview">
          <div style={{ width: documentWidth(item.renderer), maxWidth: "100%" }}>
            <DocumentRenderer doc={{ code: item.code, title: item.title, renderer: item.renderer, classification: item.classification, hasAsset: !!original, assetSrc: `/api/admin/evidence/${item.id}/asset`, content: applyCanonDeep(item.content, canon) }} />
          </div>
        </div>
      </section>
    </div>
  );
}

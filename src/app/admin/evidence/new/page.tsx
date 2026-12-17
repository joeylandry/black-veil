import Link from "next/link";
import { asc } from "drizzle-orm";
import { AdminHeader, Flash } from "@/components/admin/flash";
import { evidenceBatches } from "@/lib/db/schema";
import { asGameMaster } from "@/server/gm";
import { EvidenceForm } from "../evidence-form";

export const metadata = { title: "New document" };

export default async function NewEvidencePage({ searchParams }: PageProps<"/admin/evidence/new">) {
  const params = await searchParams;
  const batches = await asGameMaster((tx) => tx.select({ id: evidenceBatches.id, number: evidenceBatches.number }).from(evidenceBatches).orderBy(asc(evidenceBatches.number)));
  const batch = params.batch === "reserve" ? null : (batches.find((b) => String(b.number) === params.batch) ?? batches[0]);
  return (
    <div className="content admin">
      <AdminHeader title="New document" lede="Create the record first, then upload its image. New documents start as drafts and are never released until marked ready.">
        <Link href="/admin/evidence" className="btn btn-sm">All evidence</Link>
      </AdminHeader>
      <Flash params={params} />
      <section className="panel panel-pad">
        <EvidenceForm batches={batches} values={{ code: "", title: "", docType: "", batchId: batch?.id ?? "", renderer: "asset", classification: null, preparedDate: null, sortOrder: 0, isReady: false }} />
      </section>
    </div>
  );
}

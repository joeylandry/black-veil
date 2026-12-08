import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddToCaseFile } from "@/components/add-to-case-file";
import { DocViewer } from "@/components/doc-viewer";
import { LinkedNotes } from "@/components/linked-notes";
import { DocumentRenderer, documentWidth } from "@/components/documents/renderers";
import { IconArrowLeft, IconChevronLeft, IconChevronRight } from "@/components/icons";
import { applyCanonDeep } from "@/content/canon";
import { requireParticipant } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db/client";
import { getCanon, getReleasedEvidence, listReleasedEvidence } from "@/server/evidence";
import { listFolderContents, listFolders, notesLinkedToEvidence } from "@/server/investigation";
import { asParticipant } from "@/server/participant";

export const metadata: Metadata = { title: "Document" };

export default async function EvidenceViewerPage({ params }: PageProps<"/evidence/[code]">) {
  const { code } = await params;
  const user = await requireParticipant();
  if (!/^[A-Za-z]{2,4}-\d{3}$/.test(code)) notFound();
  const canon = await getCanon(await getDb());
  const data = await asParticipant(user, async (tx) => {
    const doc = await getReleasedEvidence(tx, code);
    if (!doc) return null;
    const all = await listReleasedEvidence(tx, { sort: "released" });
    const folders = await listFolders(tx, user.id);
    const contents = await listFolderContents(tx, user.id);
    const notes = await notesLinkedToEvidence(tx, user.id, doc.id);
    return { doc, order: all.map((d) => d.code), folders, contents, notes };
  });
  // Unreleased and nonexistent documents are indistinguishable.
  if (!data) notFound();
  const { doc, order, folders, contents, notes } = data;
  // The participant's case file, for the Add to Case File browser: every folder with the documents in it.
  const caseFile = folders.map((f) => ({
    id: f.id,
    name: f.name,
    parentId: f.parentId,
    items: contents.filter((c) => c.folderId === f.id).map((c) => ({ evidenceId: c.evidenceId, code: c.code, title: c.title })),
  }));
  const index = order.indexOf(doc.code);
  const prev = index > 0 ? order[index - 1] : null;
  const next = index >= 0 && index < order.length - 1 ? order[index + 1] : null;
  const renderable = { ...doc, content: applyCanonDeep(doc.content, canon) };

  return (
    <div className="content viewer-page">
      <DocViewer
        naturalWidth={documentWidth(doc.renderer)}
        header={
          <div className="viewer-bar">
            <Link className="link-gold" href="/evidence">
              <IconArrowLeft size={18} /> Evidence Archive
            </Link>
            <div className="viewer-heading">
              <p className="eyebrow">{doc.code}</p>
              <h1 className="viewer-title">{doc.title}</h1>
            </div>
            <div className="viewer-actions">
              <nav className="prevnext" aria-label="Documents">
                {prev ? (
                  <Link className="icon-btn" href={`/evidence/${prev}`} aria-label={`Previous document, ${prev}`}><IconChevronLeft /></Link>
                ) : (
                  <span className="icon-btn" aria-disabled="true" style={{ opacity: 0.35 }}><IconChevronLeft /></span>
                )}
                <span className="faint">{index + 1} / {order.length}</span>
                {next ? (
                  <Link className="icon-btn" href={`/evidence/${next}`} aria-label={`Next document, ${next}`}><IconChevronRight /></Link>
                ) : (
                  <span className="icon-btn" aria-disabled="true" style={{ opacity: 0.35 }}><IconChevronRight /></span>
                )}
              </nav>
              <LinkedNotes notes={notes.map((n) => ({ id: n.id, title: n.title, excerpt: n.body.slice(0, 110), folderId: n.folderId, folderName: n.folderName }))} />
              <AddToCaseFile evidenceId={doc.id} code={doc.code} title={doc.title} folders={caseFile} />
            </div>
          </div>
        }
      >
        <DocumentRenderer doc={renderable} />
      </DocViewer>
    </div>
  );
}

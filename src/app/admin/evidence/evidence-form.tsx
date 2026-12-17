import { CLASSIFICATIONS } from "@/lib/db/schema";
import { saveEvidenceAction } from "../actions";

const RENDERERS = [
  ["asset", "Uploaded image"],
  ["police-report", "Police report (structured)"],
  ["medical-report", "Medical report (structured)"],
  ["programme", "Programme (structured)"],
  ["registry", "Registry (structured)"],
  ["floor-plan", "Floor plan (structured)"],
  ["employee-register", "Employee register (structured)"],
  ["engagements-register", "Engagements register (structured)"],
  ["service-orders", "Service orders (structured)"],
  ["police-letter", "Police letter report (structured)"],
  ["statement", "Witness statement (structured)"],
  ["papers", "Bundle of papers (structured)"],
  ["property-register", "Property register (structured)"],
  ["hotel-extract", "Hotel register extract (structured)"],
  ["private-rooms", "Black Veil private rooms register (structured)"],
  ["letter", "Private letter (structured)"],
  ["dossier", "Black Veil dossier (structured)"],
  ["photograph", "Photograph print"],
] as const;

export type EvidenceFormValues = {
  id?: string;
  code: string;
  title: string;
  docType: string;
  /** null: held in the evidence reserve. */
  batchId: string | null;
  renderer: string;
  classification: string | null;
  preparedDate: string | null;
  sortOrder: number;
  isReady: boolean;
  content?: Record<string, unknown>;
};

export function EvidenceForm({ values, batches }: { values: EvidenceFormValues; batches: { id: string; number: number }[] }) {
  return (
    <form action={saveEvidenceAction} className="stack">
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <div className="form-grid">
        <label className="field">
          <span className="field-label">Code</span>
          <input className="input" name="code" required pattern="[A-Za-z]{2,4}-[0-9]{3}" placeholder="BV-010" defaultValue={values.code} />
        </label>
        <label className="field span-2">
          <span className="field-label">Title</span>
          <input className="input" name="title" required maxLength={200} defaultValue={values.title} />
        </label>
        <label className="field">
          <span className="field-label">Document type</span>
          <input className="input" name="docType" required maxLength={60} placeholder="Report, Letter, Photograph…" defaultValue={values.docType} />
        </label>
        <label className="field">
          <span className="field-label">Batch</span>
          <select className="input select" name="batchId" defaultValue={values.batchId ?? ""}>
            {batches.map((b) => <option key={b.id} value={b.id}>Batch {String(b.number).padStart(2, "0")}</option>)}
            <option value="">Reserve — held, not released</option>
          </select>
        </label>
        <label className="field span-2">
          <span className="field-label">Display</span>
          <select className="input select" name="renderer" defaultValue={values.renderer}>
            {RENDERERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="field-label">Classification stamp</span>
          <select className="input select" name="classification" defaultValue={values.classification ?? ""}>
            <option value="">None</option>
            {CLASSIFICATIONS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="field-label">Prepared date</span>
          <input className="input" name="preparedDate" type="date" defaultValue={values.preparedDate ?? ""} />
        </label>
        <label className="field">
          <span className="field-label">Order in batch</span>
          <input className="input" name="sortOrder" type="number" defaultValue={values.sortOrder} />
        </label>
        <label className="check" style={{ alignSelf: "end", paddingBottom: ".7rem" }}>
          <input type="checkbox" name="isReady" defaultChecked={values.isReady} /> Ready for release
        </label>
        {values.id && values.renderer !== "asset" && (
          <details className="sub-panel span-4">
            <summary><strong>Structured content (JSON)</strong> <span className="faint">advanced — edits the document text</span></summary>
            <textarea className="input textarea mono" name="content" style={{ minHeight: 280 }} defaultValue={JSON.stringify(values.content ?? {}, null, 2)} />
          </details>
        )}
      </div>
      <div><button className="btn btn-primary" type="submit">{values.id ? "Save document" : "Create document"}</button></div>
    </form>
  );
}

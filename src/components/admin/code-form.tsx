"use client";

import { useActionState, useState } from "react";
import type { CodeResult } from "@/app/admin/actions";

/** Shows a newly created access code exactly once. It cannot be retrieved after leaving the page. */
function Reveal({ result }: { result: CodeResult }) {
  const [copied, setCopied] = useState(false);
  if (!result) return null;
  if (result.error) return <p className="form-error" role="alert">{result.error}</p>;
  return (
    <div className="code-reveal" role="status">
      <p className="eyebrow">New code for {result.region}</p>
      <p className="code-value">{result.code}</p>
      <p className="muted" style={{ margin: 0, fontSize: ".9rem" }}>Copy it now — it is shown only once. Only a keyed hash is stored.</p>
      <button
        type="button"
        className="btn btn-sm"
        onClick={async () => {
          await navigator.clipboard.writeText(result.code ?? "");
          setCopied(true);
        }}
      >
        {copied ? "Copied" : "Copy code"}
      </button>
    </div>
  );
}

export function CreateCodeForm({ regions, action }: { regions: { id: string; label: string }[]; action: (prev: CodeResult, fd: FormData) => Promise<CodeResult> }) {
  const [result, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="stack">
      <div className="form-row">
        <label className="field">
          <span className="field-label">Office</span>
          <select name="regionId" className="input select" required defaultValue="">
            <option value="" disabled>Choose an office</option>
            {regions.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="field-label">Label (optional)</span>
          <input name="label" className="input" maxLength={80} placeholder="e.g. January cohort" />
        </label>
        <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Creating…" : "Create code"}</button>
      </div>
      <Reveal result={result} />
    </form>
  );
}

export function RotateCodeForm({ id, action }: { id: string; action: (prev: CodeResult, fd: FormData) => Promise<CodeResult> }) {
  const [result, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="rotate-form">
      <input type="hidden" name="id" value={id} />
      {!result?.code && <button type="submit" className="btn btn-sm" disabled={pending}>{pending ? "Rotating…" : "Rotate"}</button>}
      <Reveal result={result} />
    </form>
  );
}

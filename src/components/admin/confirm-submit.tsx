"use client";

import { useRef, useState } from "react";

/**
 * A submit button that asks for confirmation first. Place it inside the <form> it submits. With
 * `reason`, the dialog also collects a short reason, submitted as the form field "reason".
 */
export function ConfirmSubmit({
  label,
  title,
  body,
  confirmLabel,
  danger,
  reason,
  className = "btn btn-sm",
  name,
  value,
}: {
  label: React.ReactNode;
  title: string;
  body: string;
  confirmLabel?: string;
  danger?: boolean;
  reason?: boolean;
  className?: string;
  name?: string;
  value?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const submitRef = useRef<HTMLButtonElement>(null);
  const [text, setText] = useState("");
  return (
    <>
      <button type="button" className={`${className} ${danger ? "btn-danger" : ""}`} onClick={() => ref.current?.showModal()}>
        {label}
      </button>
      <dialog ref={ref} className="dialog" aria-label={title}>
        <div className="dialog-body">
          <h2 className="dialog-title">{title}</h2>
          <p className="muted" style={{ margin: 0 }}>{body}</p>
          {reason && (
            <label className="field">
              <span className="field-label">Reason (recorded in the audit log)</span>
              <textarea className="input textarea" style={{ minHeight: 80 }} name="reason" required value={text} onChange={(e) => setText(e.target.value)} maxLength={500} />
            </label>
          )}
          <div className="dialog-actions">
            <button type="button" className="btn btn-ghost" onClick={() => ref.current?.close()}>Cancel</button>
            <button
              ref={submitRef}
              type="submit"
              name={name}
              value={value}
              className={`btn ${danger ? "btn-danger" : "btn-primary"}`}
              disabled={reason && !text.trim()}
              onClick={() => setTimeout(() => ref.current?.close(), 0)}
            >
              {confirmLabel ?? "Confirm"}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}

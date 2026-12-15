"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";

export function FinaleSubmit() {
  const [sure, setSure] = useState(false);
  const { pending } = useFormStatus();
  return (
    <div className="sim-confirm-box">
      <label className="check">
        <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} /> I have finished. I understand I can submit my answers only once.
      </label>
      <div>
        <button className="btn btn-primary" type="submit" disabled={!sure || pending}>{pending ? "Submitting…" : "Submit my answers"}</button>
      </div>
    </div>
  );
}

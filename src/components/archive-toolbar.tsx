"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useRef } from "react";
import { IconGrid, IconList, IconSearch, IconSort, IconTag } from "@/components/icons";

/** Search, type filter, sort and view mode for the archive. State lives in the URL. */
export function ArchiveToolbar({ types }: { types: string[] }) {
  const router = useRouter();
  const params = useSearchParams();
  const formRef = useRef<HTMLFormElement>(null);
  const view = params.get("view") === "list" ? "list" : "grid";

  const push = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    router.push(`/evidence?${next.toString()}`, { scroll: false });
  };

  return (
    <form
      ref={formRef}
      className="archive-toolbar"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        push({ q: String(new FormData(e.currentTarget).get("q") ?? "").trim() || null });
      }}
    >
      <div className="input-wrap search">
        <IconSearch />
        <label className="sr-only" htmlFor="archive-q">Search the archive</label>
        <input id="archive-q" className="input" name="q" type="search" placeholder="Search the archive…" defaultValue={params.get("q") ?? ""} />
      </div>
      <div className="input-wrap">
        <IconTag />
        <label className="sr-only" htmlFor="archive-type">Document type</label>
        <select id="archive-type" className="select with-icon" value={params.get("type") ?? ""} onChange={(e) => push({ type: e.target.value || null })}>
          <option value="">Document Type</option>
          {types.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </div>
      <div className="input-wrap">
        <IconSort />
        <label className="sr-only" htmlFor="archive-sort">Sort</label>
        <select id="archive-sort" className="select with-icon" value={params.get("sort") ?? "released"} onChange={(e) => push({ sort: e.target.value === "released" ? null : e.target.value })}>
          <option value="released">Sort: Date Released</option>
          <option value="title">Sort: Title</option>
        </select>
      </div>
      <div className="segmented icons" role="group" aria-label="View">
        <button type="button" aria-pressed={view === "grid"} aria-label="Grid view" onClick={() => push({ view: null })}>
          <IconGrid />
        </button>
        <button type="button" aria-pressed={view === "list"} aria-label="List view" onClick={() => push({ view: "list" })}>
          <IconList />
        </button>
      </div>
    </form>
  );
}

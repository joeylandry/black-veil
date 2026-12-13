import Link from "next/link";
import { asc } from "drizzle-orm";
import { TRACKS } from "@/lib/tracks";
import { AdminHeader, Flash } from "@/components/admin/flash";
import { regions } from "@/lib/db/schema";
import { listParticipants, PARTICIPANT_PAGE } from "@/server/admin";
import { asGameMaster } from "@/server/gm";

export const metadata = { title: "Participants" };

export default async function ParticipantsPage({ searchParams }: PageProps<"/admin/participants">) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const region = typeof params.region === "string" ? params.region : "";
  const status = typeof params.status === "string" ? params.status : "";
  const page = Math.max(1, Number(params.page) || 1);
  const { list, regionRows } = await asGameMaster(async (tx) => ({
    list: await listParticipants(tx, { q, region, status, page }),
    regionRows: await tx.select().from(regions).orderBy(asc(regions.sortOrder)),
  }));
  const label = new Map(regionRows.map((r) => [r.id, r.label]));
  const pages = Math.max(1, Math.ceil(list.total / PARTICIPANT_PAGE));
  const qs = (p: number) => `?${new URLSearchParams({ ...(q && { q }), ...(region && { region }), ...(status && { status }), page: String(p) })}`;

  return (
    <div className="content admin">
      <AdminHeader title="Participants" lede="Search registered investigators, review their status, and correct office assignments." />
      <Flash params={params} />
      <form className="panel filter-bar" role="search">
        <input className="input" type="search" name="q" defaultValue={q} placeholder="Search name or email…" aria-label="Search participants" />
        <select className="input select" name="region" defaultValue={region} aria-label="Office">
          <option value="">All offices</option>
          {regionRows.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          <option value="none">No office (Game Masters)</option>
        </select>
        <select className="input select" name="status" defaultValue={status} aria-label="Status">
          <option value="">Any status</option>
          <option value="active">Active</option>
          <option value="pending">Pending confirmation</option>
          <option value="disabled">Disabled</option>
        </select>
        <button className="btn" type="submit">Filter</button>
      </form>
      <section className="panel">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Email</th>
                <th scope="col">Office</th>
                <th scope="col">Track</th>
                <th scope="col">Status</th>
                <th scope="col" className="num">Completions</th>
                <th scope="col">Registered</th>
              </tr>
            </thead>
            <tbody>
              {list.rows.map((p) => (
                <tr key={p.id}>
                  <td>
                    <Link href={`/admin/participants/${p.id}`} className="link">{p.fullName}</Link>
                    {p.isGameMaster && <span className="chip chip-gold" style={{ marginLeft: ".5rem" }}>Game Master</span>}
                  </td>
                  <td className="muted">{p.email}</td>
                  <td>{p.regionId ? label.get(p.regionId) : <span className="faint">—</span>}</td>
                  <td>{TRACKS.find((t) => t.id === p.track)?.short ?? <span className="faint">—</span>}</td>
                  <td><span className={`chip ${p.status === "active" ? "chip-green" : p.status === "disabled" ? "chip-red" : ""}`}>{p.status}</span></td>
                  <td className="num">{Number(p.completions)}</td>
                  <td className="faint">{p.createdAt.toLocaleDateString("en-US", { dateStyle: "medium" })}</td>
                </tr>
              ))}
              {list.rows.length === 0 && (
                <tr><td colSpan={7} className="faint">No participants match.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <nav className="pager pad" aria-label="Pages">
          {page > 1 ? <Link className="btn btn-sm" href={qs(page - 1)}>Previous</Link> : <span />}
          <span className="faint">{list.total} participant{list.total === 1 ? "" : "s"} · page {page} of {pages}</span>
          {page < pages ? <Link className="btn btn-sm" href={qs(page + 1)}>Next</Link> : <span />}
        </nav>
      </section>
    </div>
  );
}

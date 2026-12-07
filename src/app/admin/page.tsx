import Link from "next/link";
import { asc, desc, eq, sql } from "drizzle-orm";
import { AdminHeader, Flash } from "@/components/admin/flash";
import { getDb } from "@/lib/db/client";
import { adminAuditLog, profiles, programStages, regions, scoreConfigurations } from "@/lib/db/schema";
import { asGameMaster } from "@/server/gm";
import { getReleaseProgress } from "@/server/releases";
import { ReleaseCell } from "./releases/release-cell";

export const metadata = { title: "Overview" };

export default async function AdminOverview({ searchParams }: PageProps<"/admin">) {
  const params = await searchParams;
  const data = await asGameMaster(async (tx) => {
    const regionRows = await tx
      .select({
        id: regions.id,
        label: regions.label,
        expected: regions.expectedParticipants,
        active: sql<number>`(select count(*)::int from profiles p where p.region_id = "regions"."id" and p.status = 'active' and not exists (select 1 from user_roles r where r.profile_id = p.id))`,
        pending: sql<number>`(select count(*)::int from profiles p where p.region_id = "regions"."id" and p.status = 'pending')`,
        disabled: sql<number>`(select count(*)::int from profiles p where p.region_id = "regions"."id" and p.status = 'disabled')`,
      })
      .from(regions)
      .orderBy(asc(regions.sortOrder));
    const stages = await tx.select().from(programStages).orderBy(asc(programStages.position));
    const [scoring] = await tx.select().from(scoreConfigurations).where(eq(scoreConfigurations.status, "active"));
    const recent = await tx
      .select({ log: adminAuditLog, actor: profiles.fullName })
      .from(adminAuditLog)
      .leftJoin(profiles, eq(profiles.id, adminAuditLog.actorId))
      .orderBy(desc(adminAuditLog.createdAt))
      .limit(8);
    return { regionRows, stages, scoring, recent };
  });
  const progress = await getReleaseProgress(await getDb());
  const batchNumbers = [...new Set(progress.map((p) => p.batchNumber))];
  const current = data.stages.find((s) => s.status === "active");

  return (
    <div className="content admin">
      <AdminHeader title="Overview" lede="Program status, regional registration, and evidence release progress." />
      <Flash params={params} />

      <div className="stat-grid">
        {data.regionRows.map((r) => (
          <section key={r.id} className="panel stat">
            <p className="eyebrow">{r.label}</p>
            <p className="stat-value">{Number(r.active)}</p>
            <p className="faint">
              active investigators{r.expected ? ` of ${r.expected} expected` : ""}
              {Number(r.pending) ? ` · ${r.pending} pending` : ""}
              {Number(r.disabled) ? ` · ${r.disabled} disabled` : ""}
            </p>
          </section>
        ))}
      </div>

      <div className="admin-two">
        <section className="panel panel-pad">
          <div className="section-head">
            <h2 className="panel-title">Program</h2>
            <Link href="/admin/program" className="btn btn-sm">Manage stages</Link>
          </div>
          <dl className="kv" style={{ marginTop: "1rem" }}>
            <dt>Current stage</dt>
            <dd>{current ? `${current.title}${current.internalLabel ? ` — ${current.internalLabel}` : ""}` : "No stage is active"}</dd>
            <dt>Curriculum</dt>
            <dd>{data.stages.filter((s) => s.contentStatus === "ready").length} of {data.stages.length} stages have content ready</dd>
            <dt>Scoring</dt>
            <dd>{data.scoring ? `Active: ${data.scoring.name}` : "Scoring configuration pending — leaderboards show the pending state"}</dd>
          </dl>
        </section>
        <section className="panel panel-pad">
          <div className="section-head">
            <h2 className="panel-title">Recent activity</h2>
            <Link href="/admin/audit" className="btn btn-sm">Audit log</Link>
          </div>
          <ul className="audit-mini">
            {data.recent.map(({ log, actor }) => (
              <li key={log.id}>
                <code>{log.action}</code>
                <span className="faint">{actor ?? "System"} · {log.createdAt.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</span>
              </li>
            ))}
            {data.recent.length === 0 && <li className="faint">No actions recorded yet.</li>}
          </ul>
        </section>
      </div>

      <section className="panel panel-pad">
        <div className="section-head">
          <h2 className="panel-title">Evidence release progress</h2>
          <Link href="/admin/releases" className="btn btn-sm">Manage releases</Link>
        </div>
        <div className="table-wrap">
          <table className="table matrix">
            <thead>
              <tr>
                <th scope="col">Batch</th>
                {data.regionRows.map((r) => <th key={r.id} scope="col">{r.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {batchNumbers.map((n) => (
                <tr key={n}>
                  <th scope="row">Batch {String(n).padStart(2, "0")}</th>
                  {data.regionRows.map((r) => {
                    const p = progress.find((x) => x.batchNumber === n && x.regionId === r.id)!;
                    return <td key={r.id}><ReleaseCell p={p} /></td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

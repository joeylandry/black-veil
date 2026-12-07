import Link from "next/link";
import { AdminHeader } from "@/components/admin/flash";
import { AUDIT_PAGE, listAudit } from "@/server/admin";
import { asGameMaster } from "@/server/gm";

export const metadata = { title: "Audit Log" };

export default async function AuditPage({ searchParams }: PageProps<"/admin/audit">) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const action = typeof params.action === "string" ? params.action : "";
  const { rows, total } = await asGameMaster((tx) => listAudit(tx, page, action || undefined));
  const pages = Math.max(1, Math.ceil(total / AUDIT_PAGE));
  const qs = (p: number) => `?${new URLSearchParams({ ...(action && { action }), page: String(p) })}`;
  return (
    <div className="content admin">
      <AdminHeader title="Audit Log" lede="Every consequential Game Master action and automatic release. Entries cannot be edited or deleted." />
      <form className="panel filter-bar" role="search">
        <select className="input select" name="action" defaultValue={action} aria-label="Action type">
          <option value="">All actions</option>
          {["participant", "access_code", "release", "evidence", "batch", "stage", "activity", "completion", "scoring", "settings", "role", "finale"].map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <button className="btn" type="submit">Filter</button>
      </form>
      <section className="panel">
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th scope="col">When</th><th scope="col">Actor</th><th scope="col">Action</th><th scope="col">Target</th><th scope="col">Details</th></tr></thead>
            <tbody>
              {rows.map(({ log, actorName }) => (
                <tr key={log.id}>
                  <td className="faint" style={{ whiteSpace: "nowrap" }}>{log.createdAt.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</td>
                  <td>{actorName ?? <span className="faint">System</span>}</td>
                  <td><code>{log.action}</code></td>
                  <td className="muted">{log.targetType ? `${log.targetType}${log.targetId ? ` ${log.targetId.slice(0, 8)}` : ""}` : "—"}</td>
                  <td><code className="details">{Object.keys(log.details ?? {}).length ? JSON.stringify(log.details) : ""}</code></td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={5} className="faint">No entries.</td></tr>}
            </tbody>
          </table>
        </div>
        <nav className="pager pad" aria-label="Pages">
          {page > 1 ? <Link className="btn btn-sm" href={qs(page - 1)}>Newer</Link> : <span />}
          <span className="faint">{total} entries · page {page} of {pages}</span>
          {page < pages ? <Link className="btn btn-sm" href={qs(page + 1)}>Older</Link> : <span />}
        </nav>
      </section>
    </div>
  );
}

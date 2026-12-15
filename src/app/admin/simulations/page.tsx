import Link from "next/link";
import { AdminHeader, Flash } from "@/components/admin/flash";
import { trackLabel } from "@/lib/tracks";
import { listSubmissions, simulationProgress } from "@/server/admin-simulations";
import { asGameMaster } from "@/server/gm";

export const metadata = { title: "Simulations" };

const pct = (n: number, d: number) => (d > 0 ? `${Math.round((n / d) * 100)}%` : "—");
const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US");

export default async function SimulationsAdminPage({ searchParams }: PageProps<"/admin/simulations">) {
  const params = await searchParams;
  const status = typeof params.status === "string" ? params.status : "pending";
  const region = typeof params.region === "string" ? params.region : "";
  const activity = typeof params.activity === "string" ? params.activity : "";
  const { progress, queue } = await asGameMaster(async (tx) => ({
    progress: await simulationProgress(tx),
    queue: await listSubmissions(tx, { status: status === "all" ? undefined : status, regionId: region || undefined, activityId: activity || undefined }),
  }));
  const regionLabel = new Map(progress.regions.map((r) => [r.id, r.label]));
  const pendingTotal = Object.values(progress.totals).reduce((n, t) => n + t.pending, 0);

  return (
    <div className="content admin">
      <AdminHeader
        title="Simulations"
        lede="Completion of the Restoration Bench simulations by office and track, the review queue for interpretive work, and every final submission. Primary work counts toward office progress; secondary-track work is optional and earns bonus points only."
      />
      <Flash params={params} />

      <section className="panel panel-pad stack" aria-labelledby="by-activity">
        <h2 className="panel-title" id="by-activity">Completion by activity</h2>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Restoration</th>
                <th scope="col">Activity</th>
                <th scope="col">Track</th>
                <th scope="col" className="num">Primary</th>
                <th scope="col" className="num">Of eligible</th>
                <th scope="col" className="num">Secondary (bonus)</th>
                <th scope="col" className="num">Average marks</th>
                <th scope="col" className="num">Awaiting review</th>
              </tr>
            </thead>
            <tbody>
              {progress.activities.map((a) => {
                const t = progress.totals[a.id];
                return (
                  <tr key={a.id}>
                    <td className="mono">{a.stagePosition} · <span className="chip">{a.stageStatus}</span></td>
                    <td>
                      <Link className="link" href={`/admin/simulations?status=all&activity=${a.id}`}>{a.title}</Link>
                      {a.minutes && <div className="faint">about {a.minutes} min · {a.points ?? "—"} points</div>}
                    </td>
                    <td>{a.track ? trackLabel(a.track) : "Both tracks"}</td>
                    <td className="num">{t.primary}</td>
                    <td className="num">{t.primary} / {t.eligible} ({pct(t.primary, t.eligible)})</td>
                    <td className="num">{a.track ? t.secondary : "—"}</td>
                    <td className="num">{t.avg === null ? "—" : `${Math.round(t.avg * 100)}%`}</td>
                    <td className="num">{t.pending ? <Link className="link" href={`/admin/simulations?status=pending&activity=${a.id}`}>{t.pending}</Link> : 0}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel panel-pad stack" aria-labelledby="by-region">
        <h2 className="panel-title" id="by-region">Primary completion by office</h2>
        <p className="faint">Submitted primary work / active participants in the office for whom the activity is primary. Secondary submissions are shown in brackets.</p>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Activity</th>
                {progress.regions.map((r) => (
                  <th key={r.id} scope="col" className="num">{r.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {progress.activities.map((a) => (
                <tr key={a.id}>
                  <th scope="row">
                    {a.stagePosition}. {a.title} <span className="faint">{a.track ? `· ${trackLabel(a.track)}` : ""}</span>
                  </th>
                  {progress.regions.map((r) => {
                    const c = progress.cells[a.id][r.id];
                    return (
                      <td key={r.id} className="num">
                        {c.primary}/{c.eligible} <span className="faint">{pct(c.primary, c.eligible)}</span>
                        {c.secondary > 0 && <span className="faint"> (+{c.secondary})</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel panel-pad stack" aria-labelledby="queue">
        <h2 className="panel-title" id="queue">Submissions {pendingTotal > 0 && <span className="chip chip-gold">{pendingTotal} awaiting review</span>}</h2>
        <form className="filter-bar" role="search" key={`${status}|${region}|${activity}`}>
          <select className="input select" name="status" defaultValue={status} aria-label="Review status">
            <option value="pending">Awaiting review</option>
            <option value="reviewed">Reviewed</option>
            <option value="not_required">No review needed</option>
            <option value="all">All submissions</option>
          </select>
          <select className="input select" name="region" defaultValue={region} aria-label="Office">
            <option value="">All offices</option>
            {progress.regions.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          </select>
          <select className="input select" name="activity" defaultValue={activity} aria-label="Activity">
            <option value="">All activities</option>
            {progress.activities.map((a) => <option key={a.id} value={a.id}>{a.stagePosition}. {a.title}</option>)}
          </select>
          <button className="btn" type="submit">Filter</button>
        </form>
        {queue.length === 0 ? (
          <p className="faint">No submissions match.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Submitted</th>
                  <th scope="col">Participant</th>
                  <th scope="col">Office</th>
                  <th scope="col">Activity</th>
                  <th scope="col">Work</th>
                  <th scope="col" className="num">Automatic</th>
                  <th scope="col" className="num">Reviewed</th>
                  <th scope="col"><span className="sr-only">Open</span></th>
                </tr>
              </thead>
              <tbody>
                {queue.map((q) => (
                  <tr key={`${q.activityId}:${q.profileId}`}>
                    <td className="mono">{q.submittedAt.toISOString().slice(0, 16).replace("T", " ")}</td>
                    <td>{q.participant}<div className="faint">{q.email}</div></td>
                    <td>{q.regionId ? regionLabel.get(q.regionId) ?? q.regionId : "—"}</td>
                    <td>{q.stagePosition}. {q.activityTitle}</td>
                    <td>{q.role === "secondary" ? <span className="chip chip-gold">secondary · bonus</span> : <span className="chip">primary</span>}</td>
                    <td className="num">{fmt(q.autoPoints)} / {fmt(q.autoMax)}</td>
                    <td className="num">{q.reviewStatus === "not_required" ? "—" : q.reviewStatus === "pending" ? <span className="chip chip-gold">pending</span> : `${fmt(q.reviewPoints ?? 0)} / ${fmt(q.reviewMax)}`}</td>
                    <td className="cell-actions"><Link className="btn btn-xs" href={`/admin/simulations/${q.activityId}/${q.profileId}`}>{q.reviewStatus === "pending" ? "Review" : "Open"}</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

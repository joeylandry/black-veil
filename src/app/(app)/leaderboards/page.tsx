import type { Metadata } from "next";
import Link from "next/link";
import { IconBars, IconCrown, IconTrophy, IconUser, LeaderEmblem } from "@/components/icons";
import { requireParticipant } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db/client";
import { getIndividualLeaderboard, getRegionalStandings, type LeaderRow } from "@/server/leaderboard";

export const metadata: Metadata = { title: "Leaderboards" };

const PAGE_SIZE = 25;
const fmt = (n: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(n);

export default async function LeaderboardsPage({ searchParams }: PageProps<"/leaderboards">) {
  const user = await requireParticipant();
  const params = await searchParams;
  const scope = params.scope === "global" ? "global" : "region";
  const db = await getDb();
  const [regional, individual] = await Promise.all([
    getRegionalStandings(db),
    getIndividualLeaderboard(db, { meId: user.id, regionId: user.regionId, scope }),
  ]);

  const rows = individual.rows;
  const me = rows.find((r) => r.isMe) ?? null;
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const requestedPage = params.page === "me" && me ? Math.floor(rows.indexOf(me) / PAGE_SIZE) + 1 : Number(params.page) || 1;
  const page = Math.min(Math.max(1, requestedPage), pageCount);
  const pageRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const meOnPage = me ? pageRows.includes(me) : false;
  const href = (p: Record<string, string | number>) => {
    const q = new URLSearchParams({ ...(scope === "global" ? { scope } : {}), ...Object.fromEntries(Object.entries(p).map(([k, v]) => [k, String(v)])) });
    return `/leaderboards${q.size ? `?${q}` : ""}`;
  };

  return (
    <div className="content">
      <header className="banner">
        <div>
          <h1 className="page-title">Leaderboards</h1>
          <p className="page-lede">Track regional and individual progress across The Black Veil investigation.</p>
        </div>
      </header>

      {/* ───────── Current Global Leader ───────── */}
      <section className="panel leader-panel" aria-labelledby="leader-title">
        <div className="leader-emblem" aria-hidden>
          <LeaderEmblem size={132} />
        </div>
        <div className="leader-main">
          <p id="leader-title" className="leader-eyebrow">Current Global Leader</p>
          {regional.pending ? (
            <>
              <p className="leader-name is-pending">Scoring configuration pending</p>
              <p className="leader-sub">Standings appear here once the competition scoring is configured.</p>
            </>
          ) : regional.leader.kind === "single" ? (
            <>
              <p className="leader-name">{regional.leader.standing.label.split(",")[0]}</p>
              <p className="leader-sub">Leading across all regions</p>
            </>
          ) : regional.leader.kind === "tied" ? (
            <>
              <p className="leader-name">Tied</p>
              <p className="leader-sub">{regional.leader.standings.map((s) => s.label).join(" · ")}</p>
            </>
          ) : (
            <>
              <p className="leader-name is-pending">No points recorded yet</p>
              <p className="leader-sub">The leader appears once the first points are awarded.</p>
            </>
          )}
        </div>
        {!regional.pending && regional.leader.kind !== "none" && (
          <dl className="leader-stats">
            <div>
              <dt>{regional.metric === "average_points" ? "Average Points" : "Total Points"}</dt>
              <dd>{fmt(regional.leader.kind === "single" ? regional.leader.standing.value : regional.leader.standings[0].value)}</dd>
            </div>
            <div>
              <dt>Lead over 2nd</dt>
              <dd>{regional.leader.kind === "single" && regional.leader.leadOverSecond !== null ? `+${fmt(regional.leader.leadOverSecond)}` : "—"}</dd>
            </div>
          </dl>
        )}
      </section>

      <div className="boards">
        {/* ───────── Regional standings ───────── */}
        <section className="panel panel-pad" aria-labelledby="regional-title">
          <div className="board-head">
            <h2 id="regional-title" className="panel-title"><IconBars size={26} /> Regional Standings</h2>
          </div>
          {regional.pending ? (
            <>
              <p className="pending-note">Scoring configuration pending — no points are shown until the competition scoring is finalised.</p>
              <ol className="standings">
                {regional.regions.map((r) => (
                  <li key={r.regionId} className={r.regionId === user.regionId ? "is-mine" : ""}>
                    <span className="rank is-blank" aria-hidden>—</span>
                    <span className="who">
                      <strong>{r.label}</strong>
                      <small>{r.participants} registered {r.participants === 1 ? "investigator" : "investigators"}</small>
                    </span>
                    <span className="val faint">Pending</span>
                  </li>
                ))}
              </ol>
            </>
          ) : (
            <ol className="standings">
              {regional.standings.map((s) => {
                const max = regional.standings[0]?.value || 0;
                return (
                  <li key={s.regionId} className={`${s.rank === 1 && s.value > 0 ? "is-first" : ""} ${s.regionId === user.regionId ? "is-mine" : ""}`}>
                    <span className={`rank r${s.rank}`}>{s.rank}</span>
                    <span className="who">
                      <strong>{s.label}</strong>
                      <span className="bar" aria-hidden><span style={{ width: `${max > 0 ? (s.value / max) * 100 : 0}%` }} /></span>
                    </span>
                    <span className="val">{fmt(s.value)}</span>
                  </li>
                );
              })}
            </ol>
          )}
          {!regional.pending && (
            <p className="board-foot faint">Measured by {regional.metric === "average_points" ? "average points per registered investigator" : "total points"}.</p>
          )}
        </section>

        {/* ───────── Individual leaderboard ───────── */}
        <section className="panel panel-pad" aria-labelledby="individual-title">
          <div className="board-head">
            <h2 id="individual-title" className="panel-title"><IconUser size={26} /> Individual Leaderboard</h2>
            <div className="segmented" role="group" aria-label="Leaderboard scope">
              <Link href="/leaderboards" aria-current={scope === "region" ? "page" : undefined} scroll={false}>My Region</Link>
              <Link href="/leaderboards?scope=global" aria-current={scope === "global" ? "page" : undefined} scroll={false}>Global</Link>
            </div>
          </div>
          <p className="board-sub">{scope === "region" ? `${user.regionLabel} — Top Investigators` : "All offices — Top Investigators"}</p>
          {individual.pending ? (
            <div className="empty">
              <IconTrophy size={30} />
              <h3>Scoring configuration pending</h3>
              <p>Individual rankings will appear once the competition scoring has been finalised. No points have been awarded yet.</p>
            </div>
          ) : rows.length === 0 ? (
            <p className="muted">No investigators are ranked yet.</p>
          ) : (
            <>
              <table className="lb-table">
                <thead>
                  <tr>
                    <th scope="col" className="num">#</th>
                    <th scope="col">Investigator</th>
                    {scope === "global" && <th scope="col">Office</th>}
                    <th scope="col" className="pts">Points</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((r) => <Row key={r.profileId} r={r} global={scope === "global"} />)}
                </tbody>
                {me && !meOnPage && (
                  <tbody className="your-position">
                    <tr className="sep"><td colSpan={scope === "global" ? 4 : 3}>Your Position</td></tr>
                    <Row r={me} global={scope === "global"} />
                  </tbody>
                )}
              </table>
              {pageCount > 1 && (
                <nav className="pager" aria-label="Leaderboard pages">
                  {page > 1 ? <Link href={href({ page: page - 1 })} scroll={false} className="btn btn-sm">Previous</Link> : <span />}
                  <span className="faint">Page {page} of {pageCount}</span>
                  <span style={{ display: "flex", gap: ".4rem" }}>
                    {me && !meOnPage && <Link href={href({ page: "me" })} scroll={false} className="btn btn-sm">Jump to me</Link>}
                    {page < pageCount && <Link href={href({ page: page + 1 })} scroll={false} className="btn btn-sm">Next</Link>}
                  </span>
                </nav>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function Row({ r, global }: { r: LeaderRow; global: boolean }) {
  return (
    <tr className={r.isMe ? "is-me" : ""} aria-current={r.isMe ? "true" : undefined}>
      <td className="num">
        {r.rank <= 3 && r.points > 0 && <IconCrown size={18} className={`crown c${r.rank}`} />}
        <span>{r.rank}</span>
      </td>
      <td>
        {r.displayName}
        {r.isMe && <span className="you"> (you)</span>}
      </td>
      {global && <td className="muted">{r.regionLabel}</td>}
      <td className="pts">
        {fmt(r.points)}
        {r.bonusPoints > 0 && <span className="faint lb-bonus"> incl. {fmt(r.bonusPoints)} bonus</span>}
      </td>
    </tr>
  );
}

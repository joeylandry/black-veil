import Link from "next/link";
import { notFound } from "next/navigation";
import { asc } from "drizzle-orm";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { AdminHeader, Flash } from "@/components/admin/flash";
import { regions } from "@/lib/db/schema";
import { TRACKS, trackLabel } from "@/lib/tracks";
import { getParticipant, listStagesWithActivities } from "@/server/admin";
import { asGameMaster } from "@/server/gm";
import { changeRegionAction, changeTrackAction, setGameMasterAction, setParticipantStatusAction, signOutEverywhereAction, toggleCompletionAction } from "../../actions";

export const metadata = { title: "Participant" };

export default async function ParticipantDetail({ params, searchParams }: PageProps<"/admin/participants/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const data = await asGameMaster(async (tx, gm) => ({
    detail: await getParticipant(tx, id),
    regionRows: await tx.select().from(regions).orderBy(asc(regions.sortOrder)),
    stages: await listStagesWithActivities(tx),
    me: gm.id,
  }));
  if (!data.detail) notFound();
  const { profile: p, isGameMaster, completions, code } = data.detail;
  const done = new Map(completions.map((c) => [c.activityId, c]));
  const fmt = (d: Date | null) => (d ? d.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }) : "—");
  const regionLabel = data.regionRows.find((r) => r.id === p.regionId)?.label;

  return (
    <div className="content admin">
      <AdminHeader title={p.fullName} lede={p.email}>
        <Link href="/admin/participants" className="btn btn-sm">All participants</Link>
      </AdminHeader>
      <Flash params={sp} />
      <div className="admin-two" key={p.id}>
        <section className="panel panel-pad">
          <h2 className="panel-title">Profile</h2>
          <dl className="kv" style={{ marginTop: "1rem" }}>
            <dt>Office</dt><dd>{regionLabel ?? "—"}</dd>
            <dt>Track</dt><dd>{trackLabel(p.track) ?? "—"}</dd>
            <dt>Status</dt><dd><span className={`chip ${p.status === "active" ? "chip-green" : p.status === "disabled" ? "chip-red" : ""}`}>{p.status}</span></dd>
            <dt>Role</dt><dd>{isGameMaster ? "Game Master" : "Participant"}</dd>
            <dt>Access code</dt><dd>{code ? `${code.hint}${code.label ? ` (${code.label})` : ""}` : "—"}</dd>
            <dt>Registered</dt><dd>{fmt(p.createdAt)}</dd>
            <dt>Verified</dt><dd>{fmt(p.verifiedAt)}</dd>
            <dt>Last sign-in</dt><dd>{fmt(p.lastSignInAt)}</dd>
          </dl>
          <p className="faint" style={{ fontSize: ".88rem", marginTop: "1.2rem" }}>Case folders, notes and timelines are private to the participant and are not visible here.</p>
        </section>
        <section className="panel panel-pad stack">
          <h2 className="panel-title">Office assignment</h2>
          <form action={changeRegionAction} className="stack">
            <input type="hidden" name="id" value={p.id} />
            <label className="field">
              <span className="field-label">Office</span>
              <select name="regionId" className="input select" defaultValue={p.regionId ?? ""} required>
                <option value="" disabled>Choose an office</option>
                {data.regionRows.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
              </select>
            </label>
            <div>
              <ConfirmSubmit label="Change office" title="Change this participant's office?" body="They will immediately see the evidence released to the new office, and their points count toward the new office. This is recorded in the audit log." reason confirmLabel="Change office" />
            </div>
          </form>
          {!isGameMaster && (
            <>
              <h2 className="panel-title" style={{ marginTop: "1rem" }}>Track</h2>
              <form action={changeTrackAction} className="stack">
                <input type="hidden" name="id" value={p.id} />
                <label className="field">
                  <span className="field-label">Track</span>
                  <select name="track" className="input select" defaultValue={p.track ?? ""} required>
                    <option value="" disabled>Choose a track</option>
                    {TRACKS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                  </select>
                </label>
                <div>
                  <ConfirmSubmit label="Change track" title="Change this participant's track?" body="Restorations IV–VII will count the new track's simulation toward their progress and evidence releases. Completions already recorded are kept. This is recorded in the audit log." reason confirmLabel="Change track" />
                </div>
              </form>
            </>
          )}
          <h2 className="panel-title" style={{ marginTop: "1rem" }}>Account</h2>
          <div className="btn-row">
            <form action={setParticipantStatusAction}>
              <input type="hidden" name="id" value={p.id} />
              {p.status === "disabled" ? (
                <ConfirmSubmit label="Re-enable" name="status" value="active" title="Re-enable this account?" body="The participant will be able to sign in again." confirmLabel="Re-enable" />
              ) : (
                <ConfirmSubmit label="Disable account" name="status" value="disabled" danger title="Disable this account?" body="The participant is signed out and cannot sign in. Their private workspace is kept." confirmLabel="Disable" />
              )}
            </form>
            <form action={signOutEverywhereAction}>
              <input type="hidden" name="id" value={p.id} />
              <ConfirmSubmit label="Sign out everywhere" title="Sign out all sessions?" body="Every browser this participant is signed in on is signed out." confirmLabel="Sign out" />
            </form>
            {p.id !== data.me && (
              <form action={setGameMasterAction}>
                <input type="hidden" name="id" value={p.id} />
                <ConfirmSubmit
                  label={isGameMaster ? "Remove Game Master" : "Make Game Master"}
                  name="grant"
                  value={isGameMaster ? "false" : "true"}
                  danger={isGameMaster}
                  title={isGameMaster ? "Remove the Game Master role?" : "Grant the Game Master role?"}
                  body={isGameMaster ? "They lose access to this console." : "Game Masters can manage participants, evidence and releases, and are excluded from leaderboards. They cannot read private workspaces."}
                  confirmLabel="Confirm"
                />
              </form>
            )}
          </div>
        </section>
      </div>

      <section className="panel panel-pad">
        <h2 className="panel-title">Restoration completions</h2>
        <p className="muted" style={{ marginTop: ".3rem" }}>Completions drive evidence release thresholds and, once scoring is active, activity points.</p>
        {data.stages.every((s) => s.activities.length === 0) ? (
          <p className="faint">No restoration activities have been created yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th scope="col">Stage</th><th scope="col">Activity</th><th scope="col">Status</th><th scope="col" /></tr></thead>
              <tbody>
                {data.stages.flatMap((s) =>
                  s.activities.map((a) => {
                    const c = done.get(a.id);
                    return (
                      <tr key={a.id}>
                        <td className="muted">{s.title}</td>
                        <td>{a.title}{!a.isRequired && <span className="faint"> (optional)</span>}</td>
                        <td>{c ? <span className="chip chip-green">Complete · {c.source.replace("_", " ")}</span> : <span className="faint">Not complete</span>}</td>
                        <td className="cell-actions">
                          <form action={toggleCompletionAction}>
                            <input type="hidden" name="profileId" value={p.id} />
                            <input type="hidden" name="activityId" value={a.id} />
                            <input type="hidden" name="complete" value={c ? "false" : "true"} />
                            {c ? (
                              <ConfirmSubmit label="Remove" danger title="Remove this completion?" body="This may change release progress and points." confirmLabel="Remove" />
                            ) : (
                              <button className="btn btn-sm" type="submit">Record completion</button>
                            )}
                          </form>
                        </td>
                      </tr>
                    );
                  }),
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

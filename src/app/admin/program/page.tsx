import Link from "next/link";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { AdminHeader, Flash } from "@/components/admin/flash";
import { TRACKS, trackLabel } from "@/lib/tracks";
import { listStagesWithActivities } from "@/server/admin";
import { asGameMaster } from "@/server/gm";
import { bulkCompletionsAction, createActivityAction, deleteActivityAction, updateActivityAction, updateStageAction } from "../actions";

export const metadata = { title: "Restoration Stages" };

type Activity = Awaited<ReturnType<typeof listStagesWithActivities>>[number]["activities"][number];

function ActivityFields({ a }: { a?: Activity }) {
  return (
    <>
      <div className="form-grid">
        <label className="field span-2">
          <span className="field-label">Title</span>
          <input className="input" name="title" required maxLength={160} defaultValue={a?.title} />
        </label>
        <label className="field span-2">
          <span className="field-label">Launch URL</span>
          <input className="input" name="launchUrl" type="url" placeholder="https://… (Neueda/course link)" defaultValue={a?.launchUrl ?? ""} />
        </label>
        <label className="field">
          <span className="field-label">Points</span>
          <input className="input" name="points" type="number" step="0.01" placeholder="Pending" defaultValue={a?.points ?? ""} />
        </label>
        <label className="field">
          <span className="field-label">Order</span>
          <input className="input" name="sortOrder" type="number" defaultValue={a?.sortOrder ?? 0} />
        </label>
        <label className="field">
          <span className="field-label">Content</span>
          <select className="input select" name="contentStatus" defaultValue={a?.contentStatus ?? "pending"}>
            <option value="pending">Pending</option>
            <option value="ready">Ready</option>
          </select>
        </label>
        <label className="field">
          <span className="field-label">Track</span>
          <select className="input select" name="track" defaultValue={a?.track ?? ""}>
            <option value="">Both tracks</option>
            {TRACKS.map((t) => <option key={t.id} value={t.id}>{t.label} only</option>)}
          </select>
        </label>
        <label className="check" style={{ alignSelf: "end", paddingBottom: ".7rem" }}>
          <input type="checkbox" name="isRequired" defaultChecked={a ? a.isRequired : true} /> Required for release
        </label>
        <label className="field span-4">
          <span className="field-label">Description</span>
          <textarea className="input textarea" name="description" style={{ minHeight: 70 }} defaultValue={a?.description ?? ""} />
        </label>
      </div>
    </>
  );
}

export default async function ProgramPage({ searchParams }: PageProps<"/admin/program">) {
  const params = await searchParams;
  const stages = await asGameMaster((tx) => listStagesWithActivities(tx));
  const selected = stages.find((s) => s.id === params.stage) ?? stages.find((s) => s.status === "active") ?? stages[0];
  const back = `/admin/program?stage=${selected?.id ?? ""}`;
  const allActivities = stages.flatMap((s) => s.activities.map((a) => ({ ...a, stageTitle: s.title })));

  return (
    <div className="content admin">
      <AdminHeader title="Restoration Stages" lede="The eight restoration stages and their activities. Built-in simulations are kept in step with their content automatically; set a stage Active to open it, Closed to make it read-only. Completion and review of simulation work are under Simulations." />
      <Flash params={params} />
      <div className="admin-side">
        <nav className="panel stage-nav" aria-label="Stages">
          {stages.map((s) => (
            <Link key={s.id} href={`/admin/program?stage=${s.id}`} aria-current={s.id === selected?.id ? "page" : undefined}>
              <span>{s.title}</span>
              <span className={`chip ${s.status === "active" ? "chip-green" : s.status === "closed" ? "" : "chip-dim"}`}>{s.status}</span>
            </Link>
          ))}
        </nav>
        {selected && (
          // Keyed by stage so every field (checkboxes included) resets when the Game Master switches stage.
          <div className="stack" key={selected.id}>
            <section className="panel panel-pad">
              <h2 className="panel-title">{selected.title}</h2>
              <form action={updateStageAction} className="stack" style={{ marginTop: "1rem" }}>
                <input type="hidden" name="id" value={selected.id} />
                <div className="form-grid">
                  <label className="field span-2">
                    <span className="field-label">Participant-facing title</span>
                    <input className="input" name="title" required maxLength={120} defaultValue={selected.title} />
                  </label>
                  <label className="field span-2">
                    <span className="field-label">Internal label (Game Masters only)</span>
                    <input className="input" name="internalLabel" maxLength={200} defaultValue={selected.internalLabel ?? ""} />
                  </label>
                  <label className="field">
                    <span className="field-label">Starts</span>
                    <input className="input" name="scheduledStart" type="date" defaultValue={selected.scheduledStart ?? ""} />
                  </label>
                  <label className="field">
                    <span className="field-label">Ends</span>
                    <input className="input" name="scheduledEnd" type="date" defaultValue={selected.scheduledEnd ?? ""} />
                  </label>
                  <label className="field">
                    <span className="field-label">Status</span>
                    <select className="input select" name="status" defaultValue={selected.status}>
                      <option value="queued">Queued</option>
                      <option value="active">Active (open to participants)</option>
                      <option value="closed">Closed</option>
                    </select>
                  </label>
                  <label className="field">
                    <span className="field-label">Content</span>
                    <select className="input select" name="contentStatus" defaultValue={selected.contentStatus}>
                      <option value="pending">Pending</option>
                      <option value="ready">Ready</option>
                    </select>
                  </label>
                  <label className="check span-4">
                    <input type="checkbox" name="trackSplit" defaultChecked={selected.trackSplit} /> Separate simulation for each track (participants see a Software Engineer tab and a Systems Analyst tab)
                  </label>
                  <label className="field span-4">
                    <span className="field-label">Participant-facing description</span>
                    <textarea className="input textarea" name="description" style={{ minHeight: 80 }} defaultValue={selected.description ?? ""} />
                  </label>
                </div>
                <div><button className="btn btn-primary" type="submit">Save stage</button></div>
              </form>
            </section>

            <section className="panel panel-pad stack">
              <h2 className="panel-title">Activities</h2>
              {selected.activities.length === 0 && <p className="faint" style={{ margin: 0 }}>No activities yet.</p>}
              {selected.activities.map((a) => (
                <details key={a.id} className="sub-panel">
                  <summary>
                    <strong>{a.title}</strong>
                    <span className="faint">{trackLabel(a.track) ?? "Both tracks"} · {a.isRequired ? "Required" : "Optional"} · {a.points == null ? "points pending" : `${a.points} pts`} · {a.completions} completion{a.completions === 1 ? "" : "s"}</span>
                  </summary>
                  <form action={updateActivityAction} className="stack">
                    <input type="hidden" name="id" value={a.id} />
                    <input type="hidden" name="back" value={back} />
                    <ActivityFields a={a} />
                    <div className="btn-row">
                      <button className="btn btn-primary btn-sm" type="submit">Save activity</button>
                    </div>
                  </form>
                  <form action={deleteActivityAction} style={{ marginTop: ".6rem" }}>
                    <input type="hidden" name="id" value={a.id} />
                    <input type="hidden" name="back" value={back} />
                    <ConfirmSubmit label="Delete activity" danger title={`Delete “${a.title}”?`} body="Its recorded completions and activity points are deleted too." confirmLabel="Delete" />
                  </form>
                </details>
              ))}
              <details className="sub-panel" open={selected.activities.length === 0}>
                <summary><strong>Add an activity</strong></summary>
                <form action={createActivityAction} className="stack">
                  <input type="hidden" name="stageId" value={selected.id} />
                  <ActivityFields />
                  <div><button className="btn btn-primary btn-sm" type="submit">Add activity</button></div>
                </form>
              </details>
            </section>
          </div>
        )}
      </div>

      <section className="panel panel-pad stack">
        <h2 className="panel-title">Record completions in bulk</h2>
        <p className="muted" style={{ margin: 0 }}>Paste participant email addresses (one per line, or separated by commas) to record that they completed an activity. Unknown or inactive emails are listed after saving.</p>
        {allActivities.length === 0 ? (
          <p className="faint" style={{ margin: 0 }}>Create an activity first.</p>
        ) : (
          <form action={bulkCompletionsAction} className="stack">
            <label className="field">
              <span className="field-label">Activity</span>
              <select className="input select" name="activityId" required>
                {allActivities.map((a) => <option key={a.id} value={a.id}>{a.stageTitle} — {a.title}</option>)}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Emails</span>
              <textarea className="input textarea" name="emails" required style={{ minHeight: 100 }} />
            </label>
            <div><ConfirmSubmit label="Record completions" title="Record these completions?" body="Release progress and (if scoring is active) points update immediately." confirmLabel="Record" /></div>
          </form>
        )}
      </section>
    </div>
  );
}

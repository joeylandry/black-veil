import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { AdminHeader, Flash } from "@/components/admin/flash";
import { listAdjustments, listScoreConfigs } from "@/server/admin";
import { asGameMaster } from "@/server/gm";
import { addAdjustmentAction, createScoreConfigAction, scoreConfigOpAction, setBonusPctAction } from "../actions";

export const metadata = { title: "Scoring" };

export default async function ScoringPage({ searchParams }: PageProps<"/admin/scoring">) {
  const params = await searchParams;
  const data = await asGameMaster(async (tx) => {
    const configs = await listScoreConfigs(tx);
    const active = configs.find((c) => c.c.status === "active") ?? null;
    return { configs, active, adjustments: active ? await listAdjustments(tx, active.c.id) : [] };
  });

  return (
    <div className="content admin">
      <AdminHeader title="Scoring" lede="Nothing is shown on the leaderboards until a configuration is activated. A simulation earns its activity point value (Restoration Stages) multiplied by the share of marks earned — never by speed. Optional secondary-track simulations earn the bonus percentage below, recorded separately. Adjustments are recorded here." />
      <Flash params={params} />
      <section className="panel panel-pad stack">
        <h2 className="panel-title">Configurations</h2>
        {data.configs.length === 0 && <p className="faint" style={{ margin: 0 }}>No scoring configuration exists. Leaderboards show “Scoring configuration pending”.</p>}
        {data.configs.length > 0 && (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th scope="col">Name</th><th scope="col">Regional measure</th><th scope="col">Secondary bonus</th><th scope="col">Status</th><th scope="col" className="num">Events</th><th scope="col">Actions</th></tr></thead>
              <tbody>
                {data.configs.map(({ c, events }) => (
                  <tr key={c.id}>
                    <td>{c.name}{c.notes && <div className="faint" style={{ fontSize: ".85rem" }}>{c.notes}</div>}</td>
                    <td className="muted">{c.regionalMetric === "total_points" ? "Total points" : "Average points per participant"}</td>
                    <td>
                      {c.status === "retired" ? (
                        <span className="muted">{Number(c.secondaryBonusPct)}%</span>
                      ) : (
                        <form action={setBonusPctAction} className="btn-row">
                          <input type="hidden" name="id" value={c.id} />
                          <input className="input" style={{ width: "5.5rem" }} type="number" name="pct" min={0} max={100} step={1} defaultValue={Number(c.secondaryBonusPct)} aria-label={`Secondary bonus percentage for ${c.name}`} />
                          <button className="btn btn-xs" type="submit">Set</button>
                        </form>
                      )}
                    </td>
                    <td><span className={`chip ${c.status === "active" ? "chip-green" : c.status === "retired" ? "chip-dim" : ""}`}>{c.status}</span></td>
                    <td className="num">{Number(events)}</td>
                    <td>
                      <form action={scoreConfigOpAction} className="btn-row">
                        <input type="hidden" name="id" value={c.id} />
                        {c.status === "draft" && <ConfirmSubmit label="Activate" name="op" value="activate" title={`Activate “${c.name}”?`} body="Leaderboards switch to this configuration immediately and become visible to participants. Any active configuration is retired. Activity points are calculated from recorded completions." confirmLabel="Activate" />}
                        {c.status === "active" && <ConfirmSubmit label="Recalculate" name="op" value="recalculate" title="Recalculate activity points?" body="Activity events are rebuilt from recorded completions and current activity point values. Adjustments are kept." confirmLabel="Recalculate" />}
                        {c.status !== "retired" && <ConfirmSubmit label="Retire" name="op" value="retire" danger title={`Retire “${c.name}”?`} body={c.status === "active" ? "Leaderboards return to “Scoring configuration pending” until another configuration is activated." : "It can no longer be activated."} confirmLabel="Retire" />}
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <details className="sub-panel" open={data.configs.length === 0}>
          <summary><strong>New configuration</strong></summary>
          <form action={createScoreConfigAction} className="stack">
            <div className="form-grid">
              <label className="field span-2">
                <span className="field-label">Name</span>
                <input className="input" name="name" required maxLength={120} />
              </label>
              <label className="field span-2">
                <span className="field-label">Regional standings measured by</span>
                <select className="input select" name="regionalMetric" required defaultValue="">
                  <option value="" disabled>Choose (approved rule required)</option>
                  <option value="total_points">Total points of the office</option>
                  <option value="average_points">Average points per registered participant</option>
                </select>
              </label>
              <label className="field">
                <span className="field-label">Secondary-track bonus (%)</span>
                <input className="input" type="number" name="secondaryBonusPct" min={0} max={100} step={1} defaultValue={50} />
              </label>
              <label className="field span-4">
                <span className="field-label">Notes (source of approval)</span>
                <textarea className="input textarea" name="notes" style={{ minHeight: 70 }} />
              </label>
            </div>
            <div><button className="btn btn-primary btn-sm" type="submit">Create draft</button></div>
          </form>
        </details>
      </section>

      {data.active && (
        <section className="panel panel-pad stack">
          <h2 className="panel-title">Adjustments — {data.active.c.name}</h2>
          <form action={addAdjustmentAction} className="stack">
            <input type="hidden" name="configId" value={data.active.c.id} />
            <div className="form-grid">
              <label className="field span-2">
                <span className="field-label">Participant email</span>
                <input className="input" type="email" name="email" required />
              </label>
              <label className="field">
                <span className="field-label">Points (+/−)</span>
                <input className="input" type="number" step="0.01" name="points" required />
              </label>
              <label className="field span-4">
                <span className="field-label">Reason</span>
                <input className="input" name="reason" required maxLength={300} />
              </label>
            </div>
            <div><ConfirmSubmit label="Record adjustment" title="Record this adjustment?" body="It changes the participant's and their office's standing immediately." confirmLabel="Record" /></div>
          </form>
          {data.adjustments.length > 0 && (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th scope="col">Participant</th><th scope="col" className="num">Points</th><th scope="col">Reason</th><th scope="col">When</th></tr></thead>
                <tbody>
                  {data.adjustments.map((a) => (
                    <tr key={a.id}><td>{a.name} <span className="faint">{a.email}</span></td><td className="num">{a.points}</td><td className="muted">{a.reason}</td><td className="faint">{a.createdAt.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

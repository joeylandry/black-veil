import { AdminHeader, Flash } from "@/components/admin/flash";
import { getFinaleAdmin } from "@/server/finale";
import { asGameMaster } from "@/server/gm";
import { markFinaleAction, updateFinaleAction } from "../actions";
import { FinaleEditor } from "./finale-editor";

export const metadata = { title: "Finale" };

export default async function FinalePage({ searchParams }: PageProps<"/admin/finale">) {
  const params = await searchParams;
  const f = await asGameMaster((tx) => getFinaleAdmin(tx));
  const locked = f.submissions.length ? f.settings.questions.map((q) => q.id) : [];
  const toMark = f.submissions.filter(({ s }) => Object.values(s.marks).some((m) => m === null)).length;

  return (
    <div className="content admin">
      <AdminHeader
        title="Final Investigation"
        lede="The program's last week is story and gameplay only: no technical assignment. Write the introduction, questions and reveal here from established canon — nothing is pre-filled, and nothing reaches participants until you open it. Answers are submitted once; points never depend on speed and reach the leaderboards only when you reveal."
      />
      <Flash params={params} />
      <section className="panel panel-pad stack">
        <FinaleEditor status={f.status} notes={f.notes ?? ""} settings={f.settings} locked={locked} action={updateFinaleAction} />
      </section>

      <section className="panel panel-pad stack" aria-labelledby="answers">
        <h2 className="panel-title" id="answers">
          Answers ({f.submissions.length}) {toMark > 0 && <span className="chip chip-gold">{toMark} to mark</span>}
        </h2>
        {f.submissions.length === 0 && <p className="faint">No answers submitted.</p>}
        {f.submissions.map(({ s, name, email, regionId }) => (
          <details key={s.profileId} className="sim-card">
            <summary>
              <strong>{name}</strong> <span className="faint">· {email} · {regionId ?? "—"} · {Number(s.points)} points{Object.values(s.marks).some((m) => m === null) ? " · needs marking" : ""}</span>
            </summary>
            <form action={markFinaleAction} className="stack">
              <input type="hidden" name="profileId" value={s.profileId} />
              {f.settings.questions.map((q) => (
                <div key={q.id} className="form-grid">
                  <div className="field span-4">
                    <span className="field-label">{q.id} · {q.prompt.slice(0, 160)}</span>
                    <p style={{ whiteSpace: "pre-wrap", margin: 0 }}>{s.answers[q.id] || <span className="faint">(no answer)</span>}</p>
                  </div>
                  <label className="field">
                    <span className="field-label">Mark (0–{q.points})</span>
                    <input className="input" type="number" name={`mark:${q.id}`} min={0} max={q.points} step={0.5} defaultValue={s.marks[q.id] ?? ""} />
                  </label>
                </div>
              ))}
              <div><button className="btn btn-sm btn-primary" type="submit">Save marks</button></div>
            </form>
          </details>
        ))}
      </section>
    </div>
  );
}

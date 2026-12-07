import { AdminHeader, Flash } from "@/components/admin/flash";
import { getSettings } from "@/server/admin";
import { asGameMaster } from "@/server/gm";
import { updateFinaleAction } from "../actions";

export const metadata = { title: "Finale" };

export default async function FinalePage({ searchParams }: PageProps<"/admin/finale">) {
  const params = await searchParams;
  const { finale } = await asGameMaster((tx) => getSettings(tx));
  return (
    <div className="content admin">
      <AdminHeader title="Finale" lede="The Final Investigation is not built yet and is not shown to participants. Its format, submission rules and scoring are awaiting approval." />
      <Flash params={params} />
      <section className="panel panel-pad stack">
        <dl className="kv">
          <dt>Status</dt>
          <dd>{finale?.status === "draft" ? "Planning notes recorded" : "Not configured"}</dd>
          <dt>Participant view</dt>
          <dd>Hidden — no navigation item, no route</dd>
        </dl>
        <form action={updateFinaleAction} className="stack">
          <label className="field">
            <span className="field-label">Planning notes (Game Masters only)</span>
            <textarea className="input textarea" name="notes" style={{ minHeight: 160 }} defaultValue={finale?.notes ?? ""} />
          </label>
          <div><button className="btn btn-primary" type="submit">Save notes</button></div>
        </form>
      </section>
    </div>
  );
}

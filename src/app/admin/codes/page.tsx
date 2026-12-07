import { asc } from "drizzle-orm";
import { CreateCodeForm, RotateCodeForm } from "@/components/admin/code-form";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { AdminHeader, Flash } from "@/components/admin/flash";
import { regions } from "@/lib/db/schema";
import { listCodes } from "@/server/admin";
import { asGameMaster } from "@/server/gm";
import { createCodeAction, rotateCodeAction, setCodeStatusAction } from "../actions";

export const metadata = { title: "Access Codes" };

export default async function CodesPage({ searchParams }: PageProps<"/admin/codes">) {
  const params = await searchParams;
  const { codes, regionRows } = await asGameMaster(async (tx) => ({
    codes: await listCodes(tx),
    regionRows: await tx.select().from(regions).orderBy(asc(regions.sortOrder)),
  }));
  const label = new Map(regionRows.map((r) => [r.id, r.label]));

  return (
    <div className="content admin">
      <AdminHeader title="Access Codes" lede="Regional codes assign new registrants to their office. Codes are stored only as keyed hashes; a new code is shown once." />
      <Flash params={params} />
      <section className="panel panel-pad stack">
        <h2 className="panel-title">Create a code</h2>
        <CreateCodeForm regions={regionRows.map((r) => ({ id: r.id, label: r.label }))} action={createCodeAction} />
      </section>
      <section className="panel">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Office</th>
                <th scope="col">Code</th>
                <th scope="col">Label</th>
                <th scope="col">Status</th>
                <th scope="col" className="num">Registrations</th>
                <th scope="col">Created</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {codes.map((c) => (
                <tr key={c.id}>
                  <td>{label.get(c.regionId)}</td>
                  <td><code>{c.hint}</code></td>
                  <td className="muted">{c.label ?? "—"}</td>
                  <td><span className={`chip ${c.status === "active" ? "chip-green" : c.status === "revoked" ? "chip-red" : ""}`}>{c.status}</span></td>
                  <td className="num">{Number(c.registrations)}</td>
                  <td className="faint">{c.createdAt.toLocaleDateString("en-US", { dateStyle: "medium" })}</td>
                  <td>
                    {c.status !== "revoked" && (
                      <div className="btn-row">
                        {c.status === "active" && <RotateCodeForm id={c.id} action={rotateCodeAction} />}
                        <form action={setCodeStatusAction}>
                          <input type="hidden" name="id" value={c.id} />
                          {c.status === "active" ? (
                            <ConfirmSubmit label="Deactivate" name="status" value="inactive" title="Deactivate this code?" body="New registrations with this code are refused until it is reactivated. Existing participants are not affected." confirmLabel="Deactivate" />
                          ) : (
                            <button className="btn btn-sm" type="submit" name="status" value="active">Reactivate</button>
                          )}
                        </form>
                        <form action={setCodeStatusAction}>
                          <input type="hidden" name="id" value={c.id} />
                          <ConfirmSubmit label="Revoke" name="status" value="revoked" danger title="Revoke this code permanently?" body="A revoked code can never be used again. Existing participants are not affected." confirmLabel="Revoke" />
                        </form>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {codes.length === 0 && <tr><td colSpan={7} className="faint">No codes yet. Create one per office.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

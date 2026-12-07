import { asc } from "drizzle-orm";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { AdminHeader, Flash } from "@/components/admin/flash";
import { getDb } from "@/lib/db/client";
import { programSettings, regions } from "@/lib/db/schema";
import { asGameMaster } from "@/server/gm";
import { getReleaseProgress } from "@/server/releases";
import { evaluateReleasesAction, setReleaseAction } from "../actions";
import { ReleaseCell } from "./release-cell";

export const metadata = { title: "Regional Releases" };

export default async function ReleasesPage({ searchParams }: PageProps<"/admin/releases">) {
  const params = await searchParams;
  const { regionRows, settings } = await asGameMaster(async (tx) => ({
    regionRows: await tx.select().from(regions).orderBy(asc(regions.sortOrder)),
    settings: (await tx.select().from(programSettings).limit(1))[0],
  }));
  const progress = await getReleaseProgress(await getDb());
  const batchNumbers = [...new Set(progress.map((p) => p.batchNumber))];

  return (
    <div className="content admin">
      <AdminHeader
        title="Regional Releases"
        lede={`A batch is released to an office when its scheduled time passes, or when ${settings?.defaultReleaseThresholdPct ?? 80}% (or the batch's own threshold) of that office's ${settings?.releaseDenominator === "expected_roster" ? "expected roster" : "active registered participants"} have completed every required activity of the linked stage. Releases are permanent unless withheld here.`}
      >
        <form action={evaluateReleasesAction}><button className="btn" type="submit">Check release rules now</button></form>
      </AdminHeader>
      <Flash params={params} />
      <section className="panel">
        <div className="table-wrap">
          <table className="table matrix">
            <thead>
              <tr>
                <th scope="col">Batch</th>
                {regionRows.map((r) => <th key={r.id} scope="col">{r.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {batchNumbers.map((n) => (
                <tr key={n}>
                  <th scope="row">Batch {String(n).padStart(2, "0")}</th>
                  {regionRows.map((r) => {
                    const p = progress.find((x) => x.batchNumber === n && x.regionId === r.id)!;
                    const where = `Batch ${String(n).padStart(2, "0")} · ${r.label}`;
                    return (
                      <td key={r.id}>
                        <ReleaseCell p={p} />
                        <form action={setReleaseAction} className="release-actions">
                          <input type="hidden" name="batchId" value={p.batchId} />
                          <input type="hidden" name="regionId" value={r.id} />
                          {p.status === "withheld" ? (
                            <ConfirmSubmit label="Release" name="op" value="release" reason title={`Release ${where}?`} body="Participants in this office will immediately see every ready document in this batch. Releases are permanent unless withheld again." confirmLabel="Release now" className="btn btn-xs" />
                          ) : (
                            <ConfirmSubmit label="Withhold" name="op" value="withhold" reason danger title={`Withhold ${where}?`} body="Participants in this office lose access to this batch immediately, including copies in their case folders. The release is put on hold so it is not re-released automatically." confirmLabel="Withhold" className="btn btn-xs" />
                          )}
                          {p.status === "withheld" && (
                            p.held ? (
                              <button className="btn btn-xs" type="submit" name="op" value="unhold">Resume auto</button>
                            ) : (
                              <ConfirmSubmit label="Hold" name="op" value="hold" title={`Hold ${where}?`} body="Automatic release (threshold or schedule) is paused for this office until resumed." confirmLabel="Hold" className="btn btn-xs" />
                            )
                          )}
                        </form>
                      </td>
                    );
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

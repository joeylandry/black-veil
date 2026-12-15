import { AdminHeader, Flash } from "@/components/admin/flash";
import { resolveCanon } from "@/content/canon";
import { getSettings } from "@/server/admin";
import { asGameMaster } from "@/server/gm";
import { updateCanonAction, updateSettingsAction } from "../actions";

export const metadata = { title: "Settings" };

export default async function SettingsPage({ searchParams }: PageProps<"/admin/settings">) {
  const params = await searchParams;
  const { settings, regions } = await asGameMaster((tx) => getSettings(tx));
  const canon = resolveCanon(settings?.storyCanon);

  return (
    <div className="content admin">
      <AdminHeader title="Settings" lede="Program-wide settings for release rules and story names." />
      <Flash params={params} />
      <section className="panel panel-pad stack">
        <h2 className="panel-title">Program &amp; release rules</h2>
        <form action={updateSettingsAction} className="stack">
          <div className="form-grid">
            <label className="field span-2">
              <span className="field-label">Program name</span>
              <input className="input" name="programName" defaultValue={settings?.programName} maxLength={120} />
            </label>
            <label className="field">
              <span className="field-label">Program start</span>
              <input className="input" type="date" name="programStartDate" defaultValue={settings?.programStartDate ?? ""} />
            </label>
            <label className="field">
              <span className="field-label">Default release threshold %</span>
              <input className="input" type="number" name="defaultReleaseThresholdPct" min={1} max={100} step="0.1" required defaultValue={settings?.defaultReleaseThresholdPct ?? 80} />
            </label>
            <label className="field span-4">
              <span className="field-label">Threshold denominator</span>
              <select className="input select" name="releaseDenominator" defaultValue={settings?.releaseDenominator}>
                <option value="active_registered">Active registered participants in the office (changes as people register)</option>
                <option value="expected_roster">Expected roster size per office (set below; no automatic release while unset)</option>
              </select>
            </label>
            {regions.map((r) => (
              <label key={r.id} className="field">
                <span className="field-label">Expected — {r.label}</span>
                <input className="input" type="number" min={0} step={1} name={`expected:${r.id}`} defaultValue={r.expectedParticipants ?? ""} placeholder="Not set" />
              </label>
            ))}
          </div>
          <div><button className="btn btn-primary" type="submit">Save settings</button></div>
        </form>
      </section>

      <section className="panel panel-pad stack">
        <h2 className="panel-title">Story names</h2>
        <p className="muted" style={{ margin: 0 }}>These names are applied to every document when it is displayed. The family surname is not approved yet; keep the placeholder until it is. Do not use “Ainsworth” or “Archer”.</p>
        <form action={updateCanonAction} className="stack">
          <div className="form-grid">
            <label className="field">
              <span className="field-label">Victim first name</span>
              <input className="input" name="victimFirstName" required defaultValue={canon.victimFirstName} />
            </label>
            <label className="field">
              <span className="field-label">Family surname</span>
              <input className="input" name="familySurname" required defaultValue={canon.familySurname} />
            </label>
            <label className="field">
              <span className="field-label">Wife&apos;s first name</span>
              <input className="input" name="wifeFirstName" required defaultValue={canon.wifeFirstName} />
            </label>
            <label className="check" style={{ alignSelf: "end", paddingBottom: ".7rem" }}>
              <input type="checkbox" name="surnameApproved" defaultChecked={canon.surnameApproved} /> Surname approved by owner
            </label>
            <label className="field span-2">
              <span className="field-label">The Industrialist (full name)</span>
              <input className="input" name="industrialistName" required defaultValue={canon.industrialistName} />
            </label>
            <label className="field span-4">
              <span className="field-label">Review notes</span>
              <textarea className="input textarea" name="reviewNotes" style={{ minHeight: 70 }} defaultValue={canon.reviewNotes ?? ""} />
            </label>
          </div>
          <div><button className="btn btn-primary" type="submit">Save story names</button></div>
        </form>
      </section>
    </div>
  );
}

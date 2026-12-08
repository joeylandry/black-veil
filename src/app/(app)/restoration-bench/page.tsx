import type { Metadata } from "next";
import { IconCheckCircle } from "@/components/icons";
import { Pipeline } from "@/components/pipeline";
import { RestorationAction } from "@/components/restoration-action";
import { statusTone } from "@/components/stage-icon";
import { requireParticipant } from "@/lib/auth/current-user";
import { asParticipant } from "@/server/participant";
import { getStagesForParticipant } from "@/server/program";

export const metadata: Metadata = { title: "Restoration Bench" };

export default async function RestorationBenchPage({ searchParams }: PageProps<"/restoration-bench">) {
  const user = await requireParticipant();
  const { stage: stageParam } = await searchParams;
  const stages = await asParticipant(user, (tx) => getStagesForParticipant(tx, user.id));
  const selected =
    stages.find((s) => String(s.position) === String(stageParam)) ?? stages.find((s) => s.isCurrent) ?? stages[0];

  return (
    <div className="content">
      <header className="banner">
        <div>
          <h1 className="page-title">Restoration Bench</h1>
          <p className="page-lede">Restore the digital archive through a series of technical restorations to recover the records of the 1926 Black Veil investigation.</p>
        </div>
      </header>
      <div className="bench">
        <nav aria-label="Restoration stages">
          <Pipeline stages={stages} selectedId={selected?.id} linkTo={(s) => `/restoration-bench?stage=${s.position}`} />
        </nav>
        {selected && (
          <section className="panel bench-detail" aria-labelledby="detail-title">
            <div className="section-head">
              <p className="eyebrow">{selected.isCurrent ? "Current Restoration" : selected.status === "closed" ? "Completed Restoration" : "Upcoming Restoration"}</p>
              {selected.status === "queued" ? (
                <span className="status tone-blue">Uploading</span>
              ) : (
                <span className={`status tone-${statusTone(selected)}`}>{selected.label}</span>
              )}
            </div>
            <h2 id="detail-title">{selected.title}</h2>
            <p className="desc">{selected.description ?? "Details for this restoration will be published soon."}</p>
            {selected.status !== "queued" && (
              <div className="progress-box">
                <header>
                  <span className="label">Restoration progress</span>
                  <span className={selected.pct !== null ? "gold" : "faint"}>
                    {selected.pct !== null ? `${selected.pct}%` : "Not yet configured"}
                  </span>
                </header>
                <div className="progress is-green" role="progressbar" aria-label="Restoration progress" aria-valuenow={selected.pct ?? 0} aria-valuemin={0} aria-valuemax={100}>
                  <span style={{ width: `${selected.pct ?? 0}%` }} />
                </div>
              </div>
            )}
            {selected.activities.length > 1 && (
              <ul className="activity-list" aria-label="Activities">
                {selected.activities.map((a) => (
                  <li key={a.id}>
                    <IconCheckCircle size={18} className={a.done ? "done" : ""} />
                    {a.title}
                  </li>
                ))}
              </ul>
            )}
            <RestorationAction stage={selected} />
          </section>
        )}
      </div>
    </div>
  );
}

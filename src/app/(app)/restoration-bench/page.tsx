import type { Metadata } from "next";
import { Pipeline } from "@/components/pipeline";
import { StageCard } from "@/components/stage-card";
import { requireParticipant } from "@/lib/auth/current-user";
import { asParticipant } from "@/server/participant";
import { getStagesForParticipant } from "@/server/program";
import { regionProgressForStage } from "@/server/simulations";
import { getDb } from "@/lib/db/client";

export const metadata: Metadata = { title: "Restoration Bench" };

export default async function RestorationBenchPage({ searchParams }: PageProps<"/restoration-bench">) {
  const user = await requireParticipant();
  const { stage: stageParam } = await searchParams;
  const stages = await asParticipant(user, (tx) => getStagesForParticipant(tx, user.id, user.track));
  const selected =
    stages.find((s) => String(s.position) === String(stageParam)) ?? stages.find((s) => s.isCurrent) ?? stages[0];
  // Read with the system connection, after the participant transaction has closed (aggregate counts only).
  const office = selected?.status === "active" && selected.mine === "complete" ? await regionProgressForStage(await getDb(), selected.id, user.regionId) : null;

  return (
    <div className="content content-flush">
      <h1 className="sr-only">Restoration Bench</h1>
      <div className="bench">
        <nav aria-label="Restoration stages">
          <Pipeline stages={stages} selectedId={selected?.id} linkTo={(s) => `/restoration-bench?stage=${s.position}`} />
        </nav>
        {selected && (
          <section className="panel current-card bench-detail" aria-labelledby="detail-title">
            <StageCard
              stage={selected}
              eyebrow={selected.isCurrent ? "Current Restoration" : selected.status === "active" ? "Open Restoration" : selected.status === "closed" ? "Completed Restoration" : "Upcoming Restoration"}
              titleId="detail-title"
              office={office}
            />
          </section>
        )}
      </div>
    </div>
  );
}

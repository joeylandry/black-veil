import type { Metadata } from "next";
import Link from "next/link";
import { IconArrowRight, IconDoc } from "@/components/icons";
import { DocThumb } from "@/components/documents/doc-thumb";
import { Pipeline } from "@/components/pipeline";
import { StageCard } from "@/components/stage-card";
import { applyCanonDeep } from "@/content/canon";
import { requireParticipant } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db/client";
import { getCanon, listReleasedEvidence } from "@/server/evidence";
import { asParticipant } from "@/server/participant";
import { getStagesForParticipant } from "@/server/program";

export const metadata: Metadata = { title: "Home" };

export default async function HomePage() {
  const user = await requireParticipant();
  const canon = await getCanon(await getDb());
  const { stages, latest } = await asParticipant(user, async (tx) => ({
    stages: await getStagesForParticipant(tx, user.id, user.track),
    latest: (await listReleasedEvidence(tx)).slice(0, 3),
  }));
  const current = stages.find((s) => s.isCurrent) ?? null;

  return (
    <div className="home">
      <div className="home-main">
        <section className="hero" aria-labelledby="hero-title">
          <h1 id="hero-title">The Black Veil</h1>
          <p>
            A classified archive from the 1926 Black Veil has been rediscovered beneath the new Fidelity headquarters. We need your
            help to restore the archives, recover the missing records, and uncover the truth behind the incident.
          </p>
        </section>

        <section className="panel current-card" aria-labelledby="current-title">
          {current ? (
            <StageCard stage={current} eyebrow="Current Restoration" fallbackHref={`/restoration-bench?stage=${current.position}`} titleId="current-title" />
          ) : (
            <>
              <div className="section-head">
                <p className="eyebrow">Current Restoration</p>
              </div>
              <h2 id="current-title">Awaiting the first restoration</h2>
              <p className="desc">The restoration bench opens when the program begins.</p>
            </>
          )}
        </section>

        <section className="panel latest" aria-labelledby="latest-title">
          <div className="section-head">
            <p className="eyebrow" id="latest-title">Recently Recovered Evidence</p>
            <Link className="link-gold" href="/evidence">
              View Evidence Archive <IconArrowRight size={18} />
            </Link>
          </div>
          {latest.length ? (
            <div className="latest-grid">
              {latest.map((item) => (
                <Link key={item.id} className="latest-item" href={`/evidence/${item.code}`}>
                  <DocThumb width={124} doc={{ ...item, content: applyCanonDeep(item.content, canon) }} />
                  <span>
                    <strong>{item.title}</strong>
                    <span className="doc-id">
                      <IconDoc size={17} /> {item.code}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="muted" style={{ margin: "1rem 0 0" }}>
              No evidence has been recovered for your office yet. The first documents arrive once your office completes its first stage.
            </p>
          )}
        </section>
      </div>

      <aside className="bench-aside" aria-labelledby="bench-title">
        <h2 id="bench-title">Restoration Bench</h2>
        <Pipeline stages={stages} linkTo={(s) => `/restoration-bench?stage=${s.position}`} />
      </aside>
    </div>
  );
}

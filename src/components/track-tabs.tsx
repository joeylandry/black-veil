"use client";

import { useState } from "react";
import { IconCheckCircle, IconLock } from "@/components/icons";
import { RestorationAction } from "@/components/restoration-action";
import { TRACKS, type Track } from "@/lib/tracks";
import type { ActivityView, ParticipantStageState, StageView } from "@/server/program";

function stateOf(acts: ActivityView[]): ParticipantStageState {
  const required = acts.filter((a) => a.isRequired);
  if (required.length && required.every((a) => a.done)) return "complete";
  return acts.some((a) => a.done) ? "in_progress" : "not_started";
}

/**
 * Restorations IV–VII have one simulation per track. Both tabs are visible to everyone: the participant's
 * own track opens first and counts toward their progress; the other track's simulation can be completed too.
 */
export function TrackTabs({ stage, fallbackHref, idBase }: { stage: StageView; fallbackHref?: string; idBase: string }) {
  const [tab, setTab] = useState<Track>(stage.myTrack ?? "swe");
  const ordered = stage.myTrack ? [...TRACKS].sort((a) => (a.id === stage.myTrack ? -1 : 1)) : TRACKS;
  const current = TRACKS.find((t) => t.id === tab)!;
  const acts = stage.activities.filter((a) => a.track === tab || a.track === null);
  const own = stage.myTrack === tab;
  const locked = stage.status === "queued";

  return (
    <div className="track-tabs">
      <div role="tablist" aria-label="Simulations by track" className="ws-tablist track-tablist">
        {ordered.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            id={`${idBase}-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`${idBase}-panel`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
            {stage.myTrack === t.id && <span className="chip chip-gold">Your track</span>}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${idBase}-panel`} aria-labelledby={`${idBase}-tab-${tab}`} className="track-panel">
        {!own && stage.myTrack && (
          <p className="track-extra">Optional for you: complete the {current.label} simulation as well to earn extra points.</p>
        )}
        {locked ? (
          <p className="track-locked">
            <IconLock size={18} /> The {current.label} simulation unlocks when this restoration opens.
          </p>
        ) : acts.length === 0 ? (
          <p className="track-locked">The {current.label} simulation is coming soon.</p>
        ) : (
          <>
            <ul className="activity-list" aria-label={`${current.label} activities`}>
              {acts.map((a) => (
                <li key={a.id}>
                  <IconCheckCircle size={18} className={a.done ? "done" : ""} />
                  {a.title}
                </li>
              ))}
            </ul>
            <RestorationAction stage={{ ...stage, activities: acts, mine: stateOf(acts) }} fallbackHref={fallbackHref} />
          </>
        )}
      </div>
    </div>
  );
}

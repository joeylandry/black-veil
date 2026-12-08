"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { IconFit, IconZoomIn, IconZoomOut } from "@/components/icons";

const STEPS = [0.5, 0.67, 0.8, 1, 1.25, 1.5, 2];

/** Light-table viewer: fit-to-screen by default, with zoom steps. The document itself is server-rendered. */
export function DocViewer({ naturalWidth, header, children }: { naturalWidth: number; header?: ReactNode; children: ReactNode }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(1);
  const [zoom, setZoom] = useState<number | "fit">("fit");

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => setFit(Math.min(1.25, Math.max(0.3, (el.clientWidth - 64) / naturalWidth)));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [naturalWidth]);

  const scale = zoom === "fit" ? fit : zoom;
  const step = (dir: 1 | -1) => {
    const idx = STEPS.findIndex((s) => s >= scale - 0.001);
    const next = dir > 0 ? STEPS.find((s) => s > scale + 0.001) ?? STEPS.at(-1)! : [...STEPS].reverse().find((s) => s < scale - 0.001) ?? STEPS[0];
    setZoom(idx === -1 && dir > 0 ? STEPS.at(-1)! : next);
  };

  return (
    <div className="viewer">
      {/* Title, navigation and zoom stay pinned under the top bar while the document scrolls. */}
      <div className="viewer-sticky">
        {header}
        <div className="viewer-controls" role="toolbar" aria-label="Zoom">
          <button type="button" className="icon-btn" onClick={() => step(-1)} aria-label="Zoom out">
            <IconZoomOut size={18} />
          </button>
          <span className="zoom-value" aria-live="polite">{Math.round(scale * 100)}%</span>
          <button type="button" className="icon-btn" onClick={() => step(1)} aria-label="Zoom in">
            <IconZoomIn size={18} />
          </button>
          <button type="button" className={`btn btn-sm ${zoom === "fit" ? "is-on" : ""}`} onClick={() => setZoom("fit")} aria-pressed={zoom === "fit"}>
            <IconFit size={16} /> Fit
          </button>
          <button type="button" className={`btn btn-sm ${zoom === 1 ? "is-on" : ""}`} onClick={() => setZoom(1)} aria-pressed={zoom === 1}>
            100%
          </button>
        </div>
      </div>
      <div className="viewer-stage" ref={stageRef}>
        <div className="viewer-doc doc-root" style={{ zoom: scale }}>
          {children}
        </div>
      </div>
    </div>
  );
}

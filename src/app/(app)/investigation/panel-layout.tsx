"use client";

import { useMemo, useRef, useSyncExternalStore, type ReactNode, type RefObject } from "react";
import { IconChevronLeft, IconChevronRight } from "@/components/icons";

/*
 * My Investigation's side panels (Case Folders on the left, Add Evidence on the right) can be resized by dragging the
 * handle beside them, and collapsed to a slim rail. The layout is kept in this browser (localStorage), so it is the
 * same the next time the page opens. Widths are in CSS pixels; with nothing saved, each panel uses the stylesheet's
 * default width for the screen size.
 */

export type Side = "left" | "right";
export type PanelLayout = { left?: number; right?: number; leftCollapsed?: boolean; rightCollapsed?: boolean };

const KEY = "bv.investigation.panels";
const EVENT = "bv-panels-change";
/** Below this width a dragged panel snaps shut. */
const COLLAPSE_AT = 150;
const MIN = { left: 200, right: 220 } as const;
/** The open folder in the middle never gets narrower than this. */
const CENTER_MIN = 380;

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}
const read = () => {
  try {
    return window.localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
};

export function usePanelLayout() {
  const raw = useSyncExternalStore(subscribe, read, () => "");
  const layout = useMemo<PanelLayout>(() => {
    try {
      return raw ? (JSON.parse(raw) as PanelLayout) : {};
    } catch {
      return {};
    }
  }, [raw]);
  const save = (next: PanelLayout) => {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* private mode: the layout just isn't remembered */
    }
    window.dispatchEvent(new Event(EVENT));
  };
  return { layout, save };
}

/** Inline CSS variables for the workspace grid: only what the participant changed overrides the stylesheet. */
export function panelVars(layout: PanelLayout) {
  const vars: Record<string, string> = {};
  if (layout.leftCollapsed) vars["--ws-left"] = "var(--ws-rail)";
  else if (layout.left) vars["--ws-left"] = `${layout.left}px`;
  if (layout.rightCollapsed) vars["--ws-right"] = "var(--ws-rail)";
  else if (layout.right) vars["--ws-right"] = `${layout.right}px`;
  return vars;
}

const panelOf = (root: HTMLElement, side: Side) => root.querySelector<HTMLElement>(side === "left" ? ":scope > .ws-side-left" : ":scope > .ws-side-right");

/** Widest a panel may be, so the open folder keeps at least CENTER_MIN. */
function maxWidth(root: HTMLElement, side: Side) {
  const other = panelOf(root, side === "left" ? "right" : "left");
  const handles = [...root.querySelectorAll<HTMLElement>(":scope > .ws-handle")].reduce((w, h) => w + h.getBoundingClientRect().width, 0);
  return Math.max(MIN[side], root.clientWidth - (other?.getBoundingClientRect().width ?? 0) - handles - CENTER_MIN);
}

/**
 * The drag handle between a side panel and the open folder. Drag to resize; drag a panel almost shut and it
 * collapses; drag a collapsed panel's handle outward to open it again. Double-click restores the default width.
 * Keyboard: ← / → resize, Enter collapses or opens.
 */
export function ResizeHandle({
  side,
  label,
  rootRef,
  layout,
  save,
}: {
  side: Side;
  label: string;
  rootRef: RefObject<HTMLDivElement | null>;
  layout: PanelLayout;
  save: (next: PanelLayout) => void;
}) {
  const drag = useRef<{ x: number; start: number; width: number; collapsed: boolean } | null>(null);
  const collapsed = side === "left" ? !!layout.leftCollapsed : !!layout.rightCollapsed;
  const prop = side === "left" ? "--ws-left" : "--ws-right";

  const commit = (width: number | null, shut: boolean) =>
    save(
      side === "left"
        ? { ...layout, left: width ?? layout.left, leftCollapsed: shut }
        : { ...layout, right: width ?? layout.right, rightCollapsed: shut },
    );

  const step = (delta: number) => {
    const root = rootRef.current;
    const panel = root && panelOf(root, side);
    if (!root || !panel) return;
    const from = collapsed ? MIN[side] : panel.getBoundingClientRect().width;
    commit(Math.round(Math.min(maxWidth(root, side), Math.max(MIN[side], from + delta))), false);
  };

  return (
    <div
      className={`ws-handle ws-handle-${side}`}
      role="separator"
      aria-orientation="vertical"
      aria-label={`Resize ${label}`}
      aria-valuetext={collapsed ? `${label} collapsed` : undefined}
      tabIndex={0}
      title={`Drag to resize ${label} · double-click to reset`}
      onPointerDown={(e) => {
        const root = rootRef.current;
        const panel = root && panelOf(root, side);
        if (!root || !panel || e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        const start = panel.getBoundingClientRect().width;
        drag.current = { x: e.clientX, start, width: start, collapsed };
        root.classList.add("is-resizing");
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        const root = rootRef.current;
        if (!d || !root) return;
        const dx = side === "left" ? e.clientX - d.x : d.x - e.clientX;
        const raw = d.start + dx;
        d.collapsed = raw < COLLAPSE_AT;
        d.width = Math.round(Math.min(maxWidth(root, side), Math.max(MIN[side], raw)));
        // Live preview without re-rendering the workspace: set the grid variable directly.
        root.style.setProperty(prop, d.collapsed ? "var(--ws-rail)" : `${d.width}px`);
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        const root = rootRef.current;
        drag.current = null;
        root?.classList.remove("is-resizing");
        if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
        if (!d) return;
        if (Math.abs(e.clientX - d.x) < 3) return; // a click, not a drag
        // A collapsed panel remembers the width it had, so opening it again restores that.
        commit(d.collapsed ? null : d.width, d.collapsed);
      }}
      onPointerCancel={() => {
        drag.current = null;
        rootRef.current?.classList.remove("is-resizing");
      }}
      onDoubleClick={() => save(side === "left" ? { ...layout, left: undefined, leftCollapsed: false } : { ...layout, right: undefined, rightCollapsed: false })}
      onKeyDown={(e) => {
        const grow = side === "left" ? "ArrowRight" : "ArrowLeft";
        const shrink = side === "left" ? "ArrowLeft" : "ArrowRight";
        if (e.key === grow) { e.preventDefault(); step(24); }
        else if (e.key === shrink) { e.preventDefault(); step(-24); }
        else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); commit(null, !collapsed); }
      }}
    >
      <span className="ws-handle-bar" aria-hidden />
    </div>
  );
}

/** A collapsed side panel: a slim rail with the panel's name; click to open it again. */
export function PanelRail({ side, label, icon, onOpen }: { side: Side; label: string; icon: ReactNode; onOpen: () => void }) {
  return (
    <aside className={`panel ws-rail ws-side-${side}`} aria-label={`${label} (collapsed)`}>
      <button type="button" className="ws-rail-btn" onClick={onOpen} aria-expanded={false} aria-label={`Show ${label}`} title={`Show ${label}`}>
        {side === "left" ? <IconChevronRight size={18} /> : <IconChevronLeft size={18} />}
        {icon}
        <span className="ws-rail-label">{label}</span>
      </button>
    </aside>
  );
}

/** The small button in a side panel's header that collapses it. */
export function CollapseButton({ side, label, onCollapse }: { side: Side; label: string; onCollapse: () => void }) {
  return (
    <button type="button" className="icon-btn icon-btn-sm ws-collapse" aria-label={`Collapse ${label}`} title={`Collapse ${label}`} aria-expanded onClick={onCollapse}>
      {side === "left" ? <IconChevronLeft size={18} /> : <IconChevronRight size={18} />}
    </button>
  );
}

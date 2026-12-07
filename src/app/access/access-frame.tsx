import type { ReactNode } from "react";

export function AccessFrame({ children }: { children: ReactNode }) {
  return (
    <div className="access">
      <div className="access-bg-left" aria-hidden />
      <div className="access-bg-right" aria-hidden />
      <header className="access-top">
        <p className="topbar-title">
          <b>Fidelity LEAP</b> Investigative Initiative
        </p>
        <span className="mark">THE BLACK VEIL</span>
      </header>
      <main id="main-content" className="access-body">
        <h1 className="access-mark">THE BLACK VEIL</h1>
        <p className="access-sub">FIDELITY LEAP INVESTIGATIVE INITIATIVE</p>
        {children}
      </main>
    </div>
  );
}

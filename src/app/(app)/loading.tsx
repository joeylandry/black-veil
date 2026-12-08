/**
 * Shown inside the app shell the moment a participant page is requested, while the server renders it.
 * Having a loading boundary also lets Next.js prefetch these dynamic routes, so navigation feels instant.
 */
export default function Loading() {
  return (
    <div className="content page-loading" role="status" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <div className="skeleton skeleton-title" />
      <div className="skeleton skeleton-line" />
      <div className="skeleton-grid">
        <div className="skeleton skeleton-card" />
        <div className="skeleton skeleton-card" />
      </div>
    </div>
  );
}

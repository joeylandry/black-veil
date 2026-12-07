/** Result message after an admin action (passed back as ?notice= or ?error=). */
export function Flash({ params }: { params: Record<string, string | string[] | undefined> }) {
  const notice = typeof params.notice === "string" ? params.notice : null;
  const error = typeof params.error === "string" ? params.error : null;
  if (!notice && !error) return null;
  return (
    <p className={error ? "form-error flash" : "notice flash is-ok"} role={error ? "alert" : "status"}>
      {error ?? notice}
    </p>
  );
}

export function AdminHeader({ title, lede, children }: { title: string; lede?: string; children?: React.ReactNode }) {
  return (
    <header className="admin-head">
      <div>
        <p className="eyebrow">Game Master</p>
        <h1 className="page-title">{title}</h1>
        {lede && <p className="page-lede">{lede}</p>}
      </div>
      {children && <div className="admin-head-actions">{children}</div>}
    </header>
  );
}

import { DocumentRenderer, documentWidth, type RenderableDoc } from "./renderers";

/** A thumbnail that is the real document, rendered and scaled down, so it always matches the artifact. */
export function DocThumb({ doc, width, className = "" }: { doc: RenderableDoc; width: number; className?: string }) {
  const natural = documentWidth(doc.renderer);
  const scale = width / natural;
  const kind = doc.renderer === "photograph" ? "is-photo" : doc.renderer === "programme" ? "is-programme" : "";
  return (
    <div className={`thumb doc-root ${kind} ${className}`} style={{ width }} aria-hidden>
      <div className="thumb-inner" style={{ width: natural, transform: `translateX(-50%) scale(${scale})` }}>
        <DocumentRenderer doc={doc} mode="thumb" />
      </div>
    </div>
  );
}

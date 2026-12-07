import type { FloorPlanContent, PlanDoor, PlanFloor, PlanRoom, PlanWindow } from "@/content/batch-01/floor-plan";

const INK = "#2c2418";
const PAPER = "#efe5cc";
const WALL = 0.55;
const OUTER = 1.0;

function roomBox(room: PlanRoom): { x: number; y: number; w: number; h: number } {
  if (room.rect) {
    const [x, y, w, h] = room.rect;
    return { x, y, w, h };
  }
  const xs = room.points!.map((p) => p[0]);
  const ys = room.points!.map((p) => p[1]);
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}

function wrap(label: string, maxChars: number) {
  const words = label.toUpperCase().split(" ");
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    if ((line + " " + word).trim().length > maxChars && line) {
      lines.push(line);
      line = word;
    } else line = (line + " " + word).trim();
  }
  if (line) lines.push(line);
  return lines;
}

function RoomShape({ room }: { room: PlanRoom }) {
  if (room.rect) {
    const [x, y, w, h] = room.rect;
    return <rect x={x} y={y} width={w} height={h} fill="none" stroke={INK} strokeWidth={WALL} />;
  }
  return <polygon points={room.points!.map((p) => p.join(",")).join(" ")} fill="none" stroke={INK} strokeWidth={WALL} />;
}

function Stairs({ room }: { room: PlanRoom }) {
  const { x, y, w, h } = roomBox(room);
  const lines = [];
  if (room.stairs === "v") {
    for (let yy = y + 1.2; yy < y + h; yy += 1.2) lines.push(<line key={yy} x1={x} y1={yy} x2={x + w} y2={yy} />);
    lines.push(<line key="arrow" x1={x + w / 2} y1={y + h - 1} x2={x + w / 2} y2={y + 1.5} strokeWidth={0.22} />);
    lines.push(<path key="head" d={`M ${x + w / 2 - 0.9} ${y + 2.8} L ${x + w / 2} ${y + 1.4} L ${x + w / 2 + 0.9} ${y + 2.8}`} fill="none" strokeWidth={0.22} />);
  } else {
    for (let xx = x + 1.2; xx < x + w; xx += 1.2) lines.push(<line key={xx} x1={xx} y1={y} x2={xx} y2={y + h} />);
    lines.push(<line key="mid" x1={x} y1={y + h / 2} x2={x + w} y2={y + h / 2} strokeWidth={0.22} />);
  }
  return (
    <g stroke={INK} strokeWidth={0.16}>
      {lines}
    </g>
  );
}

function Door({ d }: { d: PlanDoor }) {
  const dir = d.flip ? -1 : 1;
  const gap =
    d.wall === "h" ? (
      <line x1={d.x} y1={d.y} x2={d.x + d.w} y2={d.y} stroke={PAPER} strokeWidth={OUTER + 0.3} />
    ) : (
      <line x1={d.x} y1={d.y} x2={d.x} y2={d.y + d.w} stroke={PAPER} strokeWidth={OUTER + 0.3} />
    );
  const jambs =
    d.wall === "h" ? (
      <g stroke={INK} strokeWidth={0.3}>
        <line x1={d.x} y1={d.y - 0.6} x2={d.x} y2={d.y + 0.6} />
        <line x1={d.x + d.w} y1={d.y - 0.6} x2={d.x + d.w} y2={d.y + 0.6} />
      </g>
    ) : (
      <g stroke={INK} strokeWidth={0.3}>
        <line x1={d.x - 0.6} y1={d.y} x2={d.x + 0.6} y2={d.y} />
        <line x1={d.x - 0.6} y1={d.y + d.w} x2={d.x + 0.6} y2={d.y + d.w} />
      </g>
    );
  if (d.kind === "opening") return <g>{gap}{jambs}</g>;

  const leaves: { hx: number; hy: number; len: number; sweep: 1 | -1 }[] =
    d.kind === "double"
      ? [
          { hx: d.x, hy: d.y, len: d.w / 2, sweep: 1 },
          { hx: d.wall === "h" ? d.x + d.w : d.x, hy: d.wall === "h" ? d.y : d.y + d.w, len: d.w / 2, sweep: -1 },
        ]
      : [{ hx: d.x, hy: d.y, len: d.w, sweep: 1 }];

  return (
    <g>
      {gap}
      {jambs}
      {leaves.map((l, i) => {
        const along = l.sweep; // direction along the wall from the hinge
        if (d.wall === "h") {
          const tipX = l.hx;
          const tipY = l.hy + dir * l.len;
          const endX = l.hx + along * l.len;
          const sweepFlag = (dir > 0) === (along > 0) ? 1 : 0;
          return (
            <g key={i} stroke={INK} fill="none">
              <line x1={l.hx} y1={l.hy} x2={tipX} y2={tipY} strokeWidth={0.3} />
              <path d={`M ${endX} ${l.hy} A ${l.len} ${l.len} 0 0 ${sweepFlag} ${tipX} ${tipY}`} strokeWidth={0.16} strokeDasharray="0.6 0.4" />
            </g>
          );
        }
        const tipX = l.hx + dir * l.len;
        const tipY = l.hy;
        const endY = l.hy + along * l.len;
        const sweepFlag = (dir > 0) === (along > 0) ? 0 : 1;
        return (
          <g key={i} stroke={INK} fill="none">
            <line x1={l.hx} y1={l.hy} x2={tipX} y2={tipY} strokeWidth={0.3} />
            <path d={`M ${l.hx} ${endY} A ${l.len} ${l.len} 0 0 ${sweepFlag} ${tipX} ${tipY}`} strokeWidth={0.16} strokeDasharray="0.6 0.4" />
          </g>
        );
      })}
    </g>
  );
}

function Window({ w }: { w: PlanWindow }) {
  if (w.wall === "h") {
    return (
      <g>
        <line x1={w.x} y1={w.y} x2={w.x + w.w} y2={w.y} stroke={PAPER} strokeWidth={OUTER + 0.2} />
        <g stroke={INK} strokeWidth={0.18}>
          <line x1={w.x} y1={w.y - 0.6} x2={w.x + w.w} y2={w.y - 0.6} />
          <line x1={w.x} y1={w.y} x2={w.x + w.w} y2={w.y} />
          <line x1={w.x} y1={w.y + 0.6} x2={w.x + w.w} y2={w.y + 0.6} />
          <line x1={w.x} y1={w.y - 0.6} x2={w.x} y2={w.y + 0.6} strokeWidth={0.35} />
          <line x1={w.x + w.w} y1={w.y - 0.6} x2={w.x + w.w} y2={w.y + 0.6} strokeWidth={0.35} />
        </g>
      </g>
    );
  }
  return (
    <g>
      <line x1={w.x} y1={w.y} x2={w.x} y2={w.y + w.w} stroke={PAPER} strokeWidth={OUTER + 0.2} />
      <g stroke={INK} strokeWidth={0.18}>
        <line x1={w.x - 0.6} y1={w.y} x2={w.x - 0.6} y2={w.y + w.w} />
        <line x1={w.x} y1={w.y} x2={w.x} y2={w.y + w.w} />
        <line x1={w.x + 0.6} y1={w.y} x2={w.x + 0.6} y2={w.y + w.w} />
        <line x1={w.x - 0.6} y1={w.y} x2={w.x + 0.6} y2={w.y} strokeWidth={0.35} />
        <line x1={w.x - 0.6} y1={w.y + w.w} x2={w.x + 0.6} y2={w.y + w.w} strokeWidth={0.35} />
      </g>
    </g>
  );
}

function RoomLabel({ room }: { room: PlanRoom }) {
  const box = roomBox(room);
  const isStair = Boolean(room.stairs);
  const fontSize = room.id === "ballroom" ? 2.3 : isStair ? 1.25 : 1.6;
  const maxChars = Math.max(6, Math.floor((box.w - 2) / (fontSize * 0.66)));
  const lines = wrap(room.label, maxChars);
  const [cx, cy] = room.labelAt ?? [box.x + box.w / 2, box.y + box.h / 2];
  const lineH = fontSize * 1.25;
  const top = cy - ((lines.length - 1) * lineH) / 2;
  const widest = Math.max(...lines.map((l) => l.length)) * fontSize * 0.66;
  return (
    <g>
      {isStair && (
        <rect x={cx - widest / 2 - 0.5} y={top - fontSize} width={widest + 1} height={lines.length * lineH + 0.4} fill={PAPER} />
      )}
      <text x={cx} y={top} textAnchor="middle" fontSize={fontSize} fill={INK} fontFamily="var(--font-fell), Georgia, serif" letterSpacing={0.12}>
        {lines.map((l, i) => (
          <tspan key={i} x={cx} dy={i === 0 ? fontSize * 0.35 : lineH}>
            {l}
          </tspan>
        ))}
      </text>
    </g>
  );
}

export function FloorSvg({ plan, floor, title }: { plan: FloorPlanContent; floor: PlanFloor; title?: string }) {
  return (
    <svg viewBox={`-10 -9 ${plan.width + 20} ${plan.height + 22}`} role="img" aria-label={title ?? floor.name} style={{ width: "100%", height: "auto", display: "block" }}>
      {floor.rooms.map((room) => (
        <RoomShape key={room.id} room={room} />
      ))}
      {floor.rooms.filter((r) => r.stairs).map((room) => (
        <Stairs key={`s-${room.id}`} room={room} />
      ))}
      <rect x={0} y={0} width={plan.width} height={plan.height} fill="none" stroke={INK} strokeWidth={OUTER} />
      {floor.id === "principal" && (
        <path d={`M 34 74 V 80 H 48 V 74`} fill="none" stroke={INK} strokeWidth={WALL} />
      )}
      {floor.windows.map((w, i) => (
        <Window key={i} w={w} />
      ))}
      {floor.doors.map((d, i) => (
        <Door key={i} d={d} />
      ))}
      {floor.rooms.map((room) => (
        <RoomLabel key={`l-${room.id}`} room={room} />
      ))}
      {floor.annotations.map((a, i) => (
        <text
          key={i}
          x={a.x}
          y={a.y}
          textAnchor={a.anchor ?? "middle"}
          fontSize={1.5}
          fill={INK}
          fontStyle="italic"
          fontFamily="var(--font-fell), Georgia, serif"
          letterSpacing={0.15}
          transform={a.rotate ? `rotate(${a.rotate} ${a.x} ${a.y})` : undefined}
        >
          {a.text}
        </text>
      ))}
    </svg>
  );
}

export function ScaleBar() {
  // 0–20 ft; the sheet scale is the same as the plan above it.
  return (
    <svg viewBox="-1 -3 32 7" style={{ width: 210, height: "auto" }} aria-label="Scale of feet, 0 to 20">
      <g stroke={INK} strokeWidth={0.25} fill="none">
        <rect x={0} y={0} width={20} height={1} />
        <rect x={0} y={0} width={5} height={1} fill={INK} />
        <rect x={10} y={0} width={5} height={1} fill={INK} />
      </g>
      {[0, 5, 10, 20].map((n) => (
        <text key={n} x={n} y={3.2} fontSize={1.6} textAnchor="middle" fill={INK} fontFamily="var(--font-fell), Georgia, serif">
          {n}
        </text>
      ))}
      <text x={22.5} y={1} fontSize={1.5} fill={INK} fontStyle="italic" fontFamily="var(--font-fell), Georgia, serif">
        Scale of Feet
      </text>
    </svg>
  );
}

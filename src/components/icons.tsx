import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement> & { size?: number };

function base({ size = 20, ...rest }: P) {
  return {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    ...rest,
  };
}

export const IconHome = (p: P) => (<svg {...base(p)}><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h5v-6h4v6h5V9.5" /></svg>);
export const IconTerminal = (p: P) => (<svg {...base(p)}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="m7 10 3 2-3 2M12.5 15H17" /></svg>);
export const IconLayers = (p: P) => (<svg {...base(p)}><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 12.5 9 5 9-5" /><path d="m3 16.5 9 5 9-5" /></svg>);
export const IconFolder = (p: P) => (<svg {...base(p)}><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2.5h8.5A1.5 1.5 0 0 1 21 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5Z" /></svg>);
export const IconTrophy = (p: P) => (<svg {...base(p)}><path d="M8 4h8v5a4 4 0 0 1-8 0Z" /><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20.5h7M9.5 17h5v3.5h-5Z" /></svg>);
export const IconPin = (p: P) => (<svg {...base(p)}><path d="M12 21s-6.5-6.2-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21Z" /><circle cx="12" cy="9.8" r="2.4" /></svg>);
export const IconSearch = (p: P) => (<svg {...base(p)}><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></svg>);
export const IconGrid = (p: P) => (<svg {...base(p)}><rect x="4" y="4" width="6.5" height="6.5" rx="1" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1" /></svg>);
export const IconList = (p: P) => (<svg {...base(p)}><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r=".8" fill="currentColor" /><circle cx="4.5" cy="12" r=".8" fill="currentColor" /><circle cx="4.5" cy="18" r=".8" fill="currentColor" /></svg>);
export const IconPlus = (p: P) => (<svg {...base(p)}><path d="M12 5v14M5 12h14" /></svg>);
export const IconPlusCircle = (p: P) => (<svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></svg>);
export const IconArrowRight = (p: P) => (<svg {...base(p)}><path d="M5 12h14M13 6l6 6-6 6" /></svg>);
export const IconArrowLeft = (p: P) => (<svg {...base(p)}><path d="M19 12H5M11 6l-6 6 6 6" /></svg>);
export const IconChevronDown = (p: P) => (<svg {...base(p)}><path d="m6 9 6 6 6-6" /></svg>);
export const IconChevronLeft = (p: P) => (<svg {...base(p)}><path d="m15 6-6 6 6 6" /></svg>);
export const IconChevronRight = (p: P) => (<svg {...base(p)}><path d="m9 6 6 6-6 6" /></svg>);
export const IconDoc = (p: P) => (<svg {...base(p)}><path d="M6 3h8l4 4v14H6Z" /><path d="M14 3v4h4M9 12h6M9 16h6" /></svg>);
export const IconNote = (p: P) => (<svg {...base(p)}><path d="M5 4h14v11l-5 5H5Z" /><path d="M14 20v-5h5M8.5 9h7M8.5 12.5h4" /></svg>);
export const IconPencil = (p: P) => (<svg {...base(p)}><path d="M4 20h4L19 9l-4-4L4 16Z" /><path d="m13.5 6.5 4 4" /></svg>);
export const IconTrash = (p: P) => (<svg {...base(p)}><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5" /></svg>);
export const IconDots = (p: P) => (<svg {...base(p)}><circle cx="5.5" cy="12" r="1" fill="currentColor" /><circle cx="12" cy="12" r="1" fill="currentColor" /><circle cx="18.5" cy="12" r="1" fill="currentColor" /></svg>);
export const IconGrip = (p: P) => (<svg {...base(p)}><circle cx="9" cy="6" r=".9" fill="currentColor" /><circle cx="15" cy="6" r=".9" fill="currentColor" /><circle cx="9" cy="12" r=".9" fill="currentColor" /><circle cx="15" cy="12" r=".9" fill="currentColor" /><circle cx="9" cy="18" r=".9" fill="currentColor" /><circle cx="15" cy="18" r=".9" fill="currentColor" /></svg>);
export const IconCopy = (p: P) => (<svg {...base(p)}><rect x="8" y="8" width="12" height="12" rx="1.5" /><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8" /></svg>);
export const IconCloudUp = (p: P) => (<svg {...base(p)}><path d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 8.5a4.5 4.5 0 0 1-1 8.9" /><path d="M12 12v8M9 15l3-3 3 3" /></svg>);
export const IconCloud = (p: P) => (<svg {...base(p)}><path d="M7 18.5a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9.5Z" /></svg>);
export const IconDatabase = (p: P) => (<svg {...base(p)}><ellipse cx="12" cy="5.5" rx="7" ry="2.5" /><path d="M5 5.5v13c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-13M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5" /></svg>);
export const IconCheck = (p: P) => (<svg {...base(p)}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>);
export const IconCheckCircle = (p: P) => (<svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="m8 12.5 3 3 5-6" /></svg>);
export const IconFlag = (p: P) => (<svg {...base(p)}><path d="M5 21V4M5 4h13l-2.5 4.5L18 13H5" /></svg>);
export const IconKey = (p: P) => (<svg {...base(p)}><circle cx="8" cy="15" r="4" /><path d="m11 12 8.5-8.5M16 7l2.5 2.5M14 9l2 2" /></svg>);
export const IconUser = (p: P) => (<svg {...base(p)}><circle cx="12" cy="8" r="4" /><path d="M4.5 21a7.5 7.5 0 0 1 15 0" /></svg>);
export const IconMail = (p: P) => (<svg {...base(p)}><rect x="3" y="5" width="18" height="14" rx="1.5" /><path d="m4 6.5 8 6 8-6" /></svg>);
export const IconLock = (p: P) => (<svg {...base(p)}><rect x="5" y="10.5" width="14" height="10" rx="1.5" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /></svg>);
export const IconX = (p: P) => (<svg {...base(p)}><path d="M6 6l12 12M18 6 6 18" /></svg>);
export const IconZoomIn = (p: P) => (<svg {...base(p)}><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2M11 8v6M8 11h6" /></svg>);
export const IconZoomOut = (p: P) => (<svg {...base(p)}><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2M8 11h6" /></svg>);
export const IconFit = (p: P) => (<svg {...base(p)}><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>);
export const IconSort = (p: P) => (<svg {...base(p)}><path d="M7 4v16M3.5 7.5 7 4l3.5 3.5M17 20V4M13.5 16.5 17 20l3.5-3.5" /></svg>);
export const IconTag = (p: P) => (<svg {...base(p)}><path d="M3 12V4h8l9.5 9.5-8 8Z" /><circle cx="7.5" cy="8.5" r="1.3" /></svg>);
export const IconShield = (p: P) => (<svg {...base(p)}><path d="M12 3 4.5 6v6c0 4.5 3.2 7.8 7.5 9 4.3-1.2 7.5-4.5 7.5-9V6Z" /></svg>);
export const IconMenu = (p: P) => (<svg {...base(p)}><path d="M4 7h16M4 12h16M4 17h16" /></svg>);
export const IconBars = (p: P) => (<svg {...base(p)}><path d="M5 20V11M10 20V6M15 20v-7M20 20V9M3 20h18" /></svg>);
export const IconCrown = (p: P) => (<svg {...base(p)}><path d="m4 8 4 4 4-6 4 6 4-4-1.5 10h-13Z" /></svg>);
export const IconLaurel = (p: P) => (<svg {...base(p)}><path d="M12 21v-2M7.5 19.5C4 17 3 12.5 4.5 8M16.5 19.5C20 17 21 12.5 19.5 8M4.6 14.5l2.2-.8M3.8 11l2.3-.2M4.5 8l2 .7M19.4 14.5l-2.2-.8M20.2 11l-2.3-.2M19.5 8l-2 .7" /><path d="M9 5h6v3.5a3 3 0 0 1-6 0Z" /><path d="M12 11.5V14M10 15h4" /></svg>);
export const IconLogout = (p: P) => (<svg {...base(p)}><path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10" /></svg>);
export const IconSettings = (p: P) => (<svg {...base(p)}><circle cx="12" cy="12" r="3" /><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8" /></svg>);
export const IconPhoto = (p: P) => (<svg {...base(p)}><rect x="3" y="5" width="18" height="14" rx="1.5" /><circle cx="9" cy="10" r="1.7" /><path d="m21 16-5-5-8.5 8" /></svg>);
export const IconPlan = (p: P) => (<svg {...base(p)}><rect x="3.5" y="3.5" width="17" height="17" rx="1" /><path d="M3.5 11h8V3.5M11.5 11v4M11.5 18v2.5M14.5 11h6" /></svg>);
export const IconInfo = (p: P) => (<svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="M12 11v5" /><path d="M12 7.5v.5" /></svg>);
export const IconAlert = (p: P) => (<svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5.5" /><path d="M12 16.5v.5" /></svg>);

/** Laurel wreath around a trophy — the Current Global Leader emblem. */
export function LeaderEmblem({ size = 128 }: { size?: number }) {
  const r = 42;
  const leaves: React.ReactNode[] = [];
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < 8; i++) {
      const t = 0.55 + i * 0.27; // radians from the bottom of the wreath, upward
      const x = 60 + side * r * Math.sin(t);
      const y = 62 + r * Math.cos(t);
      const tangent = (Math.atan2(-Math.sin(t), side * Math.cos(t)) * 180) / Math.PI;
      const tilt = tangent - side * 28;
      leaves.push(<ellipse key={`${side}${i}`} cx={x} cy={y} rx={7} ry={2.8} transform={`rotate(${tilt} ${x} ${y})`} />);
    }
  }
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden>
      <g fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round">
        <path d={`M ${60 - r * Math.sin(0.45)} ${62 + r * Math.cos(0.45)} A ${r} ${r} 0 0 1 ${60 - r * Math.sin(2.5)} ${62 + r * Math.cos(2.5)}`} />
        <path d={`M ${60 + r * Math.sin(0.45)} ${62 + r * Math.cos(0.45)} A ${r} ${r} 0 0 0 ${60 + r * Math.sin(2.5)} ${62 + r * Math.cos(2.5)}`} />
      </g>
      <g fill="currentColor">{leaves}</g>
      <g fill="currentColor">
        <path d="M45 36h30v10c0 10-6.5 17.5-15 17.5S45 56 45 46Z" />
        <path d="M45 40h-6c0 8 4 13 10 14M75 40h6c0 8-4 13-10 14" fill="none" stroke="currentColor" strokeWidth={3} />
        <rect x={57.5} y={63} width={5} height={9} />
        <path d="M50 72h20l2 7H48Z" />
      </g>
    </svg>
  );
}

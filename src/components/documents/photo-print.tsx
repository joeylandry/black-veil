"use client";

import { useState } from "react";

/**
 * BV-009. Shows an uploaded photographic print when a Game Master has supplied one; until then, a
 * monochrome illustrated stand-in composed to the artifact specification (two masked figures only, he
 * holding a champagne glass, her necklace visible). The reverse carries the inscription.
 */
export function PhotoPrint({ imageSrc, alt, inscription, mode }: { imageSrc?: string; alt: string; inscription: string; mode: "full" | "thumb" }) {
  const [reverse, setReverse] = useState(false);
  const front = (
    <div className="photo-print">
      <div className="photo-image">
        {imageSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageSrc} alt={alt} />
        ) : (
          <IllustratedPrint label={alt} />
        )}
      </div>
    </div>
  );
  if (mode === "thumb") return front;
  return (
    <div className="photo-wrap">
      {reverse ? (
        <div className="photo-print photo-reverse">
          <p className="photo-inscription">{inscription}</p>
        </div>
      ) : (
        front
      )}
      <button type="button" className="btn btn-sm photo-flip" onClick={() => setReverse((v) => !v)} aria-pressed={reverse}>
        {reverse ? "View front" : "Turn over"}
      </button>
    </div>
  );
}

function IllustratedPrint({ label }: { label: string }) {
  return (
    <svg viewBox="0 0 600 450" role="img" aria-label={label} style={{ display: "block", width: "100%", height: "auto" }}>
      <defs>
        <radialGradient id="bg" cx="50%" cy="38%" r="75%">
          <stop offset="0" stopColor="#6d6a63" />
          <stop offset=".55" stopColor="#2e2c29" />
          <stop offset="1" stopColor="#0e0d0c" />
        </radialGradient>
        <radialGradient id="bokeh">
          <stop offset="0" stopColor="#efe9dc" stopOpacity=".55" />
          <stop offset="1" stopColor="#efe9dc" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="skin" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#d9d3c7" />
          <stop offset="1" stopColor="#a7a196" />
        </linearGradient>
        <linearGradient id="gown" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#bdb7aa" />
          <stop offset=".6" stopColor="#77726a" />
          <stop offset="1" stopColor="#3f3c37" />
        </linearGradient>
        <linearGradient id="glass" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#f3efe6" stopOpacity=".95" />
          <stop offset="1" stopColor="#b9b3a6" stopOpacity=".7" />
        </linearGradient>
        <filter id="grain">
          <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 .35 0" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
        <radialGradient id="vignette" cx="50%" cy="50%" r="70%">
          <stop offset=".6" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".65" />
        </radialGradient>
        <filter id="soft"><feGaussianBlur stdDeviation="1.1" /></filter>
      </defs>
      <rect width="600" height="450" fill="url(#bg)" />
      {[[70, 70, 38], [160, 40, 26], [470, 60, 34], [540, 130, 24], [400, 30, 20], [110, 160, 18], [520, 210, 16]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="url(#bokeh)" />
      ))}
      <g filter="url(#soft)">
        {/* Johnson — dinner jacket, champagne coupe raised */}
        <path d="M150 450 C150 360 175 300 235 285 L300 300 C325 330 335 390 332 450 Z" fill="#141312" />
        <path d="M232 288 L262 360 L292 298 Z" fill="#e7e2d6" />
        <path d="M253 300 l9 8 9 -8 -9 -6z" fill="#0c0b0b" />
        <path d="M262 312 v70" stroke="#1d1c1a" strokeWidth="2" />
        <ellipse cx="262" cy="232" rx="38" ry="47" fill="url(#skin)" />
        <path d="M224 222 C226 182 300 176 301 222 C292 200 236 198 224 222 Z" fill="#1b1a18" />
        <path d="M228 228 C238 214 286 214 297 228 C292 246 274 246 262 238 C250 246 232 246 228 228 Z" fill="#0f0e0d" />
        <ellipse cx="246" cy="231" rx="6" ry="4" fill="#5f5b54" />
        <ellipse cx="279" cy="231" rx="6" ry="4" fill="#5f5b54" />
        <path d="M250 262 q12 6 24 0" stroke="#6b665e" strokeWidth="2" fill="none" />
        <path d="M300 300 C330 300 352 285 362 255 L376 260 C368 300 340 330 305 335 Z" fill="#161514" />
        <ellipse cx="370" cy="250" rx="12" ry="10" fill="url(#skin)" />
        <path d="M352 196 h44 l-6 22 c-4 10 -26 10 -32 0 Z" fill="url(#glass)" stroke="#e9e4d8" strokeWidth="1" />
        {/* His own glass: the Proprietor's device engraved on the bowl, too small to read at this distance. */}
        <ellipse cx="374" cy="206" rx="4.2" ry="3.4" fill="none" stroke="#fbf8f0" strokeWidth=".7" opacity=".8" />
        <rect x="372" y="222" width="3" height="28" fill="#d6d0c4" />
        <ellipse cx="373.5" cy="251" rx="11" ry="3" fill="#cfc9bc" />
        {/* Eleanor — evening gown, masked, necklace */}
        <path d="M360 450 C365 380 380 330 420 310 L470 310 C505 335 515 390 520 450 Z" fill="url(#gown)" />
        <path d="M410 318 C420 300 470 300 478 318 C470 342 420 342 410 318 Z" fill="url(#skin)" />
        <rect x="433" y="268" width="22" height="40" fill="url(#skin)" />
        <ellipse cx="444" cy="236" rx="34" ry="42" fill="url(#skin)" />
        <path d="M408 236 C400 180 492 172 482 238 C478 206 466 196 444 196 C424 196 410 210 408 236 Z" fill="#1a1918" />
        <path d="M410 214 C420 192 470 190 480 214 C470 206 420 206 410 214 Z" fill="#111" />
        <path d="M412 230 C422 216 466 216 476 230 C470 248 454 248 444 240 C434 248 418 248 412 230 Z" fill="#0e0d0c" />
        <path d="M476 228 l18 -14" stroke="#cfc9bc" strokeWidth="2" />
        <ellipse cx="430" cy="232" rx="5.5" ry="3.6" fill="#5c5851" />
        <ellipse cx="458" cy="232" rx="5.5" ry="3.6" fill="#5c5851" />
        <path d="M436 262 q8 5 16 0" stroke="#5e5953" strokeWidth="2.2" fill="none" />
        <path d="M418 312 Q444 338 470 312" stroke="#f4f0e6" strokeWidth="3" fill="none" strokeDasharray="1 4" strokeLinecap="round" />
        <path d="M424 316 Q444 330 464 316" stroke="#e9e4d8" strokeWidth="2" fill="none" />
        <path d="M444 330 l-6 10 6 10 6 -10 z" fill="#f2eee4" stroke="#8f8a80" strokeWidth=".8" />
      </g>
      <rect width="600" height="450" fill="url(#vignette)" />
      <rect width="600" height="450" filter="url(#grain)" opacity=".55" />
    </svg>
  );
}

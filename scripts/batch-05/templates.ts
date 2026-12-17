/**
 * Batch 05 typesetting (closing the house, BV-029 … BV-033). Each function returns a complete HTML page for one
 * artifact; build.ts renders it to PDF and to a high-resolution image. Wording comes only from
 * src/content/batch-05/documents.ts.
 *
 * No handwriting here is set in a font. Every signature, note and entry is drawn stroke by stroke by the pen in
 * hand.ts, in the writer's own hand from writers.ts. Typewritten pages are laid out on a fixed character grid,
 * as the machine would strike them, so line breaks are decided here and nothing can reflow.
 */
import { HOUSE } from "@/content/batch-04/documents";
import { AGREEMENT, BUREAU_MEMO, CLOSURE_MEMO, PLAN, REGISTER, SIGNED_AS, memberName, type StoryStatus } from "@/content/batch-05/documents";
import { draw, paragraph, signature, write, type Hand, type Pt, type Written } from "./hand";
import { AGENT_SIGNATURE, BUREAU_PENCIL, CASSIE_NOTES, WRITERS } from "./writers";
import { INK, MAP_RED, MARKS, PAPER, harborPlan, letter, pierInset } from "./map";

const esc = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const f = (n: number) => (Math.round(n * 100) / 100).toString();

/** A small deterministic generator for the page furniture (typewriter strike, signature placement). */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ─────────────────────────────── page frame ─────────────────────────────── */

function fontFaces() {
  const face = (family: string, file: string, weight = 400, style = "normal") =>
    `@font-face{font-family:"${family}";src:url("fonts/${file}") format("woff2");font-weight:${weight};font-style:${style};}`;
  return [
    face("Caslon", "libre-caslon-text-latin-400-normal.woff2"),
    face("Caslon", "libre-caslon-text-latin-400-italic.woff2", 400, "italic"),
    face("Caslon", "libre-caslon-text-latin-700-normal.woff2", 700),
    face("Fell", "im-fell-english-latin-400-normal.woff2"),
    face("Fell", "im-fell-english-latin-400-italic.woff2", 400, "italic"),
    face("Garamond", "eb-garamond-latin-400-normal.woff2"),
    face("Garamond", "eb-garamond-latin-400-italic.woff2", 400, "italic"),
    face("Garamond", "eb-garamond-latin-600-normal.woff2", 600),
    face("OldStandard", "old-standard-tt-latin-400-normal.woff2"),
    face("OldStandard", "old-standard-tt-latin-400-italic.woff2", 400, "italic"),
    face("OldStandard", "old-standard-tt-latin-700-normal.woff2", 700),
    face("Blackletter", "unifrakturmaguntia-latin-400-normal.woff2"),
    face("Elite", "special-elite-latin-400-normal.woff2"),
    face("Courier", "courier-prime-latin-400-normal.woff2"),
    face("Courier", "courier-prime-latin-700-normal.woff2", 700),
  ].join("\n");
}

const GRAIN = `url("data:image/svg+xml,%3Csvg viewBox='0 0 220 220' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' seed='7'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.55'/%3E%3C/svg%3E")`;
const MOTTLE = `url("data:image/svg+xml,%3Csvg viewBox='0 0 600 600' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='m'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.012' numOctaves='3' seed='3'/%3E%3CfeColorMatrix values='0 0 0 0 .45 0 0 0 0 .33 0 0 0 0 .16 0 0 0 1.1 -.48'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23m)'/%3E%3C/svg%3E")`;

/** Filters shared by every page: rubber-stamp ink that took unevenly, and the stain on the register. */
const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<filter id="stampink" x="-5%" y="-10%" width="110%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="11" result="n"/>
<feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.6 1.75" result="holes"/>
<feComposite in="SourceGraphic" in2="holes" operator="in" result="s"/><feTurbulence type="fractalNoise" baseFrequency=".04" numOctaves="2" seed="5" result="w"/>
<feDisplacementMap in="s" in2="w" scale="2.2" xChannelSelector="R" yChannelSelector="G"/></filter>
<filter id="pencil" x="-5%" y="-20%" width="110%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="1" seed="3" result="n"/>
<feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.8 1.45" result="g"/><feComposite in="SourceGraphic" in2="g" operator="in"/></filter>
<filter id="soaked" x="-20%" y="-60%" width="140%" height="220%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="21" result="w"/>
<feDisplacementMap in="SourceGraphic" in2="w" scale="16" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation="3.4"/></filter>
</defs></svg>`;

/** Shared page frame. In image mode the sheets stand in a column on the archive's dark ground. */
function page(title: string, css: string, body: string, script = "") {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title><style>
${fontFaces()}
*{box-sizing:border-box}
html,body{margin:0;padding:0}
body{background:#17150f;-webkit-print-color-adjust:exact;print-color-adjust:exact;text-rendering:geometricPrecision}
#stack{display:flex;flex-direction:column;align-items:center;gap:36px;padding:36px;width:max-content}
body.print #stack{gap:0;padding:0}
.sheet{position:relative;overflow:hidden;flex:none}
body.print .sheet{break-after:page}
body.print .sheet:last-child{break-after:auto}
.sheet.bare > *:not(.fold){visibility:hidden}
.sheet.flat::before,.sheet.flat::after{display:none}
.hw{position:absolute;overflow:visible;z-index:3;pointer-events:none}
.stamp{position:absolute;z-index:4;filter:url(#stampink);mix-blend-mode:multiply}
${css}
</style></head><body>${DEFS}<div id="stack">${body}</div>
<script>
document.fonts.ready.then(() => {
  const over = [...document.querySelectorAll(".fit")].filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1);
  if (over.length) document.body.dataset.overflow = "text overflows: " + over.map((e) => e.dataset.name || e.className).join(", ");
  ${script}
  document.body.dataset.ready = "1";
});
</script></body></html>`;
}

/**
 * Places written ink on a sheet with its baseline starting at (x, y). `scale` enlarges or reduces the writing
 * as a whole; `rotate` turns it about the start of the baseline.
 */
function place(w: Written, x: number, y: number, o: { scale?: number; rotate?: number; filter?: string; opacity?: number } = {}) {
  const pad = 10;
  const s = o.scale ?? 1;
  const [x0, y0, x1, y1] = w.box;
  const vw = x1 - x0 + pad * 2;
  const vh = y1 - y0 + pad * 2;
  const ox = (-(x0 - pad)) * s;
  const oy = (-(y0 - pad)) * s;
  const tf = o.rotate ? `transform:rotate(${f(o.rotate)}deg);transform-origin:${f(ox)}px ${f(oy)}px;` : "";
  return `<svg class="hw" style="left:${f(x - ox)}px;top:${f(y - oy)}px;width:${f(vw * s)}px;height:${f(vh * s)}px;${tf}${o.opacity ? `opacity:${o.opacity};` : ""}" viewBox="${f(x0 - pad)} ${f(y0 - pad)} ${f(vw)} ${f(vh)}">${o.filter ? `<g filter="url(#${o.filter})">` : "<g>"}${w.body}</g></svg>`;
}

/** Free pen lines (routes, rings, rules) drawn in sheet coordinates. */
function strokes(markup: string, w: number, h: number, x = 0, y = 0) {
  return `<svg class="hw" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px" viewBox="0 0 ${w} ${h}">${markup}</svg>`;
}

/** A rubber stamp: a ruled box of capitals in stamp ink. */
function stamp(lines: readonly string[], o: { x: number; y: number; rotate: number; color: string; size: number; family?: string; double?: boolean; width?: number }) {
  return `<div class="stamp" style="left:${o.x}px;top:${o.y}px;transform:rotate(${o.rotate}deg);color:${o.color};border:${o.double ? "3.5px double" : "2.4px solid"} ${o.color};padding:${o.size * 0.28}px ${o.size * 0.6}px;font:700 ${o.size}px/${1.18} ${o.family ?? "OldStandard"},serif;letter-spacing:.12em;text-align:center;opacity:.86;${o.width ? `width:${o.width}px;` : "white-space:nowrap;"}">${lines.map(esc).join("<br>")}</div>`;
}

/* ─────────────────────────────── the typewriter ─────────────────────────────── */

/** Wraps text to a typewriter line of `cols` characters, with a first-line indent and a hanging indent. */
function wrapMono(text: string, cols: number, first = 0, hang = 0): string[] {
  const lines: string[] = [];
  let cur = " ".repeat(first);
  let fresh = true;
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const trial = fresh ? cur + word : `${cur} ${word}`;
    if (trial.length > cols && !fresh) {
      lines.push(cur);
      cur = " ".repeat(hang) + word;
    } else cur = trial;
    fresh = false;
  }
  lines.push(cur);
  return lines;
}

/**
 * One typed line: every character struck in its own cell of the grid, with the small faults of a used machine
 * (a letter that sits high or low, a weak or heavy strike). `red` prints in the red half of the ribbon.
 */
function typed(text: string, x: number, y: number, r: () => number, cls = "") {
  const cells = [...text]
    .map((ch) => {
      if (ch === " ") return "<i> </i>";
      const k = Math.floor(r() * 10);
      return `<i class="k${k}">${esc(ch)}</i>`;
    })
    .join("");
  return `<div class="tl ${cls}" style="left:${f(x)}px;top:${f(y)}px">${cells}</div>`;
}

/** The classification typed at the foot of a sheet, centred, in the red half of the ribbon (as on BV-030). */
const FOOT_CELL = 9.6;
function typedFooter(text: string, sheetWidth: number, y: number, seed: number) {
  return typed(text, Math.round((sheetWidth - text.length * FOOT_CELL) / 2), y, rng(seed), "red");
}

const TYPE_CSS = (cell: number, size: number, family: string, ink: string) => `
.tl{position:absolute;z-index:2;white-space:pre;font-family:${family},monospace;font-size:${size}px;line-height:1;color:${ink};height:${size}px}
.tl i{display:inline-block;width:${cell}px;text-align:center;font-style:normal}
.tl .k0{transform:translateY(.6px);opacity:.78}.tl .k1{transform:translateY(-.5px)}.tl .k2{opacity:.68}
.tl .k3{text-shadow:.35px 0 0 currentColor}.tl .k4{transform:translate(.4px,.3px);opacity:.88}.tl .k5{transform:translateY(-.8px) rotate(-1.2deg);opacity:.9}
.tl .k6{opacity:.94}.tl .k7{transform:translateY(.3px);text-shadow:.25px .2px 0 currentColor}.tl .k8{opacity:.84;transform:rotate(1deg)}.tl .k9{opacity:.97}
.tl.red{color:#a2271f}
`;

/* ═════════════════════════════ BV-029 — Bureau of Investigation memorandum ═════════════════════════════ */

export function bureauMemo() {
  const W = 816;
  const H = 1056;
  const CELL = 9.6; // pica: ten characters to the inch
  const COLS = 65;
  const LEFT = 96;
  const LH = 17;
  const r = rng(29);
  const M = BUREAU_MEMO;

  // The body as typed lines; null is a blank line.
  type L = { text: string; key?: string } | null;
  const body: L[] = [];
  for (const [i, p] of M.paragraphs.entries()) {
    if (i) body.push(null);
    wrapMono(p, COLS, 10).forEach((t, j) => body.push({ text: t, key: j === 0 ? `p${i}` : undefined }));
  }

  const P1_TOP = 392;
  const P1_LINES = Math.floor((H - 84 - P1_TOP) / LH);
  const P2_TOP = 150;
  const page1 = body.slice(0, P1_LINES);
  const page2 = body.slice(P1_LINES);
  while (page2[0] === null) page2.shift();

  const lineAt = (l: L, i: number, top: number) => (l ? typed(l.text, LEFT, top + i * LH, r) : "");

  // Page 1: printed letterhead, typed heading block, the first part of the report.
  const head1 = [
    typed(M.fileNo, LEFT + 38 * CELL, 214, r),
    typed(`${M.date}.`, LEFT + 38 * CELL, 214 + LH, r),
    typed(M.addressee, LEFT, 214 + LH * 3, r),
    ...M.inRe.flatMap((t, i) => wrapMono(t, COLS - 18, 0, 0).map((tl, j) => ({ tl, first: i === 0 && j === 0 }))).map((o, i) =>
      typed(`${o.first ? "          In re:  " : "                  "}${o.tl}`, LEFT, 214 + LH * (5 + i), r),
    ),
  ].join("");
  const sheet1 = `<section class="sheet memo">
  <div class="lh"><div class="lh1">${esc(M.department.toUpperCase())}</div><div class="lh2">${esc(M.bureau.toUpperCase())}</div><div class="lh3">${esc(M.office)}</div><div class="rule"></div></div>
  ${head1}
  ${page1.map((l, i) => lineAt(l, i, P1_TOP)).join("")}
  ${stamp([M.stamp], { x: 520, y: 128, rotate: -4, color: "#a52a22", size: 21, double: true })}
  ${stamp(M.received, { x: 604, y: 26, rotate: 3, color: "#4c3f86", size: 10.5, width: 176 })}
  </section>`;

  // Page 2: running head, the rest of the report, the signature, and the distribution.
  let y = P2_TOP;
  const lines2 = page2.map((l, i) => lineAt(l, i, P2_TOP)).join("");
  y = P2_TOP + page2.length * LH + LH * 2;
  const closeY = y;
  const sigY = closeY + LH * 2.7;
  const nameY = closeY + LH * 4.6;
  const after = [
    typed(M.close, LEFT + 36 * CELL, closeY, r),
    typed(`${M.signature.toUpperCase()},`, LEFT + 36 * CELL, nameY, r),
    typed(M.signer, LEFT + 36 * CELL, nameY + LH, r),
    typed(M.reportedBy, LEFT, nameY + LH * 4, r),
    typed("LDH:mc", LEFT, nameY + LH * 6, r),
    typed(M.copies, LEFT, nameY + LH * 7, r),
  ].join("");
  if (nameY + LH * 8 > H - 60) throw new Error("BV-029: page 2 overflows");

  const sig = signature(M.signature, AGENT_SIGNATURE);
  // The Director's office: a pencilled word in the margin beside the recommendation, and a stroke down it.
  const recIndex = page2.findIndex((l) => l?.key === `p${M.paragraphs.length - 1}`);
  const recTop = P2_TOP + Math.max(0, recIndex) * LH;
  const recEnd = recTop + (page2.slice(recIndex).findIndex((l) => l === null) === -1 ? page2.length - recIndex : page2.slice(recIndex).findIndex((l) => l === null)) * LH;
  const note = write(M.marginNote, BUREAU_PENCIL);
  const pencilLine = draw(
    [
      [LEFT - 16, recTop - 4],
      [LEFT - 18, (recTop + recEnd) / 2],
      [LEFT - 15, recEnd - 4],
    ],
    { ...BUREAU_PENCIL, xHeight: 3 },
    { seed: 3 },
  );

  const sheet2 = `<section class="sheet memo">
  ${typed(`Memorandum for the Director.        - 2 -        ${M.date}.`, LEFT, 84, r)}
  ${lines2}
  ${after}
  ${place(sig, LEFT + 36 * CELL + 8, sigY, { rotate: -2 })}
  ${place(note, 22, recTop - 14, { rotate: -84, filter: "pencil" })}
  ${strokes(`<g filter="url(#pencil)">${pencilLine}</g>`, W, H)}
  ${stamp([M.stamp], { x: 560, y: 34, rotate: 2.5, color: "#a52a22", size: 18, double: true })}
  </section>`;

  const css = `
${TYPE_CSS(CELL, 15.5, "Elite", "#1f1d24")}
.sheet.memo{width:${W}px;height:${H}px;color:#1f1d24;background:linear-gradient(180deg,#f1ecdc,#e9e1cb)}
.sheet.memo::before{content:"";position:absolute;inset:0;pointer-events:none;background-image:${GRAIN};opacity:.13;mix-blend-mode:multiply}
.sheet.memo::after{content:"";position:absolute;inset:0;pointer-events:none;background-image:${MOTTLE};background-size:1100px 1100px;opacity:.32;mix-blend-mode:multiply;box-shadow:inset 0 0 60px rgba(110,90,50,.22)}
.fold{position:absolute;left:0;right:0;height:2px;z-index:5;background:rgba(255,255,255,.25);box-shadow:0 2px 3px rgba(50,40,25,.08)}
.lh{position:absolute;top:58px;left:96px;right:96px;text-align:center;font-family:OldStandard,serif;color:#24222a;z-index:2}
.lh1{font-size:12px;letter-spacing:.42em}
.lh2{font-size:19px;letter-spacing:.2em;font-weight:700;margin-top:3px}
.lh3{font-size:12.5px;font-style:italic;letter-spacing:.06em;margin-top:3px}
.lh .rule{margin:12px auto 0;width:220px;border-top:1px solid #24222a}
`;
  const folds = `<div class="fold" style="top:352px"></div><div class="fold" style="top:704px"></div>`;
  return page(
    "BV-029",
    css,
    [sheet1, sheet2].map((s) => s.replace('<section class="sheet memo">', `<section class="sheet memo">${folds}`)).join(""),
  );
}

/* ═════════════════════════════ BV-030 — the Proprietress's memorandum ═════════════════════════════ */

export function closureMemo() {
  const W = 816;
  const H = 1056;
  const CELL = 9.6;
  const COLS = 64;
  const LEFT = 101;
  const LH = 17.5;
  const r = rng(30);
  const M = CLOSURE_MEMO;

  const parts: string[] = [];
  let y = 222;
  const centered = (t: string, yy: number, cls = "") => typed(t, LEFT + Math.floor((COLS - t.length) / 2) * CELL, yy, r, cls);
  parts.push(centered(M.heading, y, "red"));
  y += LH * 2;
  parts.push(typed(`${M.date}.`, LEFT + (COLS - M.date.length - 1) * CELL, y, r));
  y += LH * 2;
  wrapMono(`SUBJECT:  ${M.subject}.`, COLS, 0, 10).forEach((t) => {
    parts.push(typed(t, LEFT, y, r));
    y += LH;
  });
  y += LH;
  for (const p of M.paragraphs) {
    for (const t of wrapMono(p, COLS, 5)) {
      parts.push(typed(t, LEFT, y, r));
      y += LH;
    }
    y += LH * 0.55;
  }
  y += LH * 1.6;
  const sigY = y + LH * 1.3;
  const signerY = y + LH * 3.6;
  parts.push(typed(M.signer, LEFT + 36 * CELL, signerY, r));
  const sig = signature(M.signature, WRITERS[1]);
  const footY = H - 62;
  if (signerY + LH * 3 > footY - 16) throw new Error(`BV-030: text runs to ${Math.round(signerY)}px`);
  parts.push(centered(M.classification, footY, "red"));

  // Her note at the foot, in pencil, two days later.
  const pencil: Hand = { ...CASSIE_NOTES, xHeight: 8.5, ink: "#4f4c48", nib: "fountain", pen: 1.1, shade: 0.35, wet: 0.82, seed: 3030 };
  const note = write(M.annotation, pencil);

  const sheet = `<section class="sheet house">
  <div class="lh"><div class="emblem"></div><div class="name">${esc(M.house)}</div><div class="addr">No. ${esc(HOUSE.street)} &middot; ${esc(HOUSE.city)}</div></div>
  ${parts.join("")}
  ${place(sig, LEFT + 33 * CELL, sigY, { rotate: -1.5 })}
  ${place(note, LEFT - 6, signerY + LH * 3.2, { rotate: -1.2, filter: "pencil" })}
  <div class="fold" style="top:352px"></div><div class="fold" style="top:704px"></div>
  </section>`;

  const css = `
${TYPE_CSS(CELL, 15, "Courier", "#24202a")}
.tl{font-weight:400}
.sheet.house{width:${W}px;height:${H}px;background:radial-gradient(120% 90% at 50% 35%,rgba(255,252,240,.5),rgba(0,0,0,0) 70%),linear-gradient(180deg,#efe7d2,#e6dbc0)}
.sheet.house::before{content:"";position:absolute;inset:0;pointer-events:none;background-image:${GRAIN};opacity:.14;mix-blend-mode:multiply}
.sheet.house::after{content:"";position:absolute;inset:0;pointer-events:none;background-image:${MOTTLE};background-size:1100px 1100px;opacity:.42;mix-blend-mode:multiply;box-shadow:inset 0 0 70px rgba(120,88,40,.25)}
.fold{position:absolute;left:0;right:0;height:2px;z-index:5;background:rgba(255,255,255,.25);box-shadow:0 2px 3px rgba(50,40,25,.08)}
.lh{position:absolute;top:56px;left:0;right:0;text-align:center;color:#2b241a;font-family:Caslon,serif;z-index:2}
.emblem{width:70px;height:70px;margin:0 auto 6px;background:url("work/emblem.png") center/contain no-repeat;filter:grayscale(1) contrast(1.3) brightness(.9);mix-blend-mode:multiply;-webkit-mask-image:radial-gradient(circle,#000 52%,transparent 70%);mask-image:radial-gradient(circle,#000 52%,transparent 70%)}
.lh .name{font-size:25px;letter-spacing:.32em}
.lh .addr{margin-top:6px;font-size:11px;letter-spacing:.3em;text-transform:uppercase}
`;
  return page("BV-030", css, sheet);
}

/* ═════════════════════════════ BV-031 — the Private Agreement of Membership ═════════════════════════════ */

/** A wax seal impressed with the house device. */
function waxSeal(size: number, id: string, seed: number) {
  const r = rng(seed);
  const pts: string[] = [];
  const n = 36;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rad = 45 + (r() - 0.5) * 5 + Math.sin(a * 3 + seed) * 1.6;
    pts.push(`${f(50 + Math.cos(a) * rad)} ${f(50 + Math.sin(a) * rad)}`);
  }
  return `<svg class="seal" width="${size}" height="${size}" viewBox="0 0 100 100">
<defs>
<clipPath id="${id}-blob"><path d="M${pts.join("L")}Z"/></clipPath>
<clipPath id="${id}-face"><circle cx="50" cy="50" r="30.5"/></clipPath>
<filter id="${id}" x="0" y="0" width="100" height="100" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
<feColorMatrix type="luminanceToAlpha" result="h0"/><feGaussianBlur in="h0" stdDeviation=".7" result="h"/>
<feDiffuseLighting in="h" surfaceScale="3.2" diffuseConstant="1.05" lighting-color="#fff" result="lit"><feDistantLight azimuth="235" elevation="48"/></feDiffuseLighting>
<feSpecularLighting in="h" surfaceScale="3.2" specularConstant=".55" specularExponent="18" lighting-color="#ffe9e0" result="spec"><feDistantLight azimuth="235" elevation="48"/></feSpecularLighting>
<feFlood flood-color="#8a1c17" result="wax"/>
<feComposite in="lit" in2="wax" operator="arithmetic" k1="1.15" result="body"/>
<feComposite in="spec" in2="body" operator="arithmetic" k2=".5" k3="1"/>
</filter>
</defs>
<g clip-path="url(#${id}-blob)"><g filter="url(#${id})">
<rect width="100" height="100" fill="#9a9a9a"/>
<circle cx="50" cy="50" r="41" fill="none" stroke="#c8c8c8" stroke-width="3"/>
<circle cx="50" cy="50" r="33.5" fill="none" stroke="#e2e2e2" stroke-width="2"/>
<circle cx="50" cy="50" r="31.5" fill="#6a6a6a"/>
<image href="work/emblem.png" x="19" y="19" width="62" height="62" clip-path="url(#${id}-face)" style="filter:grayscale(1) contrast(1.25)"/>
</g></g></svg>`;
}

export function agreement() {
  const W = 1000;
  const H = 1580;
  const A = AGREEMENT;
  const r = rng(31);

  // The Proprietress signs first, large, under the signed line; the nineteen sign below her in three columns.
  const cassie = signature(SIGNED_AS[1], { ...WRITERS[1], xHeight: 23, seed: 3101 });
  const others = Object.keys(SIGNED_AS)
    .map(Number)
    .filter((no) => no !== 1)
    .sort((a, b) => a - b);
  const COLW = 268;
  const ROWH = 66;
  // Down the columns in register order, as evenly as they go (7, 6, 6).
  const perCol = [Math.ceil(others.length / 3), Math.ceil((others.length - Math.ceil(others.length / 3)) / 2)];
  const GRID_TOP = 178;
  const sigs = others
    .map((no, i) => {
      const col = i < perCol[0] ? 0 : i < perCol[0] + perCol[1] ? 1 : 2;
      const row = col === 0 ? i : col === 1 ? i - perCol[0] : i - perCol[0] - perCol[1];
      const w = signature(SIGNED_AS[no], WRITERS[no]);
      const width = w.box[2] - w.box[0];
      const scale = Math.min(1, (COLW - 34) / width);
      const x = 60 + col * (COLW + 22) + (r() - 0.5) * 14 + (COLW - 34 - width * scale) * r() * 0.5;
      const y = GRID_TOP + row * ROWH + (r() - 0.5) * 6;
      return place(w, x, y, { scale, rotate: (r() - 0.5) * 2.5 });
    })
    .join("");
  const cw = cassie.box[2] - cassie.box[0];
  const sigBlock = `<div class="sigs">${place(cassie, (W - 140 - cw) / 2, 96, { rotate: -1.5 })}${sigs}</div>`;

  const sheet = `<section class="sheet vellum">
  <div class="frame"></div>
  <div class="text fit" data-name="agreement">
    <p class="house">${esc(A.house)}</p>
    <h1>${esc(A.title)}</h1>
    <p class="date">${esc(A.date)}</p>
    <div class="orn"><i></i><b></b><i></i></div>
    <p class="pre">${esc(A.preamble)}</p>
    ${A.articles.map(([label, text]) => `<p class="art"><span>${esc(label)}</span> ${esc(text)}</p>`).join("")}
    <p class="close">${esc(A.closing)}</p>
    <p class="signed">${esc(A.signedLine)}</p>
  </div>
  ${sigBlock}
  <div class="seal-at">${waxSeal(118, "wax31", 31)}</div>
  <div class="cls">${esc(A.classification)}</div>
  </section>`;

  const css = `
.sheet.vellum{width:${W}px;height:${H}px;color:#2a2117;font-family:Caslon,serif;
  background:radial-gradient(110% 80% at 50% 40%,rgba(255,248,226,.65),rgba(0,0,0,0) 72%),linear-gradient(170deg,#eadcb8,#dccaa0 60%,#d6c295)}
.sheet.vellum::before{content:"";position:absolute;inset:0;pointer-events:none;background-image:${GRAIN};opacity:.16;mix-blend-mode:multiply}
.sheet.vellum::after{content:"";position:absolute;inset:0;pointer-events:none;background-image:${MOTTLE};background-size:1700px 1700px;opacity:.62;mix-blend-mode:multiply;box-shadow:inset 0 0 110px rgba(110,76,30,.42)}
.frame{position:absolute;inset:40px;border:1.6px solid rgba(70,48,22,.75);z-index:1}
.frame::after{content:"";position:absolute;inset:6px;border:.7px solid rgba(70,48,22,.6)}
.text{position:absolute;z-index:2;left:96px;right:96px;top:84px;height:820px}
.house{margin:0;text-align:center;font-size:15px;letter-spacing:.5em}
h1{margin:10px 0 0;text-align:center;font-family:Blackletter,serif;font-weight:400;font-size:47px;line-height:1.05;color:#231a12}
.date{margin:10px 0 0;text-align:center;font-style:italic;font-size:17px}
.orn{display:flex;align-items:center;justify-content:center;gap:10px;margin:14px auto 16px}
.orn i{display:block;width:130px;border-top:.9px solid #2a2117}
.orn b{display:block;width:7px;height:7px;transform:rotate(45deg);border:1px solid #2a2117}
.pre,.art,.close{margin:0 0 11px;font-size:17.4px;line-height:1.56;text-align:justify;hyphens:none}
.pre{text-indent:0}
.pre::first-letter{font-family:Blackletter,serif;font-size:42px;line-height:.8;float:left;padding:6px 8px 0 0}
.art{padding-left:2.2em;text-indent:-2.2em}
.art span{font-style:italic;letter-spacing:.04em}
.close{text-indent:2.2em;margin-top:6px}
.signed{margin:18px 0 0;text-align:center;font-style:italic;font-size:17px;letter-spacing:.04em}
.sigs{position:absolute;z-index:3;left:70px;right:70px;top:850px;height:640px}
.sigs .hw{z-index:3}
.seal-at{position:absolute;z-index:4;left:66px;top:880px;transform:rotate(-8deg);filter:drop-shadow(1px 2px 2px rgba(40,10,5,.45))}
.cls{position:absolute;z-index:2;left:0;right:0;bottom:56px;text-align:center;font-size:12.5px;letter-spacing:.42em;color:#6e2a20}
`;
  return page("BV-031", css, sheet);
}

/* ═════════════════════════════ BV-032 — the plan of the final gathering ═════════════════════════════ */

/**
 * The printed sheet is a city plan of the inner harbor (map.ts), in the manner of Boston's printed maps of the
 * period, framed with a graduated border, with the title and legend in the water off South Boston and an
 * enlarged inset of Commonwealth Pier. Over it, in the Proprietress's hand: the route on foot, the ring at the
 * north end of the shed (on the plan and on the inset), and the instructions in the open harbor.
 */
const PLAN_W = 1640;
const MARGIN = 64;

export function gatheringPlan() {
  const map = harborPlan(PLAN_W);
  const MW = PLAN_W;
  const MH = Math.round(map.height);
  const W = MW + MARGIN * 2;
  const H = MH + MARGIN * 2 + 52;
  const MX = MARGIN;
  const MY = MARGIN;
  const at = (lat: number, lon: number): Pt => {
    const [x, y] = map.p(lat, lon);
    return [x + MX, y + MY];
  };
  const P = PLAN.printed;
  const printed: string[] = [];

  // The border: a neat line, a graduated band, an outer rule.
  const band: string[] = [];
  const step = 41;
  for (let i = 0; i * step < MW; i++) if (i % 2 === 0) band.push(`<rect x="${f(i * step)}" y="-9" width="${f(Math.min(step, MW - i * step))}" height="6" fill="${INK}"/><rect x="${f(i * step)}" y="${f(MH + 3)}" width="${f(Math.min(step, MW - i * step))}" height="6" fill="${INK}"/>`);
  for (let i = 0; i * step < MH; i++) if (i % 2 === 0) band.push(`<rect x="-9" y="${f(i * step)}" width="6" height="${f(Math.min(step, MH - i * step))}" fill="${INK}"/><rect x="${f(MW + 3)}" y="${f(i * step)}" width="6" height="${f(Math.min(step, MH - i * step))}" fill="${INK}"/>`);
  printed.push(`<svg class="print" style="left:${MX - 20}px;top:${MY - 20}px" width="${MW + 40}" height="${MH + 40}" viewBox="-20 -20 ${MW + 40} ${MH + 40}">
<rect x="0" y="0" width="${MW}" height="${MH}" fill="none" stroke="${INK}" stroke-width="1.4"/>
<rect x="-9" y="-9" width="${MW + 18}" height="${MH + 18}" fill="none" stroke="${INK}" stroke-width="1"/>${band.join("")}
<rect x="-3" y="-3" width="${MW + 6}" height="${MH + 6}" fill="none" stroke="${INK}" stroke-width=".8"/>
<rect x="-16" y="-16" width="${MW + 32}" height="${MH + 32}" fill="none" stroke="${INK}" stroke-width="2.6"/></svg>`);

  // The plan, and its inset of the pier.
  printed.push(`<div class="print" style="left:${MX}px;top:${MY}px">${map.svg}</div>`);
  const IN = { x: MX + 22, y: MY + MH - 22 - 340, w: 300, h: 340 };
  const inset = pierInset(IN.w, IN.h);
  printed.push(`<div class="print inset-at" style="left:${IN.x}px;top:${IN.y}px">${inset.svg}</div>`);

  // The title block and legend, in the water off the South Boston shore.
  const TB = { x: MX + 1170, y: MY + 800, w: 440, h: 284 };
  const L = (t: string, x: number, y: number, o: Parameters<typeof letter>[3]) => letter(t, x, y, o);
  const cx = TB.w / 2;
  const legend: [string, string][] = [
    [`<path d="M0 0H46" stroke="${MAP_RED}" stroke-width="4.6"/><circle cx="23" cy="0" r="4.2" fill="${PAPER}" stroke="${MAP_RED}" stroke-width="2"/>`, "ELEVATED LINES AND STATIONS"],
    [`<path d="M0 0H46" stroke="${MAP_RED}" stroke-width="4" stroke-dasharray="12 7"/>`, "TUNNEL"],
    [`<path d="M0 0H46" stroke="${INK}" stroke-width="1" stroke-dasharray="9 3"/>`, "STEAM RAILROADS"],
    [`<path d="M0 0H46" stroke="${INK}" stroke-width="1.1" stroke-dasharray="14 4 2 4"/>`, "HARBOR LINE"],
  ];
  const bar = [0, 1, 2, 3, 4].map((i) => `<rect x="${f(i * 38.3)}" y="0" width="38.3" height="6" fill="${i % 2 ? PAPER : INK}" stroke="${INK}" stroke-width=".8"/>`).join("");
  printed.push(`<svg class="print" style="left:${TB.x}px;top:${TB.y}px" width="${TB.w}" height="${TB.h}" viewBox="0 0 ${TB.w} ${TB.h}">
<rect x="1" y="1" width="${TB.w - 2}" height="${TB.h - 2}" fill="${PAPER}" stroke="${INK}" stroke-width="2.2"/>
<rect x="6" y="6" width="${TB.w - 12}" height="${TB.h - 12}" fill="none" stroke="${INK}" stroke-width=".8"/>
<g transform="translate(46 62)"><circle r="22" fill="none" stroke="${INK}" stroke-width="1"/><circle r="18.5" fill="none" stroke="${INK}" stroke-width=".6"/>
<path d="M0 -30L6 0L0 26L-6 0Z" fill="${PAPER}" stroke="${INK}" stroke-width="1"/><path d="M0 -30L6 0H-6Z" fill="${INK}"/><path d="M-26 0H26" stroke="${INK}" stroke-width=".7"/>${letter("N", 0, -38, { size: 9, bold: true, seed: 330 })}</g>
${L("PLAN", cx, 30, { size: 22, bold: true, spacing: 1.5, seed: 301 })}
${L("OF THE", cx, 54, { size: 8, spacing: 1.4, seed: 302 })}
${L(P.title.replace(/^Plan of the /, "").toUpperCase(), cx, 76, { size: 17, bold: true, spacing: 1.3, seed: 303 })}
${L(P.subtitle.toUpperCase(), cx, 99, { size: 10, spacing: 1.3, seed: 304 })}
<path d="M${cx - 60} 112H${cx + 60}" stroke="${INK}" stroke-width=".8"/>
${L(P.city.toUpperCase(), cx, 124, { size: 9, bold: true, spacing: 1.6, seed: 305 })}
${L(P.note.replace(/, with/, ",").split(",")[0].toUpperCase(), cx, 142, { size: 6.3, seed: 306 })}
${L("WITH CORRECTIONS TO 1923", cx, 154, { size: 6.3, seed: 307 })}
${legend.map(([sym, t], i) => `<g transform="translate(34 ${178 + i * 19})">${sym}</g>${L(t, 92, 178 + i * 19, { size: 7, anchor: "start", seed: 310 + i })}`).join("")}
<g transform="translate(${cx - 96} 260)">${bar}<path d="M0 6V10M76.6 6V10M153.2 6V10M191.5 6V10" stroke="${INK}" stroke-width=".8"/></g>
${L(P.scale.toUpperCase(), cx, 250, { size: 6.5, spacing: 1.3, seed: 320 })}
${[["0", 0], ["1000", 76.6], ["2000", 153.2], ["2500", 191.5]].map(([t, x], i) => L(String(t), cx - 96 + Number(x), 274, { size: 5.5, seed: 321 + i })).join("")}
</svg>`);

  // The margin: the publisher's imprint.
  printed.push(`<svg class="print" style="left:0;top:${MY + MH + 22}px" width="${W}" height="40" viewBox="0 0 ${W} 40">
${letter(P.publisher.toUpperCase(), W / 2, 14, { size: 7.5, spacing: 1.3, seed: 340 })}
${letter("COPYRIGHT 1923", MX, 14, { size: 6.5, anchor: "start", seed: 341 })}
${letter("PRICE 50 CENTS", MX + MW, 14, { size: 6.5, anchor: "end", seed: 342 })}</svg>`);

  /* ── in her hand ── */
  const RED: Hand = { ...CASSIE_NOTES, xHeight: 10.5, ink: "#8e1f18", wet: 0.9, seed: 3232 };
  const NOTES: Hand = { ...CASSIE_NOTES, xHeight: 9.4, seed: 3233, pen: 0.75, shade: 2.4 };
  const ink: string[] = [];
  const B = [MX + 1158, MY + 300, MX + 1612, MY + 776];
  let y = B[1] + 24;
  ink.push(place(write(PLAN.heading, { ...NOTES, xHeight: 14, capScale: 1.3 }, { flourish: "underline" }), B[0] + 4, y));
  y += 42;
  for (const [i, line] of PLAN.instructions.entries()) {
    const indent = i > 1 ? 14 : 0;
    for (const w of paragraph(line, NOTES, B[2] - B[0] - indent, { variant: i * 7 })) {
      ink.push(place(w, B[0] + indent, y));
      y += 25;
    }
    y += i === 1 ? 8 : 3;
  }
  y += 6;
  ink.push(place(write(PLAN.key, RED), B[0], y));
  const ini = write(PLAN.initials, { ...NOTES, xHeight: 14 }, { flourish: "hook" });
  ink.push(place(ini, B[2] - (ini.box[2] - ini.box[0]) - 8, y + 8));
  if (y > B[3]) throw new Error(`BV-032: instructions run to ${Math.round(y - MY)} (room to ${B[3] - MY})`);

  // Her route, the ring at the north end of the shed, and her note on it, on the plan …
  const ringAt = (c: Pt, rx: number, ry: number, seed: number): Pt[] =>
    Array.from({ length: 27 }, (_, i) => {
      const a = -2.2 + (i / 24) * Math.PI * 2.08 + seed * 0.1;
      const rr = 1 + Math.sin(i * 1.3 + seed) * 0.05 + i * 0.004;
      return [c[0] + Math.cos(a) * rx * rr, c[1] + Math.sin(a) * ry * rr];
    });
  const pen = { ...RED, xHeight: 6, pen: 1.5 };
  const v = at(...MARKS.vault);
  const note: Pt = [v[0] + 70, v[1] - 120];
  // … and on the inset: down Northern Avenue to the freight gates, and the same ring.
  const sn: Pt = [IN.x + inset.shedNorth[0], IN.y + inset.shedNorth[1]];
  const ph: Pt = [IN.x + inset.pierHead[0], IN.y + inset.pierHead[1]];
  ink.push(
    strokes(
      [
        draw(MARKS.route.map(([la, lo]) => at(la, lo)), pen, { dash: 10, seed: 2 }),
        draw(ringAt(v, 17, 15, 0), pen, { seed: 4 }),
        draw([[v[0] + 14, v[1] - 12], [v[0] + 44, v[1] - 52], [note[0] - 10, note[1] + 10]], { ...pen, xHeight: 4, pen: 1 }, { seed: 6 }),
        draw([[IN.x + 12, ph[1] + 22], [ph[0] - 40, ph[1] + 20], [ph[0] - 6, ph[1] + 12], [ph[0], ph[1] + 2], [ph[0] + 2, sn[1] + 30]], pen, { dash: 10, seed: 8 }),
        draw(ringAt(sn, 24, 18, 3), pen, { seed: 10 }),
      ].join(""),
      W,
      H,
    ),
  );
  ink.push(place(write(PLAN.marks.place, { ...RED, xHeight: 16, capScale: 1.3 }), note[0] - 4, note[1] + 4));
  ink.push(place(write(PLAN.marks.pier, RED), note[0] + 36, note[1] - 2, { rotate: -2 }));
  paragraph(PLAN.marks.placeNote, { ...RED, xHeight: 9.5 }, 230).forEach((w, i) => ink.push(place(w, note[0] + 36, note[1] + 22 + i * 22, { rotate: -2 })));
  ink.push(place(write(PLAN.marks.place, { ...RED, xHeight: 13, capScale: 1.3, seed: 3240 }), sn[0] + 34, sn[1] + 26));

  const sheet = `<section class="sheet chart">
  ${printed.join("")}
  ${ink.join("")}
  ${typedFooter(PLAN.classification, W, MY + MH + 64, 32)}
  <div class="fold v" style="left:${f(W / 2)}px"></div><div class="fold h" style="top:${f(H / 2)}px"></div>
  </section>`;

  const css = `
.sheet.chart{width:${W}px;height:${H}px;background:${PAPER}}
.sheet.chart::before{content:"";position:absolute;inset:0;pointer-events:none;z-index:6;background-image:${GRAIN};opacity:.16;mix-blend-mode:multiply}
.sheet.chart::after{content:"";position:absolute;inset:0;pointer-events:none;z-index:6;background-image:${MOTTLE};background-size:1700px 1700px;opacity:.5;mix-blend-mode:multiply;box-shadow:inset 0 0 120px rgba(110,76,30,.4)}
.print{position:absolute;z-index:1}
.print svg{display:block}
.inset-at{z-index:2;box-shadow:2px 3px 0 rgba(30,25,15,.18)}
.fold{position:absolute;z-index:7;pointer-events:none}
.fold.v{top:0;bottom:0;width:3px;background:rgba(255,255,255,.22);box-shadow:3px 0 5px rgba(50,40,25,.14)}
.fold.h{left:0;right:0;height:3px;background:rgba(255,255,255,.22);box-shadow:0 3px 5px rgba(50,40,25,.14)}
.hw{z-index:5}
${TYPE_CSS(FOOT_CELL, 15, "Courier", "#24202a")}
`;
  return page("BV-032", css, sheet);
}

/* ═════════════════════════════ BV-033 — the master register ═════════════════════════════ */

const STORY_COLORS: Record<StoryStatus, string> = { provisional: "rgba(240,200,40,.28)", reserved: "rgba(220,40,40,.24)", withheld: "rgba(60,80,200,.22)" };

/** Letters for the entries under the stain: nonsense, so nothing is under the damage to be read. */
function illegible(r: () => number, words: number) {
  const a = "aeinorsmuclhtvw";
  return Array.from({ length: words }, () => {
    const n = 4 + Math.floor(r() * 5);
    let s = "ABCDEFGHJKLMNPRSTW"[Math.floor(r() * 18)];
    for (let i = 1; i < n; i++) s += a[Math.floor(r() * a.length)];
    return s;
  }).join(" ");
}

/**
 * The register. With `proof`, the story team's review copy: each line tinted by its story status and the notes
 * printed beside the page. The proof is written to docs/review/ and never served to participants.
 */
export function masterRegister(proof = false) {
  const W = 1640;
  const H = 1250;
  const R = REGISTER;
  const r = rng(33);
  const hand: Hand = { ...CASSIE_NOTES, xHeight: 8.4, seed: 3301 };
  const COLS = [{ x: 64, w: 50 }, { x: 114, w: 264 }, { x: 378, w: 222 }, { x: 600, w: 160 }, { x: 760, w: 840 }];
  const TOP = 236;
  const ROW = 46;
  const ink: string[] = [];

  const title = write(R.title, { ...hand, xHeight: 13, capScale: 1.3, seed: 3302 }, { flourish: "underline" });
  ink.push(place(title, (W - (title.box[2] - title.box[0])) / 2, 92));
  const heading = write(R.heading, { ...hand, xHeight: 9.5, seed: 3303 });
  ink.push(place(heading, (W - (heading.box[2] - heading.box[0])) / 2, 132));
  R.custody.forEach((c, i) => {
    const w = write(c, { ...hand, seed: 3304 + i });
    ink.push(place(w, COLS[3].x + 10, 162 + i * 22));
  });
  // Column heads, in her hand, above the double rule.
  R.columns.forEach((c, i) => {
    const w = write(c, { ...hand, xHeight: 8.8, seed: 3310 + i });
    ink.push(place(w, COLS[i].x + (i === 0 ? 8 : 10), TOP - 14));
  });

  const stain: string[] = [];
  const proofBands: string[] = [];
  R.lines.forEach((line, i) => {
    const top = TOP + i * ROW;
    const base1 = top + 20;
    const base2 = top + 40;
    const v = i * 5;
    ink.push(place(write(`${line.no}.`, { ...hand, seed: 3400 + i }), COLS[0].x + 12, base1));
    ink.push(place(write(memberName(line.no), { ...hand, seed: 3500 + i }, { variant: v }), COLS[1].x + 8, base1));
    if (line.story === "withheld") {
      // Entries under the stain: written, then soaked until nothing can be read.
      const a = write(illegible(r, 2), { ...hand, seed: 3600 + i });
      const d = write(illegible(r, 1), { ...hand, seed: 3700 + i });
      stain.push(place(a, COLS[2].x + 8, base1, { filter: "soaked", opacity: 0.75 }));
      stain.push(place(d, COLS[3].x + 8, base1, { filter: "soaked", opacity: 0.75 }));
    } else {
      ink.push(place(write(line.assumed, { ...hand, seed: 3600 + i }, { variant: v }), COLS[2].x + 8, base1));
      const dest = paragraph(line.destination, { ...hand, seed: 3700 + i }, COLS[3].w - 14);
      dest.forEach((w, j) => ink.push(place(w, COLS[3].x + 8, base1 + j * 20)));
    }
    const instr = paragraph(line.instructions, { ...hand, seed: 3800 + i }, COLS[4].w - 20, { variant: v });
    if (instr.length > 2) throw new Error(`BV-033: instructions for No. ${line.no} need ${instr.length} lines`);
    instr.forEach((w, j) => ink.push(place(w, COLS[4].x + 8, j ? base2 : base1)));
    if (proof) proofBands.push(`<div class="band" style="top:${top + 2}px;height:${ROW - 2}px;background:${STORY_COLORS[line.story]}"></div>`);
  });
  const end = TOP + R.lines.length * ROW;

  // Closed: two strokes under the last line, and her entry.
  const closeRule = draw(
    [
      [COLS[0].x + 4, end + 6],
      [W / 2, end + 5],
      [COLS[4].x + COLS[4].w - 6, end + 7],
    ],
    { ...hand, xHeight: 4 },
    { seed: 9 },
  );
  const closeRule2 = draw(
    [
      [COLS[0].x + 4, end + 11],
      [W / 2, end + 10.5],
      [COLS[4].x + COLS[4].w - 6, end + 12],
    ],
    { ...hand, xHeight: 4 },
    { seed: 10 },
  );
  ink.push(strokes(closeRule + closeRule2, W, H));
  const closed = write(R.closed, { ...hand, seed: 3900 });
  ink.push(place(closed, COLS[4].x + 8, end + 44));
  const ini = write(R.initials, { ...hand, xHeight: 11, seed: 3901 }, { flourish: "hook" });
  ink.push(place(ini, COLS[4].x + COLS[4].w - 90, end + 50));
  if (end + 70 > H - 40) throw new Error("BV-033: register runs off the page");

  // The water damage: the stain itself, over Nos. 6–9 in the new-name and destination columns.
  const sRows = R.lines.map((l, i) => (l.story === "withheld" ? i : -1)).filter((i) => i >= 0);
  const sTop = TOP + sRows[0] * ROW - 18;
  const sBot = TOP + (sRows[sRows.length - 1] + 1) * ROW + 16;
  const sx0 = COLS[2].x - 26;
  const sx1 = COLS[3].x + COLS[3].w + 22;
  const blot = (() => {
    const cx = (sx0 + sx1) / 2;
    const cy = (sTop + sBot) / 2;
    const rx = (sx1 - sx0) / 2;
    const ry = (sBot - sTop) / 2;
    const pts: string[] = [];
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const k = 1 + Math.sin(a * 3 + 1) * 0.06 + Math.sin(a * 7) * 0.04 + (r() - 0.5) * 0.05;
      pts.push(`${f(cx + Math.cos(a) * rx * k)} ${f(cy + Math.sin(a) * ry * k)}`);
    }
    return `M${pts.join("L")}Z`;
  })();
  const stainSvg = `<svg class="stain" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>
  <filter id="tide" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".022" numOctaves="3" seed="8" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="34" xChannelSelector="R" yChannelSelector="G"/></filter>
  <radialGradient id="pool" cx=".45" cy=".5" r=".6"><stop offset="0" stop-color="#9c7b48" stop-opacity=".34"/><stop offset=".75" stop-color="#9c7b48" stop-opacity=".22"/><stop offset="1" stop-color="#7a5528" stop-opacity=".42"/></radialGradient></defs>
  <g filter="url(#tide)"><path d="${blot}" fill="url(#pool)"/><path d="${blot}" fill="none" stroke="#6e4a22" stroke-opacity=".5" stroke-width="2.4"/></g></svg>`;

  // Ledger ruling: blue lines, red columns, a double red rule under the heads.
  const ruling = `<svg class="rules" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  ${Array.from({ length: R.lines.length + 1 }, (_, i) => `<line x1="40" x2="${W - 40}" y1="${TOP + i * ROW + 0.5}" y2="${TOP + i * ROW + 0.5}" stroke="rgba(70,110,160,.42)" stroke-width="1"/>`).join("")}
  ${Array.from({ length: R.lines.length }, (_, i) => `<line x1="${COLS[4].x}" x2="${W - 40}" y1="${TOP + i * ROW + 23.5}" y2="${TOP + i * ROW + 23.5}" stroke="rgba(70,110,160,.2)" stroke-width=".8"/>`).join("")}
  <line x1="40" x2="${W - 40}" y1="${TOP - 4}" y2="${TOP - 4}" stroke="rgba(150,40,34,.7)" stroke-width="1.2"/><line x1="40" x2="${W - 40}" y1="${TOP - 1}" y2="${TOP - 1}" stroke="rgba(150,40,34,.7)" stroke-width="1.2"/>
  ${COLS.slice(1).map((c) => `<line x1="${c.x}" x2="${c.x}" y1="${TOP - 34}" y2="${end + 18}" stroke="rgba(150,40,34,.55)" stroke-width="1"/>`).join("")}
  </svg>`;

  const notes = proof
    ? `<aside class="proofnotes"><h2>BV-033 — story team review proof</h2><p>Not for participants. Never served. Tints show each line's story status (src/content/batch-05/documents.ts, REGISTER_LINES).</p>
    <p><span class="key" style="background:${STORY_COLORS.provisional}"></span> provisional — placeholder, confirm or replace<br><span class="key" style="background:${STORY_COLORS.reserved}"></span> reserved — the later story depends on this line<br><span class="key" style="background:${STORY_COLORS.withheld}"></span> withheld — under the water stain; nothing readable is there</p>
    <ol>${R.lines
      .filter((l) => l.story !== "provisional")
      .map((l) => `<li value="${l.no}"><b>${esc(memberName(l.no))}</b> — ${l.story}${l.assumed ? ` (as ${esc(l.assumed)}, ${esc(l.destination)})` : ""}. ${esc(l.storyNote ?? "")}</li>`)
      .join("")}</ol></aside>`
    : "";

  const sheet = `<section class="sheet ledger">
  ${ruling}
  ${proofBands.join("")}
  ${stain.join("")}
  ${ink.join("")}
  ${stainSvg}
  ${typedFooter(R.classification, W, H - 62, 33)}
  </section>`;

  const css = `
.sheet.ledger{width:${W}px;height:${H}px;background:radial-gradient(120% 90% at 50% 40%,rgba(255,252,238,.5),rgba(0,0,0,0) 70%),linear-gradient(180deg,#efe6cc,#e6d9b8)}
.sheet.ledger::before{content:"";position:absolute;inset:0;pointer-events:none;z-index:6;background-image:${GRAIN};opacity:.14;mix-blend-mode:multiply}
.sheet.ledger::after{content:"";position:absolute;inset:0;pointer-events:none;z-index:6;background-image:${MOTTLE};background-size:1700px 1700px;opacity:.45;mix-blend-mode:multiply;box-shadow:inset 0 0 90px rgba(120,88,40,.3),inset 26px 0 40px -20px rgba(60,40,15,.35)}
.rules{position:absolute;left:0;top:0;z-index:1}
.stain{position:absolute;left:0;top:0;z-index:4;mix-blend-mode:multiply;pointer-events:none}
.band{position:absolute;left:40px;right:40px;z-index:2;mix-blend-mode:multiply}
${TYPE_CSS(FOOT_CELL, 15, "Courier", "#24202a")}
.tl{z-index:7}
${proof ? `#stack{flex-direction:row;align-items:flex-start}
.proofnotes{width:560px;padding:28px 30px;background:#fbfaf6;color:#1b1b1b;font:14px/1.5 system-ui,sans-serif}
.proofnotes h2{margin:0 0 8px;font-size:18px;color:#a3201a}.proofnotes .key{display:inline-block;width:26px;height:12px;margin-right:8px;vertical-align:middle;border:1px solid #999}
.proofnotes li{margin-bottom:8px}` : ""}
`;
  return page(proof ? "BV-033 story proof" : "BV-033", css, sheet + notes);
}

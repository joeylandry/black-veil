/**
 * Batch 02 typesetting. Each function returns a complete HTML page for one artifact; build.ts renders it
 * to PDF and to a high-resolution image. Wording comes only from src/content/batch-02/documents.ts.
 *
 * Every page is made of fixed-size `.sheet` elements (one per printed page). Pages whose text flows
 * (the house book) are filled by a small paginator in the page itself, so nothing is ever cut off.
 */
import {
  ARTICLE_DISAPPEARANCE,
  ARTICLE_MASSACRE,
  HOUSE,
  HOUSE_BOOK,
  INVITATION,
  type Article,
} from "@/content/batch-02/documents";

const esc = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("'", "’");

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

function fontFaces() {
  const f = (family: string, file: string, weight = 400, style = "normal") =>
    `@font-face{font-family:"${family}";src:url("fonts/${file}") format("woff2");font-weight:${weight};font-style:${style};}`;
  return [
    f("Caslon", "libre-caslon-text-latin-400-normal.woff2"),
    f("Caslon", "libre-caslon-text-latin-400-italic.woff2", 400, "italic"),
    f("Caslon", "libre-caslon-text-latin-700-normal.woff2", 700),
    f("Fell", "im-fell-english-latin-400-normal.woff2"),
    f("Fell", "im-fell-english-latin-400-italic.woff2", 400, "italic"),
    f("Garamond", "eb-garamond-latin-400-normal.woff2"),
    f("Garamond", "eb-garamond-latin-400-italic.woff2", 400, "italic"),
    f("Garamond", "eb-garamond-latin-500-normal.woff2", 500),
    f("Garamond", "eb-garamond-latin-600-normal.woff2", 600),
    f("OldStandard", "old-standard-tt-latin-400-normal.woff2"),
    f("OldStandard", "old-standard-tt-latin-400-italic.woff2", 400, "italic"),
    f("OldStandard", "old-standard-tt-latin-700-normal.woff2", 700),
    f("Gothic", "league-gothic-latin-400-normal.woff2"),
    f("Blackletter", "unifrakturmaguntia-latin-400-normal.woff2"),
    f("Signature", "mrs-saint-delafield-latin-400-normal.woff2"),
  ].join("\n");
}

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
/* PDF: the paper is flattened to an image first (build.ts), so it prints as one compressed picture per page */
.sheet.bare > *:not(.fold){visibility:hidden}
.sheet.flat::before,.sheet.flat::after{display:none}
${css}
</style></head><body><div id="stack">${body}</div>${script}</body></html>`;
}

const GRAIN = `url("data:image/svg+xml,%3Csvg viewBox='0 0 220 220' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' seed='7'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.55'/%3E%3C/svg%3E")`;
const MOTTLE = `url("data:image/svg+xml,%3Csvg viewBox='0 0 600 600' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='m'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.012' numOctaves='3' seed='3'/%3E%3CfeColorMatrix values='0 0 0 0 .45 0 0 0 0 .33 0 0 0 0 .16 0 0 0 1.1 -.48'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23m)'/%3E%3C/svg%3E")`;

/* ═════════════════════════════ BV-010 — Rules of the House and Register ═════════════════════════════ */

export function houseBook() {
  const css = `
.sheet.book{width:816px;height:1056px;padding:70px 78px 64px;color:#2b241a;font-family:Caslon,serif;
  background:radial-gradient(120% 90% at 50% 38%,rgba(255,250,235,.55),rgba(0,0,0,0) 70%),linear-gradient(180deg,#eee4c9,#e4d6b4)}
.sheet.book::before{content:"";position:absolute;inset:0;pointer-events:none;background-image:${GRAIN};opacity:.17;mix-blend-mode:multiply}
.sheet.book::after{content:"";position:absolute;inset:0;pointer-events:none;background-image:${MOTTLE};background-size:900px 900px;opacity:.55;mix-blend-mode:multiply;box-shadow:inset 0 0 80px rgba(120,88,40,.28)}
.sheet.book .flow{position:relative;z-index:1;height:868px;overflow:hidden}
.sheet.book .foot{position:absolute;z-index:1;left:78px;right:78px;bottom:40px;display:flex;justify-content:space-between;align-items:baseline;font-size:11.5px}
.foot .cls{font-weight:700;letter-spacing:.32em;color:#6e2a20}
.foot .folio{font-style:italic;color:#5a4f3d;font-size:13px}
.runhead{position:absolute;z-index:1;top:40px;left:78px;right:78px;display:flex;justify-content:space-between;font-size:10.5px;letter-spacing:.28em;text-transform:uppercase;color:#5a4f3d;border-bottom:.75px solid rgba(60,45,25,.35);padding-bottom:5px}
/* title block */
.title{text-align:center}
.emblem{width:92px;height:92px;margin:0 auto 4px;background:url("work/emblem.png") center/contain no-repeat;filter:sepia(.35) contrast(1.05);mix-blend-mode:multiply;-webkit-mask-image:radial-gradient(circle,#000 52%,transparent 70%);mask-image:radial-gradient(circle,#000 52%,transparent 70%)}
.house{margin:0;font-size:36px;letter-spacing:.2em;font-weight:400;text-transform:uppercase;line-height:1.1}
.addr{margin:8px 0 0;font-size:14px;letter-spacing:.24em;text-transform:uppercase}
.est{margin:4px 0 0;font-style:italic;font-size:15px;letter-spacing:.08em}
.orn{display:flex;align-items:center;justify-content:center;gap:10px;margin:12px auto}
.orn i{display:block;width:120px;height:0;border-top:.9px solid #2b241a}
.orn b{display:block;width:7px;height:7px;transform:rotate(45deg);border:1px solid #2b241a}
.book-title{margin:0;font-size:17px;letter-spacing:.3em;text-transform:uppercase;line-height:1.5}
.book-title em{display:block;text-transform:none;letter-spacing:.05em;font-size:15px}
.private{margin:12px auto 0;max-width:470px;padding:7px 14px;border-top:1.5px solid #2b241a;border-bottom:1.5px solid #2b241a;font-style:italic;font-size:13px;line-height:1.5;text-align:center}
.decl{margin-top:18px;font-size:14.6px;line-height:1.56;text-align:justify;hyphens:auto}
.decl p{margin:0 0 8px;text-indent:2em}
.decl p:first-child{text-indent:0}
.decl p:first-child::first-letter{float:left;font-size:50px;line-height:.86;padding:5px 7px 0 0}
.given{margin:10px 0 0;font-style:italic;font-size:15px;text-indent:2em}
.sign{margin:0 0 0 auto;width:280px;text-align:center}
.sign .sig{font-family:Signature,cursive;font-size:44px;line-height:1.15;color:#1f2a40;transform:rotate(-2deg);margin-bottom:-4px}
.sign .who{border-top:.75px solid #2b241a;padding-top:3px;font-size:11.5px;letter-spacing:.28em;text-transform:uppercase}
/* rules */
.rules-head{text-align:center;margin:6px 0 18px}
.rules-head h2{margin:0;font-weight:400;font-size:24px;letter-spacing:.26em;text-transform:uppercase}
.art{margin:16px 0 6px;text-align:center;break-inside:avoid}
.art .n{font-size:12px;letter-spacing:.34em;text-transform:uppercase}
.art h3{margin:2px 0 0;font-weight:400;font-style:italic;font-size:17.5px}
.rule{display:grid;grid-template-columns:30px 1fr;margin:0 0 7px;font-size:14.8px;line-height:1.55;text-align:justify;hyphens:auto}
.rule span{font-size:13.5px;padding-top:1px}
/* register */
.reg-head{text-align:center;margin:0 0 10px}
.reg-head .house-sm{margin:0;font-size:12px;letter-spacing:.4em;text-transform:uppercase;color:#5a4f3d}
.reg-head h2{margin:4px 0 2px;font-size:26px;font-weight:400;letter-spacing:.08em}
.reg-head p{margin:0;font-style:italic;font-size:14px;color:#5a4f3d}
table.reg{width:100%;border-collapse:collapse;table-layout:fixed}
.reg th{padding:7px 6px;border-top:2px solid #7b2c24;border-bottom:2px solid #7b2c24;text-align:left;font-size:10.5px;font-weight:700;letter-spacing:.16em;text-transform:uppercase}
.reg td{height:34px;padding:2px 6px;border-bottom:1px solid rgba(60,95,140,.38);font-family:Fell,serif;font-style:italic;font-size:15.6px;line-height:1.12;color:#1f2a40;vertical-align:bottom}
.reg td.no,.reg th.no{width:38px;text-align:right;font-family:Caslon,serif;font-style:normal;font-size:12.5px;color:#5a4f3d;border-right:1px solid rgba(123,44,36,.55);padding-right:8px}
.reg th.nm{width:168px}.reg th.ad{width:86px}
.reg td.as{font-size:13.6px}
.reg td.ad,.reg th.ad{border-left:1px solid rgba(123,44,36,.55)}
.closing{margin:16px 8px 0 0;text-align:right;font-family:Fell,serif;font-style:italic;font-size:17px;color:#1f2a40}
.closing b{font-weight:400;margin-left:14px}
`;

  const blocks: string[] = [];
  // Title and declaration
  blocks.push(`<div class="title">
    <div class="emblem"></div>
    <h1 class="house">${esc(HOUSE.name)}</h1>
    <p class="addr">No. ${esc(HOUSE.street)} &middot; ${esc(HOUSE.city)}</p>
    <p class="est">Established ${HOUSE.establishedRoman}</p>
    <div class="orn"><i></i><b></b><i></i></div>
    <p class="book-title">${esc(HOUSE_BOOK.titleLines[0])}<em>${esc(HOUSE_BOOK.titleLines[1])}</em>${esc(HOUSE_BOOK.titleLines[2])}</p>
    <p class="private">${esc(HOUSE_BOOK.privateNotice)}</p>
  </div>`);
  blocks.push(`<div class="decl">${HOUSE_BOOK.declaration.map((p) => `<p>${esc(p)}</p>`).join("")}<p class="given">${esc(HOUSE_BOOK.given)}</p></div>`);
  blocks.push(`<div class="sign"><div class="sig">${esc(HOUSE.proprietress)}</div><div class="who">${esc(HOUSE_BOOK.signatureTitle)}</div></div>`);
  blocks.push(`<!--break-->`);
  blocks.push(`<div class="rules-head"><h2>Rules of the House</h2></div>`);
  let n = 0;
  HOUSE_BOOK.articles.forEach((a, i) => {
    blocks.push(`<div class="art" data-keep-next><div class="n">Article ${ROMAN[i]}</div><h3>${esc(a.heading)}</h3></div>`);
    for (const r of a.rules) {
      n += 1;
      blocks.push(`<div class="rule"><span>${n}.</span><div>${esc(r)}</div></div>`);
    }
  });
  blocks.push(`<!--break-->`);
  const reg = HOUSE_BOOK.register;
  blocks.push(`<div class="reg-head" data-keep-next><p class="house-sm">${esc(HOUSE.name)}</p><h2>${esc(reg.heading)}</h2><p>${esc(reg.subheading)}</p></div>`);
  blocks.push(`<table class="reg"><thead><tr><th class="no">${reg.columns[0]}</th><th class="nm">${reg.columns[1]}</th><th>${reg.columns[2]}</th><th class="ad">${reg.columns[3]}</th></tr></thead><tbody>${reg.entries
    .map((e) => `<tr><td class="no">${e.no}</td><td>${esc(e.name)}</td><td class="as">${esc(e.association)}</td><td class="ad">${esc(e.admitted)}</td></tr>`)
    .join("")}</tbody></table>`);
  blocks.push(`<p class="closing">${esc(reg.closingNote)}<b>${esc(reg.closingInitials)}</b></p>`);

  const template = JSON.stringify(blocks);
  // The paginator: pours blocks into fixed pages; an article heading never ends a page.
  const script = `<script>
(function(){
  const blocks = ${template};
  const stack = document.getElementById('stack');
  let folio = 0;
  function newSheet(first){
    folio++;
    const s = document.createElement('section');
    s.className = 'sheet book';
    s.innerHTML = (first ? '' : '<div class="runhead"><span>${esc(HOUSE.name)}</span><span>${esc(HOUSE.street)}</span></div>') +
      '<div class="flow"></div><div class="foot"><span class="cls">BLACK VEIL CONFIDENTIAL</span><span class="folio">' + folio + '</span></div>';
    stack.appendChild(s);
    return s.querySelector('.flow');
  }
  let flow = newSheet(true);
  const over = (f) => f.scrollHeight > f.clientHeight + 0.5;
  for (let i = 0; i < blocks.length; i++) {
    if (blocks[i] === '<!--break-->') { flow = newSheet(false); continue; }
    const t = document.createElement('template'); t.innerHTML = blocks[i].trim();
    const el = t.content.firstElementChild;
    flow.appendChild(el);
    if (over(flow)) {
      flow.removeChild(el);
      // keep an article heading with its first rule
      const prev = flow.lastElementChild;
      flow = newSheet(false);
      if (prev && prev.hasAttribute('data-keep-next')) { prev.remove(); flow.appendChild(prev); }
      flow.appendChild(el);
      if (over(flow)) { document.body.dataset.overflow = 'block ' + i + ' does not fit on a page'; }
    }
  }
  document.body.dataset.ready = '1';
})();
</script>`;
  return page("BV-010 — The Black Veil: Rules of the House and Register of Members", css, "", script);
}

/* ═════════════════════════════════════ BV-011 — the invitation ═════════════════════════════════════ */

export function invitation() {
  const ornament = (y: number, w = 200) =>
    `<div class="iorn" style="top:${y}px"><i style="width:${w / 2}px"></i><b></b><i style="width:${w / 2}px"></i></div>`;
  const line = (y: number, cls: string, text: string) => `<p class="${cls}" style="top:${y}px">${text}</p>`;
  const css = `
.sheet.inv{width:1024px;height:1536px;background:url("work/invitation-plate.png") 0 0/1024px 1536px no-repeat}
.ink{position:absolute;inset:0;color:#211b14;filter:url(#rough) blur(.35px);opacity:.93}
.ink p{position:absolute;left:0;right:0;margin:0;text-align:center;line-height:1;white-space:nowrap}
.caps{font-family:Garamond,serif;font-weight:500;text-transform:uppercase}
.date{font-size:28.5px;font-weight:600;letter-spacing:.2em}
.place{font-family:Garamond,serif;font-style:italic;font-size:22px;letter-spacing:.24em;text-transform:uppercase}
.part{font-family:Garamond,serif;font-style:italic;font-size:27px;letter-spacing:.03em}
.host{font-family:Garamond,serif;font-style:italic;font-size:30px;letter-spacing:.04em}
.small{font-size:15.5px;letter-spacing:.3em}
.small .bar{display:inline-block;width:1.2px;height:22px;background:#211b14;vertical-align:-5px;margin:0 34px}
.corner{position:absolute;width:240px;text-align:center}
.corner p{position:static;margin:0;white-space:nowrap}
.corner .c1{font-family:Garamond,serif;font-weight:500;font-size:14px;letter-spacing:.28em;text-transform:uppercase}
.corner .c2{font-family:Garamond,serif;font-style:italic;font-size:16.5px;letter-spacing:.12em;margin-top:9px}
.corner .c2.caps{font-style:normal;font-weight:500;font-size:14px;letter-spacing:.28em;text-transform:uppercase}
.corner .iorn{position:static;margin:20px auto 0}
.iorn{position:absolute;left:0;right:0;display:flex;align-items:center;justify-content:center;gap:5px}
.iorn i{display:block;height:0;border-top:1.3px solid #211b14}
.iorn b{display:block;width:8px;height:8px;transform:rotate(45deg);border:1.4px solid #211b14;background:radial-gradient(circle,#211b14 0 1.6px,transparent 2px)}
`;
  const I = INVITATION;
  const body = `<section class="sheet inv"><div class="ink">
    <div class="corner" style="left:105px;top:161px"><p class="c1">${esc(I.cornerLeft[0])}</p><p class="c2">${esc(I.cornerLeft[1])}</p>${ornament(0, 76)}</div>
    <div class="corner" style="left:690px;top:161px"><p class="c1">${esc(I.cornerRight[0])}</p><p class="c2 caps">${esc(I.cornerRight[1])}</p>${ornament(0, 76)}</div>
    ${line(886, "caps date", esc(I.date))}
    ${line(933, "place", esc(I.place))}
    ${ornament(985, 200)}
    ${I.particulars.map((p, i) => line(1019 + i * 41, "part", esc(p))).join("")}
    ${ornament(1194, 120)}
    ${line(1218, "host", esc(I.host))}
    ${line(1258, "caps small", esc(I.hostTitle))}
    ${line(1298, "caps small", `${esc(I.dress[0])}<span class="bar"></span>${esc(I.dress[1])}`)}
    ${line(1338, "caps small", esc(I.admission))}
    ${ornament(1380, 200)}
  </div></section>
  <svg width="0" height="0" style="position:absolute"><filter id="rough"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="1.4"/></filter></svg>`;
  return page("BV-011 — All Hallows' Eve Masquerade, 1924", css, body, `<script>document.body.dataset.ready='1'</script>`);
}

/* ══════════════════════════════════════ BV-012 / BV-013 — newspapers ══════════════════════════════════════ */

function newspaper(a: Article, code: string) {
  const css = `
.sheet.news{width:820px;min-height:1080px;padding:22px 28px 30px;color:#1b1a17;font-family:OldStandard,serif;
  background:linear-gradient(90deg,transparent 49.75%,rgba(70,62,46,.13) 50%,transparent 50.25%),radial-gradient(circle at 15% 20%,rgba(110,88,48,.08),transparent 25%),radial-gradient(130% 100% at 50% 45%,rgba(0,0,0,0) 62%,rgba(120,96,52,.22)),#e2ddce;
  border:1px solid #8d8675;box-shadow:inset 0 0 55px rgba(66,55,35,.16)}
.sheet.news::before{content:"";position:absolute;inset:0;pointer-events:none;opacity:.2;background-image:${GRAIN};mix-blend-mode:multiply;z-index:3}
.sheet.news::after{content:"";position:absolute;inset:0;pointer-events:none;background-image:${MOTTLE};background-size:1000px 1000px;opacity:.28;mix-blend-mode:multiply;z-index:3}
.fold{position:absolute;top:0;bottom:0;left:49.8%;width:2px;background:rgba(255,255,255,.28);box-shadow:-2px 0 3px rgba(50,40,25,.09);z-index:2}
.mast{position:relative;text-align:center;border-top:3px solid #1b1a17;border-bottom:4px double #1b1a17}
.mast .ed{margin:4px 0 0;font-size:9px;font-weight:700;letter-spacing:.16em;text-transform:uppercase}
.mast .top{display:grid;grid-template-columns:104px minmax(0,1fr) 104px;align-items:center;gap:10px;margin:3px 0 5px}
.mast h1{margin:0;font-family:Blackletter,serif;font-weight:400;font-size:43px;line-height:1.05;letter-spacing:.005em;white-space:nowrap}
.mast .ear{padding:5px 6px;border:1px solid #1b1a17;font-size:8.6px;line-height:1.25;text-align:center;text-transform:uppercase;letter-spacing:.04em}
.mast .row{display:flex;justify-content:space-between;padding:4px 0;border-top:1px solid #1b1a17;font-size:10px;font-weight:700;letter-spacing:.06em;text-transform:uppercase}
.lead{padding:12px 0 10px;text-align:center;border-bottom:2px solid #1b1a17}
.lead h2{margin:0;font-family:Gothic,sans-serif;font-weight:400;font-size:92px;line-height:.9;letter-spacing:.012em;text-transform:uppercase}
.lead .d1{margin:8px auto 0;max-width:720px;font-weight:700;font-size:25px;line-height:1.05;text-transform:uppercase;letter-spacing:.01em}
.lead .rule{width:120px;margin:8px auto 0;border-top:1px solid #1b1a17}
.lead .d2{margin:7px auto 0;max-width:640px;font-size:14.5px;line-height:1.25}
.cols{display:grid;grid-template-columns:1fr 1.15fr .82fr;gap:12px;padding-top:12px;align-items:stretch}
.copy{grid-column:1;grid-row:1;font-size:11.9px;line-height:1.3;text-align:justify;hyphens:auto}
.copy p{margin:0 0 7px;text-indent:1.1em}
.copy p.first{text-indent:0}
.copy p.first::first-letter{float:left;font-size:44px;line-height:.78;padding:4px 5px 0 0;font-weight:700}
.photo{grid-column:2;grid-row:1;display:flex;flex-direction:column;margin:0;border:1px solid #1b1a17;padding:4px;background:#c8c3b6}
.photo .frame{position:relative;overflow:hidden;flex:1 1 auto;min-height:260px;background:#2a2620}
.photo img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:grayscale(1) sepia(.18) contrast(1.06) brightness(.98)}
.photo .frame::after{content:"";position:absolute;inset:0;background-image:radial-gradient(rgba(20,18,14,.55) 32%,transparent 36%);background-size:3px 3px;opacity:.22;mix-blend-mode:multiply}
.photo figcaption{padding:5px 3px 1px;font-size:9.4px;line-height:1.25;font-weight:700;text-transform:uppercase;text-align:left}
.side{grid-column:3;grid-row:1 / 3;border-left:1px solid #1b1a17;padding-left:11px}
.side .sf{border-bottom:0 !important}
.side .sf h5{margin:0 0 3px;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;text-align:center}
.side .sf p{font-style:italic;font-size:10.4px}
.side div{padding-bottom:9px;margin-bottom:9px;border-bottom:1px solid #1b1a17}
.side h4{margin:0 0 4px;font-weight:700;font-size:14.5px;line-height:1.02;text-transform:uppercase;text-align:center}
.side h4::after{content:"";display:block;width:44px;margin:5px auto 0;border-top:.8px solid #1b1a17}
.side p{margin:0;font-size:11px;line-height:1.28;text-align:justify;hyphens:auto}
.more{grid-column:1 / 3;grid-row:2;columns:2;column-gap:14px;column-rule:1px solid #1b1a17;font-size:11.9px;line-height:1.3;text-align:justify;hyphens:auto;border-top:1px solid #1b1a17;padding-top:9px}
.more p{margin:0 0 7px;text-indent:1.1em}
.jump{margin:4px 0 0;text-align:right;font-style:italic;font-size:10.5px;text-indent:0 !important;break-inside:avoid}
.filler{break-inside:avoid;margin-top:8px;padding-top:6px;border-top:1px dashed #1b1a17}
.filler h5{margin:0 0 3px;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase}
.filler p{margin:0;font-style:italic;font-size:10.4px;line-height:1.3;text-indent:0}
.ads{display:grid;grid-template-columns:repeat(3,1fr);gap:9px;margin-top:14px;padding-top:10px;border-top:4px double #1b1a17}
.ads div{min-height:78px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:8px;border:2px solid #1b1a17;text-align:center;text-transform:uppercase}
.ads strong{font-family:Gothic,sans-serif;font-weight:400;font-size:25px;letter-spacing:.04em}
.ads span{font-size:9px;letter-spacing:.08em}
`;
  const [first, ...rest] = a.body;
  const body = `<section class="sheet news" data-code="${code}"><div class="fold"></div>
  <header class="mast">
    <p class="ed">${esc(a.edition)}</p>
    <div class="top"><div class="ear">${esc(a.ears[0])}</div><h1>${esc(a.masthead)}</h1><div class="ear">${esc(a.ears[1])}</div></div>
    <div class="row"><span>${esc(a.dayDate)}</span><span>${esc(a.place)}</span></div>
  </header>
  <section class="lead">
    <h2>${esc(a.headline)}</h2>
    <p class="d1">${esc(a.decks[0])}</p>
    <div class="rule"></div>
    <p class="d2">${esc(a.decks[1])}</p>
  </section>
  <div class="cols">
    <div class="copy" id="copy"><p class="first">${esc(first)}</p>${rest.map((p) => `<p>${esc(p)}</p>`).join("")}</div>
    <figure class="photo" id="photo"><div class="frame"><img src="${a.image.file}" style="object-position:${a.image.focal}" alt=""></div><figcaption>${esc(a.image.caption)}</figcaption></figure>
    <aside class="side" id="side">${a.side.map((s) => `<div><h4>${esc(s.headline)}</h4><p>${esc(s.body)}</p></div>`).join("")}<div class="sf"><h5>${esc(a.filler.headline)}</h5><p>${esc(a.filler.body)}</p></div></aside>
    <div class="more" id="more"></div>
  </div>
  <footer class="ads">${a.ads.map((d) => `<div><strong>${esc(d.head)}</strong><span>${esc(d.line)}</span></div>`).join("")}</footer>
  </section>`;
  // Paragraphs that do not fit beside the photograph continue below it, in two columns.
  const script = `<script>
(async function(){
  await document.fonts.ready;
  await Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
  const copy = document.getElementById('copy'), more = document.getElementById('more'), photo = document.getElementById('photo');
  const target = ${a === ARTICLE_DISAPPEARANCE ? 470 : 430};
  while (copy.children.length > 2 && copy.scrollHeight > target) more.prepend(copy.lastElementChild);
  more.insertAdjacentHTML('beforeend', '<p class="jump">${esc(a.jump)}</p>');
  document.body.dataset.ready = '1';
})();
</script>`;
  return page(`${code} — ${a.masthead}, ${a.dayDate}`, css, body, script);
}

export const massacreArticle = () => newspaper(ARTICLE_MASSACRE, "BV-012");
export const disappearanceArticle = () => newspaper(ARTICLE_DISAPPEARANCE, "BV-013");

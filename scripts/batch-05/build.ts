/**
 * Builds the five Batch 05 artifacts (closing the house, BV-029 … BV-033) from src/content/batch-05/documents.ts:
 *
 *   db/evidence/batch-05/bv-0NN.pdf   print-ready PDF (vector type and handwriting; one page per printed page)
 *   db/evidence/batch-05/bv-0NN.jpg   high-resolution image (2×), the file the Evidence Archive shows
 *   docs/review/bv-033-story-proof.jpg  the story team's review copy of the register (never served)
 *
 * Usage: npm run evidence:build:05
 *
 * Needs Playwright with Chromium (not a project dependency: `npx playwright install chromium` if missing),
 * and python3 with Pillow for the house device cropped from the 1924 invitation artwork.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { batch05Fingerprint } from "@/content/batch-05/fingerprint";
import { agreement, bureauMemo, closureMemo, gatheringPlan, masterRegister } from "./templates";

const require = createRequire(import.meta.url);
// Playwright is resolved at run time (it is a build tool here, not a project dependency), so it is untyped.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { chromium } = require("playwright") as { chromium: any };

const ROOT = process.cwd();
const ASSETS = path.join(ROOT, "scripts/batch-05/assets");
const WORK = path.join(ASSETS, "work");
const OUT = path.join(ROOT, "db/evidence/batch-05");
const REVIEW = path.join(ROOT, "docs/review");
const SCALE = 2;

/** `scale`: device pixels per CSS pixel for the image; `pdfScale`: the PDF page as a fraction of the sheet. */
type Job = { code: string; html: () => string; scale?: number; pdfScale?: number };

const JOBS: Job[] = [
  { code: "BV-029", html: bureauMemo },
  { code: "BV-030", html: closureMemo },
  { code: "BV-031", html: agreement },
  // The 1924 map is laid out at its own pixel size (2375 × 3500) and printed at about 12 × 18 in.
  { code: "BV-032", html: gatheringPlan, scale: 1, pdfScale: 0.5 },
  { code: "BV-033", html: () => masterRegister(false) },
];

const only = process.argv.find((a) => /^BV-\d{3}$/i.test(a))?.toUpperCase();

function prepareWorkFiles() {
  mkdirSync(WORK, { recursive: true });
  // The house device: the emblem of the original invitation (Batch 04), for the letterhead and the seal.
  const emblem = path.join(WORK, "emblem.png");
  if (!existsSync(emblem) || process.argv.includes("--fresh")) {
    execFileSync("python3", [
      "-I",
      "-c",
      "import sys;from PIL import Image;Image.open(sys.argv[1]).crop((380,74,646,350)).save(sys.argv[2])",
      path.join(ROOT, "scripts/batch-04/assets/invitation-1924-original.png"),
      emblem,
    ]);
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function render(browser: { newContext: (o: object) => Promise<any> }, code: string, html: string, outImage: string, outPdf?: string, job: Partial<Job> = {}) {
  const htmlPath = path.join(ASSETS, `_${code.toLowerCase().replace(/\s+/g, "-")}.html`);
  writeFileSync(htmlPath, html);
  const context = await browser.newContext({ viewport: { width: 1200, height: 1200 }, deviceScaleFactor: job.scale ?? SCALE });
  const page = await context.newPage();
  await page.goto(`file://${htmlPath}`);
  await page.waitForFunction(() => document.body.dataset.ready === "1", null, { timeout: 120_000 });
  const overflow = await page.evaluate(() => document.body.dataset.overflow);
  if (overflow) throw new Error(`${code}: ${overflow}`);
  const sheets = await page.locator(".sheet").count();
  await page.evaluate(() => {
    const s = document.getElementById("stack")!;
    s.style.padding = "0";
    s.style.gap = "24px";
  });
  await page.locator("#stack").screenshot({ path: outImage, type: "jpeg", quality: 88 });
  const size = await page.locator(".sheet").first().boundingBox();

  if (outPdf) {
    // PDF: one sheet per page, at the sheet's own size. Each sheet's paper is first flattened to a JPEG, so the
    // PDF stays small while type and handwriting stay vector.
    const slug = path.basename(outPdf, ".pdf");
    for (let i = 0; i < sheets; i++) {
      const paper = path.join(WORK, `${slug}-paper-${i + 1}.jpg`);
      await page.evaluate((n: number) => document.querySelectorAll(".sheet")[n].classList.add("bare"), i);
      await page.locator(".sheet").nth(i).screenshot({ path: paper, type: "jpeg", quality: 84 });
      await page.evaluate(
        ([n, src]: readonly [number, string]) => {
          const s = document.querySelectorAll<HTMLElement>(".sheet")[n as number];
          s.classList.remove("bare");
          s.classList.add("flat");
          s.style.background = `url("${src}") 0 0 / 100% 100% no-repeat`;
        },
        [i, `work/${path.basename(paper)}`] as const,
      );
    }
    await page.evaluate(() => document.body.classList.add("print"));
    await page.emulateMedia({ media: "print" });
    const k = job.pdfScale ?? 1;
    await page.pdf({
      path: outPdf,
      width: `${Math.round(size!.width * k)}px`,
      height: `${Math.round(size!.height * k)}px`,
      scale: k,
      printBackground: true,
      margin: { top: "0", right: "0", bottom: "0", left: "0" },
    });
  }
  await context.close();
  console.log(`${code}: ${sheets} page(s), ${Math.round(size!.width)}×${Math.round(size!.height)} → ${path.relative(ROOT, outImage)}`);
}

async function main() {
  prepareWorkFiles();
  mkdirSync(OUT, { recursive: true });
  mkdirSync(REVIEW, { recursive: true });
  const browser = await chromium.launch();
  try {
    for (const job of JOBS) {
      if (only && job.code !== only) continue;
      const slug = job.code.toLowerCase();
      await render(browser, job.code, job.html(), path.join(OUT, `${slug}.jpg`), path.join(OUT, `${slug}.pdf`), job);
    }
    if (!only || only === "BV-033") await render(browser, "BV-033 proof", masterRegister(true), path.join(REVIEW, "bv-033-story-proof.jpg"));
    if (!only) {
      writeFileSync(
        path.join(OUT, "manifest.json"),
        JSON.stringify({ fingerprint: batch05Fingerprint(ROOT), files: JOBS.map((j) => j.code.toLowerCase()) }, null, 2) + "\n",
      );
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

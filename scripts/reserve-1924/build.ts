/**
 * Builds the four 1924 reserve artifacts (BV-010 … BV-013) from src/content/reserve-1924/documents.ts:
 *
 *   db/evidence/reserve-1924/bv-0NN.pdf   print-ready PDF (vector text; one page per printed page)
 *   db/evidence/reserve-1924/bv-0NN.jpg   high-resolution image (2×), the file the Evidence Archive shows
 *
 * Usage: npm run evidence:build:1924
 *
 * Needs Playwright with Chromium (not a project dependency: `npx playwright install chromium` if missing),
 * and python3 with numpy and Pillow for the invitation plate (scripts/reserve-1924/invitation-plate.py).
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, existsSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { reserve1924Fingerprint } from "@/content/reserve-1924/fingerprint";
import { disappearanceArticle, houseBook, invitation, massacreArticle } from "./templates";

const require = createRequire(import.meta.url);
// Playwright is resolved at run time (it is a build tool here, not a project dependency), so it is untyped.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { chromium } = require("playwright") as { chromium: any };

const ROOT = process.cwd();
const ASSETS = path.join(ROOT, "scripts/reserve-1924/assets");
const WORK = path.join(ASSETS, "work");
const OUT = path.join(ROOT, "db/evidence/reserve-1924");
const SCALE = 2;

type Job = {
  code: string;
  html: () => string;
  /** PDF page scale: the invitation is laid out at the artwork's own pixel size and printed at 6.4 × 9.6 in. */
  pdfScale?: number;
};

const JOBS: Job[] = [
  { code: "BV-010", html: houseBook },
  { code: "BV-011", html: invitation, pdfScale: 0.6 },
  { code: "BV-012", html: massacreArticle },
  { code: "BV-013", html: disappearanceArticle },
];

function prepareWorkFiles() {
  mkdirSync(WORK, { recursive: true });
  const original = path.join(ASSETS, "invitation-1924-original.png");
  const plate = path.join(WORK, "invitation-plate.png");
  if (!existsSync(plate) || statSync(plate).mtimeMs < statSync(original).mtimeMs || process.argv.includes("--fresh")) {
    execFileSync("python3", ["-I", path.join(ROOT, "scripts/reserve-1924/invitation-plate.py"), original, plate], { stdio: "inherit" });
  }
  // Photographs for the newspapers, as JPEG so the PDFs embed them compactly.
  for (const name of ["raid-photograph", "cassie-castello-portrait"]) {
    const jpg = path.join(WORK, `${name}.jpg`);
    if (!existsSync(jpg) || process.argv.includes("--fresh")) {
      execFileSync("python3", ["-I", "-c", "import sys;from PIL import Image;Image.open(sys.argv[1]).convert('RGB').save(sys.argv[2],quality=90)", path.join(ASSETS, `${name}.png`), jpg]);
    }
  }
  // The house device for the title page of the house book: the emblem of the original invitation.
  const emblem = path.join(WORK, "emblem.png");
  if (!existsSync(emblem) || process.argv.includes("--fresh")) {
    execFileSync("python3", [
      "-I",
      "-c",
      "import sys;from PIL import Image;Image.open(sys.argv[1]).crop((380,74,646,350)).save(sys.argv[2])",
      original,
      emblem,
    ]);
  }
}

async function main() {
  prepareWorkFiles();
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  try {
    for (const job of JOBS) {
      const slug = job.code.toLowerCase();
      const htmlPath = path.join(ASSETS, `_${slug}.html`);
      writeFileSync(htmlPath, job.html());
      const url = `file://${htmlPath}`;

      // Image: the sheets at 2×. Multi-page documents stand as a column of pages.
      const context = await browser.newContext({ viewport: { width: 1200, height: 1200 }, deviceScaleFactor: SCALE });
      const page = await context.newPage();
      await page.goto(url);
      await page.waitForFunction(() => document.body.dataset.ready === "1", null, { timeout: 60_000 });
      await page.evaluate(() => document.fonts.ready);
      const overflow = await page.evaluate(() => document.body.dataset.overflow);
      if (overflow) throw new Error(`${job.code}: ${overflow}`);
      const sheets = await page.locator(".sheet").count();
      await page.evaluate(() => {
        const s = document.getElementById("stack")!;
        s.style.padding = "0";
        s.style.gap = "24px";
      });
      await page.locator("#stack").screenshot({ path: path.join(OUT, `${slug}.jpg`), type: "jpeg", quality: 88 });
      const size = await page.locator(".sheet").first().boundingBox();

      // PDF: one sheet per page, at the sheet's own size. Each sheet's paper (grain, mottling, the
      // photograph-free ground) is first flattened to a JPEG, so the PDF stays small while the type stays vector.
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
        path: path.join(OUT, `${slug}.pdf`),
        width: `${Math.round(size!.width * k)}px`,
        height: `${Math.round(size!.height * k)}px`,
        scale: k,
        printBackground: true,
        margin: { top: "0", right: "0", bottom: "0", left: "0" },
      });
      await context.close();
      console.log(`${job.code}: ${sheets} page(s), ${Math.round(size!.width)}×${Math.round(size!.height)} → ${slug}.pdf, ${slug}.jpg`);
    }
    writeFileSync(
      path.join(OUT, "manifest.json"),
      JSON.stringify({ fingerprint: reserve1924Fingerprint(ROOT), files: JOBS.map((j) => j.code.toLowerCase()) }, null, 2) + "\n",
    );
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

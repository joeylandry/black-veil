# Letter skeletons for the drawn handwriting of Batch 05

Each file is an SVG font of single-line letter skeletons (centre lines, not outlines). scripts/batch-05/hand.ts
draws them with a simulated pen (nib, pressure, slant, tremor, the writer's own distortions), so no hand is a font.
scripts/batch-05/writers.ts gives each of the twenty members a skeleton of their own.

Plotter alphabets (already single-line):

- HersheyScript1 — the Hershey fonts, Dr. A. V. Hershey (U.S. National Bureau of Standards); public domain.
- HersheySans1 — the Hershey simplex roman, same source and terms. Not a hand: it is the alphabet the map
  draftsman letters BV-032's printed plan over (scripts/batch-05/map.ts), drawn with a steady pen.
  Taken from the hersheytext package (Evil Mad Scientist Laboratories; MIT License).
- EMSAllure, EMSFelix — Evil Mad Scientist Laboratories single-line fonts; SIL Open Font License 1.1.

Traced from script typefaces by scripts/batch-05/tools/trace-skeletons.py (rendered, skeletonized and
re-joined into strokes; only the centre lines are kept). The source faces were obtained from the Fontsource
npm packages and are licensed under the SIL Open Font License 1.1, which permits derived fonts (the derived
skeletons keep that licence; copyright remains with the authors):

- AlexBrush, Arizonia, Italianno, MsMadi, RougeScript, Ruthie — TypeSETit (Robert Leuschke)
- PinyonScript — Nicole Fally
- Tangerine — Toshi Omagari
- DrSugiyama, HerrVonMuellerhoff, MissFajardose, MrBedfort, MrsSaintDelafield — Sudtipos (Alejandro Paul)
- DawningOfANewDay, Zeyada — Kimberly Geswein
- EuphoriaScript — Sabrina Mariela Lopez
- Meddon — Vernon Adams
- Sacramento — Brian J. Bonislawsky (Astigmatic)

And one under the Apache License 2.0:

- HomemadeApple — Font Diner

The traced skeletons are named by number, not after their sources (the licence reserves the source names):

| Skeleton | Traced from |
|---|---|
| traced-01 | AlexBrush |
| traced-02 | Arizonia |
| traced-03 | DawningOfANewDay |
| traced-04 | DrSugiyama |
| traced-05 | EuphoriaScript |
| traced-06 | HerrVonMuellerhoff |
| traced-07 | HomemadeApple |
| traced-08 | Italianno |
| traced-09 | Meddon |
| traced-10 | MissFajardose |
| traced-11 | MrBedfort |
| traced-12 | MrsSaintDelafield |
| traced-13 | MsMadi |
| traced-14 | PinyonScript |
| traced-15 | RougeScript |
| traced-16 | Ruthie |
| traced-17 | Sacramento |
| traced-18 | Tangerine |
| traced-19 | Zeyada |

Usage of the tracer: `python3 -I scripts/batch-05/tools/trace-skeletons.py <font.woff2> <out.svg> <Name>`
(needs scikit-image, fontTools with brotli, and Pillow).

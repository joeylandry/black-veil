/** Line diff (LCS) used by the repository browser, the simulated Git terminal and pull-request review. */

export type DiffLine = { op: " " | "+" | "-"; text: string; oldNo: number | null; newNo: number | null };
export type Hunk = { oldStart: number; oldLines: string[]; newLines: string[] };

export function splitLines(text: string) {
  return text.replace(/\r\n/g, "\n").replace(/\n$/, "").split("\n");
}

export function diffLines(oldText: string, newText: string): DiffLine[] {
  const a = oldText === "" ? [] : splitLines(oldText);
  const b = newText === "" ? [] : splitLines(newText);
  const n = a.length;
  const m = b.length;
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) {
      out.push({ op: " ", text: a[i], oldNo: i + 1, newNo: j + 1 });
      i++;
      j++;
    } else if (j < m && (i >= n || lcs[i][j + 1] >= lcs[i + 1][j])) {
      out.push({ op: "+", text: b[j], oldNo: null, newNo: j + 1 });
      j++;
    } else {
      out.push({ op: "-", text: a[i], oldNo: i + 1, newNo: null });
      i++;
    }
  }
  return out;
}

/** Contiguous change blocks with one line of context on each side (used to apply and reverse patches). */
export function hunks(oldText: string, newText: string): Hunk[] {
  const lines = diffLines(oldText, newText);
  const out: Hunk[] = [];
  let k = 0;
  while (k < lines.length) {
    if (lines[k].op === " ") {
      k++;
      continue;
    }
    const start = k;
    while (k < lines.length && lines[k].op !== " ") k++;
    const before = start > 0 ? lines[start - 1] : null;
    const after = k < lines.length ? lines[k] : null;
    const block = lines.slice(start, k);
    const oldLines = [...(before ? [before.text] : []), ...block.filter((l) => l.op === "-").map((l) => l.text), ...(after ? [after.text] : [])];
    const newLines = [...(before ? [before.text] : []), ...block.filter((l) => l.op === "+").map((l) => l.text), ...(after ? [after.text] : [])];
    out.push({ oldStart: before ? before.oldNo! : 1, oldLines, newLines });
  }
  return out;
}

/** Applies hunks by locating each hunk's old lines (with context) in `text`. Returns null on a conflict. */
export function applyHunks(text: string, list: Hunk[]): string | null {
  let lines = splitLines(text);
  for (const h of list) {
    let at = -1;
    for (let i = 0; i + h.oldLines.length <= lines.length; i++) {
      if (h.oldLines.every((l, k) => lines[i + k] === l)) {
        if (at !== -1) return null; // ambiguous
        at = i;
      }
    }
    if (at === -1) return null;
    lines = [...lines.slice(0, at), ...h.newLines, ...lines.slice(at + h.oldLines.length)];
  }
  return lines.join("\n") + "\n";
}

export function reverseHunks(list: Hunk[]): Hunk[] {
  return list.map((h) => ({ oldStart: h.oldStart, oldLines: h.newLines, newLines: h.oldLines }));
}

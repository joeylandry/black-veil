"""
Traces single-line pen paths from cursive alphabets, for the Batch 05 handwriting (scripts/batch-05/hand.ts).

Each letter is rendered large, thinned to a one-pixel centerline, and that centerline is turned into pen
strokes: a graph of the skeleton, short spurs (artifacts of the stroke's thickness) pruned, branches joined
through each crossing by the straightest continuation, loops drawn counter-clockwise from the top, strokes
ordered left to right as a pen moves. The result is written as an SVG font of paths (the format of the
plotter alphabets beside it) with its x-height scaled to 300 units, so hand.ts loads every skeleton alike.

Only the path is kept. hand.ts redraws it with each writer's own pen, slant, proportions and habits.

Usage (needs Pillow, scikit-image, fontTools and brotli; run in a virtualenv):
    python -I scripts/batch-05/tools/trace-skeletons.py <font.woff2> <out.svg> <Name>
"""
import io
import math
import sys
from collections import defaultdict

import numpy as np
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage
from skimage.morphology import skeletonize

EM = 360  # render size, px per em
PAD = 240
CHARS = [chr(c) for c in range(33, 127)]

NB = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]


def load_font(path):
    f = TTFont(path)
    f.flavor = None
    buf = io.BytesIO()
    f.save(buf)
    buf.seek(0)
    return ImageFont.truetype(buf, EM)


def render(font, ch):
    adv = font.getlength(ch)
    w = int(adv + PAD * 2 + EM)
    h = int(EM * 2.4)
    img = Image.new("L", (w, h), 0)
    base = int(EM * 1.45)
    ImageDraw.Draw(img).text((PAD, base), ch, font=font, fill=255, anchor="ls")
    return np.array(img) > 110, base, adv


def neighbours(p, pix):
    y, x = p
    return [(y + dy, x + dx) for dy, dx in NB if (y + dy, x + dx) in pix]


def trace(mask):
    """Skeleton → list of strokes (lists of (x, y) px)."""
    if not mask.any():
        return [], 0
    thick = ndimage.distance_transform_edt(mask)
    sk = skeletonize(mask)
    pix = set(zip(*np.nonzero(sk)))
    width = 2 * float(np.median(thick[sk])) if pix else 1

    def degree(p):
        return len(neighbours(p, pix))

    # Junction clusters (adjacent pixels of degree ≥ 3 are one crossing).
    junc = {p for p in pix if degree(p) >= 3}
    cluster = {}
    for p in junc:
        if p in cluster:
            continue
        stack, members = [p], []
        cluster[p] = len(set(cluster.values()))
        cid = cluster[p]
        while stack:
            q = stack.pop()
            members.append(q)
            for n in neighbours(q, junc):
                if n not in cluster:
                    cluster[n] = cid
                    stack.append(n)
    centres = defaultdict(list)
    for p, c in cluster.items():
        centres[c].append(p)
    centre = {c: (sum(p[1] for p in ps) / len(ps), sum(p[0] for p in ps) / len(ps)) for c, ps in centres.items()}

    # Edges: walk from each node (endpoint or junction pixel) along degree-2 pixels.
    def is_node(p):
        return p in junc or degree(p) != 2

    edges = []
    seen = set()
    for start in [p for p in pix if is_node(p)]:
        for n in neighbours(start, pix):
            if n in junc and start in junc:
                continue
            key = (start, n)
            if key in seen:
                continue
            path = [start, n]
            prev, cur = start, n
            while not is_node(cur):
                nxt = [q for q in neighbours(cur, pix) if q != prev and q not in path[-3:]]
                if not nxt:
                    break
                prev, cur = cur, nxt[0]
                path.append(cur)
            seen.add((path[0], path[1]))
            seen.add((path[-1], path[-2]))
            edges.append(path)
    # Cycles with no node at all (an 'o' written alone).
    covered = {p for e in edges for p in e}
    for p in pix:
        if p in covered:
            continue
        path, prev, cur = [p], None, p
        while True:
            nxt = [q for q in neighbours(cur, pix) if q != prev and q not in path[1:]]
            if not nxt:
                break
            prev, cur = cur, nxt[0]
            if cur == p:
                path.append(p)
                break
            path.append(cur)
        covered.update(path)
        if len(path) > 4:
            edges.append(path)

    def end_id(p):
        return ("j", cluster[p]) if p in cluster else ("e", p)

    # Prune spurs: short edges from a free end into a crossing.
    def length(e):
        return sum(math.dist(e[i], e[i - 1]) for i in range(1, len(e)))

    for _ in range(2):
        keep = []
        for e in edges:
            a, b = end_id(e[0]), end_id(e[-1])
            spur = (a[0] == "e") != (b[0] == "e") and length(e) < width * 1.6
            tiny = length(e) < 2.5
            if not (spur or tiny):
                keep.append(e)
        edges = keep

    # Pair edges at each crossing by the straightest continuation.
    def direction(e, at_start):
        pts = e if at_start else e[::-1]
        k = min(len(pts) - 1, max(2, int(width * 1.5)))
        (y0, x0), (y1, x1) = pts[0], pts[k]
        return math.atan2(y1 - y0, x1 - x0)

    ends = defaultdict(list)  # crossing → [(edge index, at_start)]
    for i, e in enumerate(edges):
        for at_start, p in ((True, e[0]), (False, e[-1])):
            if p in cluster:
                ends[cluster[p]].append((i, at_start))
    link = {}
    for c, items in ends.items():
        free = list(items)
        while len(free) >= 2:
            best, pair = None, None
            for i in range(len(free)):
                for j in range(i + 1, len(free)):
                    if free[i][0] == free[j][0] and len(free) > 2:
                        continue
                    a = direction(edges[free[i][0]], free[i][1])
                    b = direction(edges[free[j][0]], free[j][1])
                    turn = abs(((a - b + math.pi) % (2 * math.pi)) - math.pi)
                    score = math.pi - turn  # 0 = straight through
                    if best is None or score < best:
                        best, pair = score, (free[i], free[j])
            link[pair[0]] = (pair[1], c)
            link[pair[1]] = (pair[0], c)
            free.remove(pair[0])
            free.remove(pair[1])

    # Chain edges into strokes.
    used = set()
    strokes = []

    def chain(i, from_start):
        pts = []
        cur, forward = i, from_start
        while True:
            used.add(cur)
            e = edges[cur] if forward else edges[cur][::-1]
            seg = [(x, y) for y, x in e]
            if pts:
                seg = seg[1:]
            pts.extend(seg)
            tail = (cur, not forward)  # the end we leave by
            nxt = link.get(tail)
            if not nxt or nxt[0][0] in used:
                break
            (j, at_start), c = nxt
            pts.append(centre[c])
            cur, forward = j, at_start
        return pts

    # Start from free ends first (open strokes), then whatever remains (loops).
    order = sorted(range(len(edges)), key=lambda i: min(edges[i][0][1], edges[i][-1][1]))
    for i in order:
        if i in used:
            continue
        e = edges[i]
        a_free = (i, True) not in link
        b_free = (i, False) not in link
        if not (a_free or b_free):
            continue
        # walk to the far free end first, so the stroke starts at a true end
        start_at_a = a_free and (not b_free or e[0][1] <= e[-1][1])
        strokes.append(chain(i, start_at_a))
    for i in order:
        if i not in used:
            strokes.append(chain(i, True))

    # Orient: open strokes start at the left end; closed loops start at the top, counter-clockwise.
    out = []
    for s in strokes:
        if len(s) < 2:
            continue
        closed = math.dist(s[0], s[-1]) < width
        if closed:
            top = min(range(len(s)), key=lambda k: s[k][1])
            s = s[top:] + s[1 : top + 1]
            area = sum(s[k][0] * s[k + 1][1] - s[k + 1][0] * s[k][1] for k in range(len(s) - 1))
            if area > 0:  # clockwise on screen: reverse
                s = s[::-1]
        elif s[0][0] > s[-1][0] + width:
            s = s[::-1]
        out.append(rdp(s, 1.4))
    out.sort(key=lambda s: min(p[0] for p in s))
    return out, width


def rdp(pts, eps):
    if len(pts) < 3:
        return pts
    if math.dist(pts[0], pts[-1]) < 1e-6:
        # a closed loop: simplify the two halves either side of the point farthest from the start
        far = max(range(len(pts)), key=lambda i: math.dist(pts[0], pts[i]))
        if 0 < far < len(pts) - 1:
            return rdp(pts[: far + 1], eps)[:-1] + rdp(pts[far:], eps)
        return pts
    (x0, y0), (x1, y1) = pts[0], pts[-1]
    dx, dy = x1 - x0, y1 - y0
    norm = math.hypot(dx, dy) or 1
    dmax, idx = 0, 0
    for i in range(1, len(pts) - 1):
        d = abs(dy * pts[i][0] - dx * pts[i][1] + x1 * y0 - y1 * x0) / norm
        if d > dmax:
            dmax, idx = d, i
    if dmax > eps:
        return rdp(pts[: idx + 1], eps)[:-1] + rdp(pts[idx:], eps)
    return [pts[0], pts[-1]]


def main(src, out, name):
    font = load_font(src)
    glyphs = {}
    for ch in CHARS:
        mask, base, adv = render(font, ch)
        strokes, _ = trace(mask)
        glyphs[ch] = (adv, [[((x - PAD), (base - y)) for x, y in s] for s in strokes])
    # x-height → 300 units
    xs = [p[1] for s in glyphs["x"][1] for p in s]
    xh = (max(xs) - min(xs)) if xs else EM * 0.3
    k = 300 / xh
    space = font.getlength(" ")
    lines = [
        '<?xml version="1.0" encoding="UTF-8" ?>',
        '<svg xmlns="http://www.w3.org/2000/svg" version="1.1">',
        "<metadata>",
        f"Pen paths traced from {name} by scripts/batch-05/tools/trace-skeletons.py (SIL Open Font License; see HANDS.md).",
        "</metadata>",
        f'<defs><font id="{name}" horiz-adv-x="{round(space * k)}">',
        '<font-face units-per-em="1000" ascent="800" descent="-200" x-height="300"/>',
        f'<glyph unicode=" " horiz-adv-x="{round(space * k)}"/>',
    ]
    esc = {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}
    for ch, (adv, strokes) in glyphs.items():
        d = " ".join("M " + " L ".join(f"{x * k:.1f} {y * k:.1f}" for x, y in s) for s in strokes)
        lines.append(f'<glyph unicode="{esc.get(ch, ch)}" horiz-adv-x="{round(adv * k)}" d="{d}"/>')
    lines += ["</font></defs>", "</svg>", ""]
    with open(out, "w") as f:
        f.write("\n".join(lines))


if __name__ == "__main__":
    main(*sys.argv[1:4])

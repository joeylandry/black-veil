"""
BV-011 — prepares the 1924 invitation plate from the original Black Veil invitation artwork.

The original (assets/invitation-1924-original.png) is kept whole except for the lines that are re-set for
Boston: the two corner notes, and everything from the date line down to the ornament above the motto
"Discretion is a virtue". Those printed lines are lifted off the paper and the gap is filled from the
surrounding sheet (normalised-convolution fill, then the sheet's own grain copied in), so the stains, foxing,
frame, emblem and title all stay the original's. The motto at the foot is lifted too; that line is re-set
with the classification.

Usage: python3 -I scripts/reserve-1924/invitation-plate.py <original.png> <plate.png>
Needs numpy and Pillow.
"""
import sys

import numpy as np
from PIL import Image

# Areas whose printing is lifted: (x0, y0, x1, y1) in the original's 1024 x 1536 pixels.
REGIONS = [
    (100, 872, 925, 1398),  # date line, "at ten o'clock", the verse, the two notice lines, and their ornaments
    (712, 140, 905, 244),   # top right: "Manchester N. H." and its rule
    (96, 140, 352, 244),    # top left: "Private Circular / October 11, 1924" and its rule
    (300, 1404, 725, 1446), # the foot motto "Discretion is a virtue" (the line now carries the classification)
]

# Where the paper grain is borrowed from, relative to each lifted pixel (first clean match wins).
GRAIN_OFFSETS = [(0, 240), (0, -240), (0, 420), (0, -420), (60, 120), (-60, -120), (130, 300), (-130, -300), (200, 0), (-200, 0)]


def box_blur(a, r):
    """Box blur of radius r along both image axes (2-D or 3-D arrays)."""
    if r <= 0:
        return a
    out = a
    for axis in (0, 1):
        pad = [(0, 0)] * out.ndim
        pad[axis] = (r + 1, r)
        c = np.cumsum(np.pad(out, pad, mode="edge"), axis=axis)
        hi = np.take(c, range(2 * r + 1, c.shape[axis]), axis=axis)
        lo = np.take(c, range(0, c.shape[axis] - 2 * r - 1), axis=axis)
        out = (hi - lo) / (2 * r + 1)
    return out


def blur(a, r):
    """Three box passes: close to a Gaussian."""
    for _ in range(3):
        a = box_blur(a, r)
    return a


def main(src, dst):
    img = np.asarray(Image.open(src).convert("RGB")).astype(np.float64)
    h, w, _ = img.shape
    gray = img.mean(2)

    region = np.zeros((h, w), bool)
    for x0, y0, x1, y1 in REGIONS:
        region[y0:y1, x0:x1] = True

    # Ink: clearly darker than the paper around it. Grown slightly to take the anti-aliased edges.
    local = blur(gray, 9)
    ink_anywhere = blur(((gray < local - 28) | (gray < 105)).astype(float), 2) > 0.02
    mask = ink_anywhere & region
    valid = (~mask).astype(float)

    # Fill the lifted pixels from the paper around them, fine scale first.
    fill = np.zeros_like(img)
    done = np.zeros((h, w), bool)
    for r in (4, 8, 16, 32, 64, 96):
        weight = blur(valid, r)
        estimate = blur(img * valid[..., None], r) / np.maximum(weight, 1e-6)[..., None]
        take = ((weight > 0.25) | (r == 96)) & ~done & mask
        fill[take] = estimate[take]
        done |= take

    # Put back the sheet's own fine grain, copied from nearby paper that carries no ink.
    residual = img - blur(img, 3)
    grain = np.zeros_like(img)
    need = mask.copy()
    for dy, dx in GRAIN_OFFSETS:
        ys, xs = np.nonzero(need)
        sy, sx = np.clip(ys + dy, 0, h - 1), np.clip(xs + dx, 0, w - 1)
        clean = ~ink_anywhere[sy, sx]
        grain[ys[clean], xs[clean]] = residual[sy[clean], sx[clean]]
        need[ys[clean], xs[clean]] = False

    out = img.copy()
    out[mask] = fill[mask] + grain[mask]
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(dst)
    print(f"invitation plate: lifted {int(mask.sum())} px -> {dst}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])

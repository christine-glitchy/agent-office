#!/usr/bin/env python3
"""Cuts a sprite sheet of characters into a character pack for IDOLVERSE.

    python3 scripts/import-characters.py "path/to/sheet.png" [--height 40] [--name "My sprites"]

The sheet needs a transparent background, with each character standing in its own spot. Characters
that touch are split where they overlap least. The pack is written to src/characters/pack/
(git-ignored): sheet.png holds each character at --height art pixels tall, for the office, and a
portrait of their head and shoulders, for the UI; characters.json says where each one is.

Needs Pillow and NumPy: python3 -m pip install pillow numpy
"""

import argparse
import json
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / "src" / "characters" / "pack"
PORTRAIT = 32


def components(mask):
    """Bounding boxes of the solid shapes in the sheet, with their pixel counts."""
    h, w = mask.shape
    seen = np.zeros((h, w), bool)
    boxes = []
    for y in range(h):
        row = mask[y]
        for x in np.flatnonzero(row & ~seen[y]):
            if seen[y, x]:
                continue
            q = deque([(y, x)])
            seen[y, x] = True
            y0 = y1 = y
            x0 = x1 = x
            n = 0
            while q:
                cy, cx = q.popleft()
                n += 1
                y0, y1, x0, x1 = min(y0, cy), max(y1, cy), min(x0, cx), max(x1, cx)
                for ny, nx in ((cy + 1, cx), (cy - 1, cx), (cy, cx + 1), (cy, cx - 1)):
                    if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                        seen[ny, nx] = True
                        q.append((ny, nx))
            boxes.append({"n": n, "x0": x0, "y0": y0, "x1": x1, "y1": y1})
    return boxes


def rows_of(boxes):
    """Groups shapes into rows of the sheet, top to bottom, each left to right."""
    boxes = sorted(boxes, key=lambda b: (b["y0"] + b["y1"]) / 2)
    rows = []
    for b in boxes:
        mid = (b["y0"] + b["y1"]) / 2
        if rows and abs(mid - rows[-1]["mid"]) < (b["y1"] - b["y0"]) / 2:
            rows[-1]["boxes"].append(b)
        else:
            rows.append({"mid": mid, "boxes": [b]})
    return [sorted(r["boxes"], key=lambda b: b["x0"]) for r in rows]


def split(row, mask):
    """Splits shapes that are several touching characters, at the columns they overlap least."""
    widths = sorted(b["x1"] - b["x0"] + 1 for b in row)
    single = widths[0] if len(widths) < 3 else widths[len(widths) // 3]
    out = []
    for b in row:
        w = b["x1"] - b["x0"] + 1
        k = max(1, round(w / single))
        if k == 1:
            out.append(b)
            continue
        cover = mask[b["y0"] : b["y1"] + 1, b["x0"] : b["x1"] + 1].sum(axis=0)
        cuts = []
        for i in range(1, k):
            guess = round(w * i / k)
            lo, hi = max(1, guess - single // 4), min(w - 1, guess + single // 4)
            cuts.append(lo + int(np.argmin(cover[lo:hi])))
        edges = [0, *cuts, w]
        for a, z in zip(edges, edges[1:]):
            out.append({"x0": b["x0"] + a, "x1": b["x0"] + z - 1, "y0": b["y0"], "y1": b["y1"]})
    return out


def shrink(img, w, h):
    """Resizes without the transparent background's hidden colours bleeding into the edges, then
    makes every pixel either solid or clear, like the rest of the office's pixel art."""
    a = np.asarray(img).astype(float)
    a[..., :3] *= a[..., 3:4] / 255
    small = np.asarray(Image.fromarray(a.clip(0, 255).astype("uint8")).resize((w, h), Image.LANCZOS)).astype(float)
    alpha = small[..., 3:4]
    small[..., :3] = np.where(alpha > 0, small[..., :3] * 255 / np.maximum(alpha, 1), 0)
    small[..., 3] = np.where(small[..., 3] > 110, 255, 0)
    return Image.fromarray(small.clip(0, 255).astype("uint8"))


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("sheet")
    ap.add_argument("--height", type=int, default=40, help="each character's height in the office, in art pixels")
    ap.add_argument("--name", default=None, help="the collection's name (default: the sheet's file name)")
    args = ap.parse_args()

    sheet = Image.open(args.sheet).convert("RGBA")
    px = np.asarray(sheet)
    mask = px[..., 3] > 128
    if mask.all():
        sys.exit("The sheet has no transparent background, so its characters can't be told apart.")
    found = [b for b in components(mask) if b["n"] > mask.sum() * 0.002]
    figures = [f for row in rows_of(found) for f in split(row, mask)]
    if not figures:
        sys.exit("Found no characters in the sheet.")

    cells = []
    for f in figures:
        # Only this character's own pixels: neighbours who reach into its box stay out.
        crop = px[f["y0"] : f["y1"] + 1, f["x0"] : f["x1"] + 1].copy()
        m = mask[f["y0"] : f["y1"] + 1, f["x0"] : f["x1"] + 1]
        crop[..., 3] = np.where(m, crop[..., 3], 0)
        ys, xs = np.nonzero(crop[..., 3] > 128)
        crop = crop[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
        fig = Image.fromarray(crop)
        h = args.height
        w = max(1, round(fig.width * h / fig.height))
        body = shrink(fig, w, h)
        # The portrait: the whole head and a little of the shoulders, a square from the top of the
        # figure as wide as it is (chibi heads are about as wide as the whole figure).
        side = min(fig.width, round(fig.height * 0.6))
        left = max(0, (fig.width - side) // 2)
        face = shrink(fig.crop((left, 0, left + side, side)), PORTRAIT, PORTRAIT)
        cells.append((body, face))

    cw = max(b.width for b, _ in cells)
    ch = args.height + PORTRAIT
    cols = 8
    atlas = Image.new("RGBA", (cols * cw, ((len(cells) + cols - 1) // cols) * ch), (0, 0, 0, 0))
    chars = []
    for i, (body, face) in enumerate(cells):
        x, y = (i % cols) * cw, (i // cols) * ch
        atlas.paste(body, (x, y))
        atlas.paste(face, (x, y + args.height))
        chars.append({
            "id": f"s{i + 1:02d}",
            "name": f"Idol {i + 1:02d}",
            "body": [x, y, body.width, body.height],
            "portrait": [x, y + args.height, PORTRAIT, PORTRAIT],
        })

    OUT.mkdir(parents=True, exist_ok=True)
    atlas.save(OUT / "sheet.png")
    name = args.name or Path(args.sheet).stem
    (OUT / "characters.json").write_text(json.dumps({"collection": name, "height": args.height, "characters": chars}, indent=1))
    print(f"{len(chars)} characters from {args.sheet} into {OUT}")


if __name__ == "__main__":
    main()

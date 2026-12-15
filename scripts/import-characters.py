#!/usr/bin/env python3
"""Imports a character collection for IDOLVERSE (importer v2, collection format 2).

    python3 scripts/import-characters.py <sheet.png | folder> --collection <id> --licence "..."
        [--name "Display name"] [--provenance imported|original] [--source "..."]
        [--height 40] [--out <characters folder>] [--dry-run]
    python3 scripts/import-characters.py --migrate [--pack src/characters/pack] [--out ...] [--dry-run]

Input: a sprite sheet with a transparent background (each character standing in its own spot;
characters that touch are split where they overlap least), or a folder holding one transparent PNG
per character (the file name becomes the character's name; files with a further dot in the name,
like "mina.wave.png", are left for a later version).

Output: <out>/<collection>/collection.json and a sheet-<hash>.png holding each character at
--height art pixels tall plus a 32 px portrait. <out> defaults to the app's data folder,
~/Library/Application Support/com.raghav.agentoffice/characters. The importer refuses to write
inside a git work tree unless the folder is git-ignored, so imported art can't be committed.

Ids are stable: each character carries a pixel signature ("sig"). Re-importing a collection matches
figures to the previous manifest by signature (then by file name for folders) so they keep their
ids and names; new figures get new numbers; figures no longer present are marked retired and kept
(people wearing them keep them); ids are never reused. The previous manifest and sheet are kept as
.bak files (older backups are removed only after a new import succeeds). --migrate turns today's format-1 dev pack (src/characters/pack/) into the "crew"
collection with its ids and names unchanged.

Standard library only: no Pillow or NumPy needed.
"""

import argparse
import datetime
import hashlib
import json
import os
import re
import struct
import subprocess
import sys
import zlib
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
LEGACY_PACK = REPO / "src" / "characters" / "pack"
DEFAULT_OUT = Path.home() / "Library" / "Application Support" / "com.raghav.agentoffice" / "characters"
PORTRAIT = 32
COLS = 8
ID_RE = re.compile(r"^[a-z0-9-]{1,32}$")
SIG_GRID = 8
MATCH_LIMIT = 0.5  # mean difference per signature nibble (0-15) still counted as the same figure
# (the same art cut by Pillow's Lanczos or by this script's area average differs by about 0.1)
MAX_PIXELS = 60_000_000
MAX_HEIGHT = 128     # the app rejects bodies taller than this
MAX_ENTRIES = 300    # characters per collection the app reads, retired included
MAX_ATLAS = 4096     # the app's limit on a sheet's width and height, in px


class ImportError_(Exception):
    """A problem the user can fix; printed without a traceback."""


def fail(msg):
    raise ImportError_(msg)


# ---------------------------------------------------------------------------------------------
# Images: RGBA, 8 bits per channel, in a flat bytearray.


class Img:
    def __init__(self, w, h, px=None):
        self.w, self.h = w, h
        self.px = px if px is not None else bytearray(w * h * 4)

    def crop(self, x, y, w, h):
        out = Img(w, h)
        for r in range(h):
            s = ((y + r) * self.w + x) * 4
            out.px[r * w * 4 : (r + 1) * w * 4] = self.px[s : s + w * 4]
        return out

    def paste(self, other, x, y):
        for r in range(other.h):
            d = ((y + r) * self.w + x) * 4
            self.px[d : d + other.w * 4] = other.px[r * other.w * 4 : (r + 1) * other.w * 4]


def _paeth(a, b, c):
    p = a + b - c
    pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
    if pa <= pb and pa <= pc:
        return a
    return b if pb <= pc else c


def _unfilter(data, pos, w, h, bits):
    """Undoes PNG scanline filters for an image (or interlace pass) of w x h; returns rows, end."""
    stride = (w * bits + 7) // 8
    fb = max(1, bits // 8)
    prev = bytearray(stride)
    rows = []
    for _ in range(h):
        ft = data[pos]
        row = bytearray(data[pos + 1 : pos + 1 + stride])
        pos += 1 + stride
        if ft == 1:
            for i in range(fb, stride):
                row[i] = (row[i] + row[i - fb]) & 255
        elif ft == 2:
            for i in range(stride):
                row[i] = (row[i] + prev[i]) & 255
        elif ft == 3:
            for i in range(stride):
                left = row[i - fb] if i >= fb else 0
                row[i] = (row[i] + ((left + prev[i]) >> 1)) & 255
        elif ft == 4:
            for i in range(stride):
                left = row[i - fb] if i >= fb else 0
                up_left = prev[i - fb] if i >= fb else 0
                row[i] = (row[i] + _paeth(left, prev[i], up_left)) & 255
        elif ft != 0:
            fail("The PNG is damaged (unknown row filter).")
        rows.append(row)
        prev = row
    return rows, pos


def _row_rgba(row, w, depth, ctype, palette, trns):
    """One unfiltered row as RGBA bytes."""
    if depth == 8 and ctype == 6:
        return row
    ch = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}[ctype]
    n = w * ch
    if depth == 8:
        s = list(row[:n])
    elif depth == 16:
        s = [(row[2 * i] << 8) | row[2 * i + 1] for i in range(n)]
    else:
        per = 8 // depth
        mask = (1 << depth) - 1
        s = [(row[i // per] >> (8 - depth * (i % per + 1))) & mask for i in range(n)]
    maxv = (1 << depth) - 1
    out = bytearray(w * 4)
    for x in range(w):
        o = x * 4
        if ctype == 3:
            i = s[x]
            if i * 3 + 2 >= len(palette):
                fail("The PNG is damaged (colour index outside its palette).")
            out[o : o + 3] = palette[i * 3 : i * 3 + 3]
            out[o + 3] = trns[i] if trns is not None and i < len(trns) else 255
            continue
        v = s[x * ch : x * ch + ch]
        c8 = [x8 * 255 // maxv for x8 in v]
        if ctype == 0:
            out[o : o + 4] = bytes((c8[0], c8[0], c8[0], 0 if trns == (v[0],) else 255))
        elif ctype == 2:
            out[o : o + 4] = bytes((c8[0], c8[1], c8[2], 0 if trns == tuple(v) else 255))
        elif ctype == 4:
            out[o : o + 4] = bytes((c8[0], c8[0], c8[0], c8[1]))
        else:
            out[o : o + 4] = bytes(c8)
    return out


def read_png(path):
    data = Path(path).read_bytes()
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        fail(f"{Path(path).name} is not a PNG file.")
    pos, idat, palette, trns_raw, hdr = 8, [], b"", None, None
    while pos + 8 <= len(data):
        ln, kind = struct.unpack(">I4s", data[pos : pos + 8])
        body = data[pos + 8 : pos + 8 + ln]
        pos += 12 + ln
        if kind == b"IHDR":
            hdr = struct.unpack(">IIBBBBB", body)
        elif kind == b"PLTE":
            palette = body
        elif kind == b"tRNS":
            trns_raw = body
        elif kind == b"IDAT":
            idat.append(body)
        elif kind == b"IEND":
            break
    if not hdr:
        fail(f"{Path(path).name} is damaged (no header).")
    w, h, depth, ctype, _, _, interlace = hdr
    if ctype not in (0, 2, 3, 4, 6) or depth not in (1, 2, 4, 8, 16):
        fail(f"{Path(path).name} uses a PNG colour format this importer doesn't read.")
    if w * h > MAX_PIXELS:
        fail(f"{Path(path).name} is too large ({w} x {h}).")
    trns = None
    if trns_raw is not None:
        if ctype == 3:
            trns = trns_raw
        elif ctype == 0:
            trns = struct.unpack(">H", trns_raw[:2])
        elif ctype == 2:
            trns = struct.unpack(">HHH", trns_raw[:6])
    try:
        raw = zlib.decompress(b"".join(idat))
    except zlib.error:
        fail(f"{Path(path).name} is damaged (bad image data).")
    bits = depth * {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}[ctype]
    img = Img(w, h)
    if interlace == 0:
        rows, _ = _unfilter(raw, 0, w, h, bits)
        for y, row in enumerate(rows):
            img.px[y * w * 4 : (y + 1) * w * 4] = _row_rgba(row, w, depth, ctype, palette, trns)
        return img
    p = 0
    for x0, y0, dx, dy in ((0, 0, 8, 8), (4, 0, 8, 8), (0, 4, 4, 8), (2, 0, 4, 4), (0, 2, 2, 4), (1, 0, 2, 2), (0, 1, 1, 2)):
        pw, ph = (w - x0 + dx - 1) // dx, (h - y0 + dy - 1) // dy
        if pw <= 0 or ph <= 0:
            continue
        rows, p = _unfilter(raw, p, pw, ph, bits)
        for r, row in enumerate(rows):
            rgba = _row_rgba(row, pw, depth, ctype, palette, trns)
            y = y0 + r * dy
            for c in range(pw):
                d = (y * w + x0 + c * dx) * 4
                img.px[d : d + 4] = rgba[c * 4 : c * 4 + 4]
    return img


def png_bytes(img):
    def chunk(kind, body):
        return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body) & 0xFFFFFFFF)

    stride = img.w * 4
    raw = b"".join(b"\x00" + bytes(img.px[y * stride : (y + 1) * stride]) for y in range(img.h))
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", img.w, img.h, 8, 6, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))


def pixel_hash(img):
    return hashlib.sha256(struct.pack(">II", img.w, img.h) + bytes(img.px)).hexdigest()


# ---------------------------------------------------------------------------------------------
# Cutting a sheet into figures.


def solid_mask(img):
    return bytearray(1 if a > 128 else 0 for a in img.px[3::4])


def components(mask, w, h):
    """Bounding boxes of the solid shapes in the sheet, with their pixel counts."""
    work = bytearray(mask)
    boxes = []
    pos = work.find(1)
    while pos != -1:
        work[pos] = 0
        stack = [pos]
        n = 0
        y0 = y1 = pos // w
        x0 = x1 = pos % w
        while stack:
            i = stack.pop()
            n += 1
            y, x = divmod(i, w)
            if y < y0: y0 = y
            if y > y1: y1 = y
            if x < x0: x0 = x
            if x > x1: x1 = x
            if x + 1 < w and work[i + 1]:
                work[i + 1] = 0; stack.append(i + 1)
            if x > 0 and work[i - 1]:
                work[i - 1] = 0; stack.append(i - 1)
            if y + 1 < h and work[i + w]:
                work[i + w] = 0; stack.append(i + w)
            if y > 0 and work[i - w]:
                work[i - w] = 0; stack.append(i - w)
        boxes.append({"n": n, "x0": x0, "y0": y0, "x1": x1, "y1": y1})
        pos = work.find(1, pos)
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


def split(row, mask, mw):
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
        cover = [sum(mask[y * mw + b["x0"] + c] for y in range(b["y0"], b["y1"] + 1)) for c in range(w)]
        cuts = []
        for i in range(1, k):
            guess = round(w * i / k)
            lo, hi = max(1, guess - single // 4), min(w - 1, guess + single // 4)
            seg = cover[lo:hi] or [0]
            cuts.append(lo + seg.index(min(seg)))
        edges = [0, *cuts, w]
        for a, z in zip(edges, edges[1:]):
            if z > a:
                out.append({"x0": b["x0"] + a, "x1": b["x0"] + z - 1, "y0": b["y0"], "y1": b["y1"]})
    return out


def trim(img):
    """Drops half-transparent pixels (alpha <= 128) and crops to the solid pixels; None if empty."""
    px = bytearray(img.px)
    xs0, ys0, xs1, ys1 = img.w, img.h, -1, -1
    for i in range(img.w * img.h):
        if px[i * 4 + 3] > 128:
            y, x = divmod(i, img.w)
            xs0, xs1, ys0, ys1 = min(xs0, x), max(xs1, x), min(ys0, y), max(ys1, y)
        else:
            px[i * 4 + 3] = 0
    if xs1 < 0:
        return None
    return Img(img.w, img.h, px).crop(xs0, ys0, xs1 - xs0 + 1, ys1 - ys0 + 1)


def _weights(src, dst):
    """For each output pixel, the (source index, coverage) pairs of an area-average resample."""
    scale = src / dst
    out = []
    for j in range(dst):
        a, b = j * scale, (j + 1) * scale
        ws = []
        i = int(a)
        while i < b and i < src:
            cov = min(b, i + 1) - max(a, i)
            if cov > 1e-9:
                ws.append((i, cov / scale))
            i += 1
        out.append(ws)
    return out


def shrink(img, w, h):
    """Resizes by area averaging, with colours weighted by alpha so the transparent background's
    hidden colours don't bleed into the edges, then makes every pixel either solid or clear, like
    the rest of the office's pixel art."""
    src = img.px
    pm = [0.0] * (img.w * img.h * 4)
    for i in range(img.w * img.h):
        a = src[i * 4 + 3]
        pm[i * 4] = src[i * 4] * a / 255
        pm[i * 4 + 1] = src[i * 4 + 1] * a / 255
        pm[i * 4 + 2] = src[i * 4 + 2] * a / 255
        pm[i * 4 + 3] = a
    vw = _weights(img.h, h)
    mid = [0.0] * (img.w * h * 4)
    for y, ws in enumerate(vw):
        for sy, f in ws:
            so, do = sy * img.w * 4, y * img.w * 4
            for k in range(img.w * 4):
                mid[do + k] += pm[so + k] * f
    hw = _weights(img.w, w)
    out = Img(w, h)
    for y in range(h):
        for x, ws in enumerate(hw):
            acc = [0.0, 0.0, 0.0, 0.0]
            for sx, f in ws:
                o = (y * img.w + sx) * 4
                acc[0] += mid[o] * f; acc[1] += mid[o + 1] * f; acc[2] += mid[o + 2] * f; acc[3] += mid[o + 3] * f
            d = (y * w + x) * 4
            a = acc[3]
            if a > 110:
                out.px[d : d + 4] = bytes([max(0, min(255, round(v * 255 / a))) for v in acc[:3]] + [255])
    return out


def make_cell(fig, height):
    """A figure (already trimmed) as its body at `height` px tall and a square portrait."""
    w = max(1, round(fig.w * height / fig.h))
    body = shrink(fig, w, height)
    # The portrait: the whole head and a little of the shoulders, a square from the top of the
    # figure as wide as it is (chibi heads are about as wide as the whole figure).
    side = max(1, min(fig.w, round(fig.h * 0.6)))
    left = max(0, (fig.w - side) // 2)
    face = shrink(fig.crop(left, 0, side, side), PORTRAIT, PORTRAIT)
    return body, face


def cut_sheet(path, height):
    sheet = read_png(path)
    mask = solid_mask(sheet)
    total = sum(mask)
    if total == len(mask):
        fail("The sheet has no transparent background, so its characters can't be told apart.")
    found = [b for b in components(mask, sheet.w, sheet.h) if b["n"] > total * 0.002]
    figures = [f for row in rows_of(found) for f in split(row, mask, sheet.w)]
    cells = []
    for f in figures:
        fig = trim(sheet.crop(f["x0"], f["y0"], f["x1"] - f["x0"] + 1, f["y1"] - f["y0"] + 1))
        if fig:
            cells.append({"file": None, "cell": make_cell(fig, height)})
    if not cells:
        fail("Found no characters in the sheet.")
    return cells


def natural_key(s):
    return [int(t) if t.isdigit() else t.lower() for t in re.split(r"(\d+)", s)]


def cut_folder(path, height, log):
    files = sorted((p for p in Path(path).iterdir() if p.suffix.lower() == ".png" and not p.name.startswith(".")),
                   key=lambda p: natural_key(p.name))
    cells = []
    for p in files:
        if p.is_symlink() or not p.is_file():
            log(f"  skipped {p.name}: not a plain file")
            continue
        if "." in p.stem:
            log(f"  skipped {p.name}: pose and expression files are for a later version")
            continue
        img = read_png(p)
        if all(a > 128 for a in img.px[3::4]):
            log(f"  skipped {p.name}: no transparent background")
            continue
        fig = trim(img)
        if not fig:
            log(f"  skipped {p.name}: empty")
            continue
        cells.append({"file": p.stem, "cell": make_cell(fig, height)})
    if not cells:
        fail("Found no character PNGs in the folder.")
    return cells


# ---------------------------------------------------------------------------------------------
# Signatures and stable ids.


def signature(body):
    """A small, tolerant fingerprint of a body: its size and an 8 x 8 grid of average colours (alpha
    weighted), 4 bits a channel. Identical art gives the identical string; the same art cut by a
    slightly different resampler stays within MATCH_LIMIT."""
    g = SIG_GRID
    vw, hw = _weights(body.h, g), _weights(body.w, g)
    nib = []
    for gy in range(g):
        for gx in range(g):
            acc = [0.0, 0.0, 0.0, 0.0]
            for sy, fy in vw[gy]:
                for sx, fx in hw[gx]:
                    o = (sy * body.w + sx) * 4
                    a = body.px[o + 3]
                    f = fy * fx
                    acc[0] += body.px[o] * a / 255 * f
                    acc[1] += body.px[o + 1] * a / 255 * f
                    acc[2] += body.px[o + 2] * a / 255 * f
                    acc[3] += a * f
            nib.extend(min(15, round(v / 17)) for v in acc)
    return f"v1:{body.w}x{body.h}:" + "".join("%x" % n for n in nib)


def sig_distance(a, b):
    """Mean difference per nibble between two signatures; infinity unless both bodies have the same
    width and height (a near match never pairs figures of different sizes)."""
    try:
        va, sa, ha = a.split(":")
        vb, sb, hb = b.split(":")
        wa, hta = map(int, sa.split("x"))
        wb, htb = map(int, sb.split("x"))
    except (ValueError, AttributeError):
        return float("inf")
    if va != vb or len(ha) != len(hb) or (wa, hta) != (wb, htb):
        return float("inf")
    return sum(abs(int(x, 16) - int(y, 16)) for x, y in zip(ha, hb)) / len(ha)


def id_number(cid):
    m = re.search(r"(\d+)$", cid)
    return int(m.group(1)) if m else 0


def match(new, prev_chars):
    """For each new figure ({"sig", "file"}), the previous character it is, or None: exact signature
    first, then the same file name (folders), then the closest signature of the same size within
    MATCH_LIMIT. Returns (result, near), near mapping a figure's index to its near-match distance."""
    result = [None] * len(new)
    used = set()
    for i, n in enumerate(new):
        for j, p in enumerate(prev_chars):
            if j not in used and p.get("sig") == n["sig"]:
                result[i] = j; used.add(j); break
    for i, n in enumerate(new):
        if result[i] is None and n.get("file"):
            for j, p in enumerate(prev_chars):
                if j not in used and p.get("file") == n["file"]:
                    result[i] = j; used.add(j); break
    pairs = sorted((sig_distance(n["sig"], p.get("sig", "")), i, j)
                   for i, n in enumerate(new) if result[i] is None
                   for j, p in enumerate(prev_chars) if j not in used)
    near = {}
    for d, i, j in pairs:
        if d > MATCH_LIMIT:
            break
        if result[i] is None and j not in used:
            result[i] = j; used.add(j); near[i] = d
    return result, near


def pretty(stem):
    return re.sub(r"[_-]+", " ", stem).strip() or stem


# ---------------------------------------------------------------------------------------------
# Output folder: safety checks and atomic writes.


def check_out(target, forbidden=()):
    """Refuses a collection folder that git could commit, a symlink, or the dev pack itself."""
    target = Path(os.path.abspath(target))
    for p in (target, target.parent):
        if p.is_symlink():
            fail(f"Refusing to write through a symlink: {p}")
    real = Path(os.path.realpath(target))
    for f in forbidden:
        f = Path(os.path.realpath(f))
        if real == f or f in real.parents:
            fail(f"Refusing to write into {f}: that is the source pack.")
    if real.is_dir():
        for p in real.iterdir():
            if p.is_symlink():
                fail(f"Refusing: {p} is a symlink.")
    anc = real
    while not anc.exists():
        anc = anc.parent
    try:
        top = subprocess.run(["git", "-C", str(anc), "rev-parse", "--show-toplevel"],
                             capture_output=True, text=True)
    except FileNotFoundError:
        return real  # no git on this Mac: nothing could commit it
    if top.returncode != 0:
        return real
    root = Path(os.path.realpath(top.stdout.strip()))
    rel = os.path.relpath(real, root)
    ignored = subprocess.run(["git", "-C", str(root), "check-ignore", "-q", "--", rel + "/collection.json"],
                             capture_output=True).returncode == 0
    tracked = subprocess.run(["git", "-C", str(root), "ls-files", "--", rel],
                             capture_output=True, text=True).stdout.strip()
    if not ignored or tracked:
        fail(f"Refusing to write to {real}: it is inside the git work tree {root} and not git-ignored, "
             "so the art could be committed. Choose a folder outside the repo (the default is the app's "
             "data folder) or a git-ignored one.")
    return real


def write_atomic(path, data):
    tmp = path.with_name("." + path.name + ".tmp")
    tmp.write_bytes(data)
    os.replace(tmp, path)


def load_manifest(folder):
    f = folder / "collection.json"
    if not f.exists():
        return None
    try:
        m = json.loads(f.read_text())
    except (OSError, ValueError):
        fail(f"{f} can't be read. {restore_hint(folder)}")
    if m.get("format") != 2:
        fail(f"{f} is not a format-2 manifest.")
    if not re.fullmatch(r"[A-Za-z0-9._-]+\.png", str(m.get("sheet", ""))):
        fail(f"{f} names an unexpected sheet file.")
    return m


def restore_hint(folder):
    """How to go back to the previous import, naming the exact backup files present."""
    bak = folder / "collection.json.bak"
    if not bak.exists():
        return "There is no backup; move the collection folder away to start over."
    try:
        sheet = json.loads(bak.read_text()).get("sheet", "")
    except (OSError, ValueError):
        sheet = ""
    if sheet and (folder / (sheet + ".bak")).exists():
        return (f"To go back to the previous import, in {folder} rename collection.json.bak to "
                f"collection.json and {sheet}.bak to {sheet}.")
    return f"To go back to the previous import, in {folder} rename collection.json.bak to collection.json."


def same(a, b):
    strip = lambda m: {k: v for k, v in m.items() if k != "imported"}
    return a is not None and strip(a) == strip(b)


def save(folder, manifest, sheet_data, prev):
    """Writes the new sheet, then swaps in the new manifest in one step. Older backups are deleted
    only after that has succeeded; then the previous manifest and sheet become the .bak files.
    Returns the backup file names."""
    folder.mkdir(parents=True, exist_ok=True)
    write_atomic(folder / manifest["sheet"], sheet_data)
    man_tmp = folder / ".collection.json.tmp"
    man_tmp.write_bytes((json.dumps(manifest, indent=1) + "\n").encode())
    bak_tmp = folder / ".collection.json.bak.tmp"
    if prev:
        bak_tmp.write_bytes((folder / "collection.json").read_bytes())
    os.replace(man_tmp, folder / "collection.json")  # the new collection is in place from here
    if not prev:
        return []
    for old in folder.glob("*.bak"):
        old.unlink()
    os.replace(bak_tmp, folder / "collection.json.bak")
    backups = ["collection.json.bak"]
    if prev["sheet"] != manifest["sheet"] and (folder / prev["sheet"]).exists():
        os.replace(folder / prev["sheet"], folder / (prev["sheet"] + ".bak"))
        backups.append(prev["sheet"] + ".bak")
    return backups


def check_entries(n, retired):
    if n > MAX_ENTRIES:
        fail(f"This collection would hold {n} characters ({retired} of them retired); the app reads at "
             f"most {MAX_ENTRIES} per collection, retired ones included. Split the art into another "
             "collection (a new --collection id).")


# ---------------------------------------------------------------------------------------------
# Commands.


def build_atlas(cells, height):
    """Lays the cells out in rows of 8 (more columns if that would make the sheet taller than
    MAX_ATLAS); refuses if they can't fit in MAX_ATLAS x MAX_ATLAS."""
    n = len(cells)
    cw = max(max(b.w, f.w) for b, f in cells)
    ch = height + max(f.h for _, f in cells)
    max_rows, max_cols = MAX_ATLAS // ch, MAX_ATLAS // cw
    cols = min(max(COLS, -(-n // max(1, max_rows))), max(1, max_cols))
    rows = -(-n // cols)
    if cols * cw > MAX_ATLAS or rows * ch > MAX_ATLAS:
        fail(f"{n} characters of up to {cw} x {ch} px don't fit on one {MAX_ATLAS} x {MAX_ATLAS} px sheet. "
             "Use a smaller --height, or split the art into another collection.")
    atlas = Img(cols * cw, rows * ch)
    rects = []
    for i, (body, face) in enumerate(cells):
        x, y = (i % cols) * cw, (i // cols) * ch
        atlas.paste(body, x, y)
        atlas.paste(face, x, y + height)
        rects.append(([x, y, body.w, body.h], [x, y + height, face.w, face.h]))
    return atlas, rects


def do_import(args, log):
    coll = args.collection
    if not coll or not ID_RE.match(coll):
        fail("Give --collection <id>: 1 to 32 characters of a-z, 0-9 and '-'. Each collection has its "
             "own folder, so a second import can't overwrite the first.")
    src = Path(args.input)
    if not src.exists():
        fail(f"{src} doesn't exist.")
    folder = check_out(Path(args.out).expanduser() / coll, forbidden=[LEGACY_PACK])
    prev = load_manifest(folder)
    prev_chars = prev["characters"] if prev else []

    provenance = args.provenance or (prev or {}).get("provenance", "imported")
    licence = args.licence or (prev or {}).get("licence")
    if provenance == "imported" and not (licence and licence.strip()):
        fail("An imported collection needs --licence \"...\": one line in your own words on where the "
             "art comes from and the terms you have it under. It is shown in the gallery.")
    height = args.height or (prev or {}).get("height", 40)
    if prev and prev.get("height") != height:
        log(f"  note: height changes from {prev.get('height')} to {height}; figures may not be recognised")
    legacy = bool((prev or {}).get("legacyIds", False))
    name = args.name or (prev or {}).get("name") or (src.stem if src.is_file() else src.name)

    found = cut_folder(src, height, log) if src.is_dir() else cut_sheet(src, height)
    for f in found:
        f["sig"] = signature(f["cell"][0])

    old_sheet = None
    if prev_chars:
        try:
            old_sheet = read_png(folder / prev["sheet"])
        except (OSError, ImportError_):
            old_sheet = None
    result, near = match(found, prev_chars)
    next_n = max([id_number(c["id"]) for c in prev_chars] + [0]) + 1
    entries, kept, added, restored, near_log = [], [], [], [], []
    for i, (f, j) in enumerate(zip(found, result)):
        if j is not None:
            p = prev_chars[j]
            (restored if p.get("retired") else kept).append(p["id"])
            e = {"id": p["id"], "name": p["name"]}
            if i in near:
                near_log.append(f"{p['id']} (distance {near[i]:.2f})")
        else:
            n = next_n
            next_n += 1
            cid = f"s{n:02d}" if legacy else f"{n:02d}"
            nm = pretty(f["file"]) if f["file"] else (f"Idol {n:02d}" if legacy else f"{name} {n:02d}")
            added.append(cid)
            e = {"id": cid, "name": nm}
        if f["file"]:
            e["file"] = f["file"]
        e.update({"sig": f["sig"], "retired": False, "_cell": f["cell"]})
        entries.append(e)
    matched = {j for j in result if j is not None}
    retired = []
    for j, p in enumerate(prev_chars):
        if j in matched:
            continue
        if old_sheet is None:
            fail(f"The previous sheet {prev['sheet']} can't be read, so characters that are no longer in "
                 f"the input can't be kept. {restore_hint(folder)}")
        bx, by, bw, bh = p["body"]
        qx, qy, qw, qh = p["portrait"]
        if not p.get("retired"):
            retired.append(p["id"])
        e = {k: v for k, v in p.items() if k not in ("body", "portrait")}
        e["retired"] = True
        e["_cell"] = (old_sheet.crop(bx, by, bw, bh), old_sheet.crop(qx, qy, qw, qh))
        entries.append(e)
    entries.sort(key=lambda e: (id_number(e["id"]), e["id"]))
    check_entries(len(entries), sum(1 for e in entries if e["retired"]))

    atlas, rects = build_atlas([e.pop("_cell") for e in entries], height)
    chars = []
    for e, (body, portrait) in zip(entries, rects):
        c = {"id": e["id"], "name": e["name"], "body": body, "portrait": portrait}
        c.update({k: v for k, v in e.items() if k not in ("id", "name")})
        chars.append(c)
    manifest = {
        "format": 2, "id": coll, "name": name, "provenance": provenance,
        **({"licence": licence} if licence else {}),
        "source": args.source or (prev or {}).get("source") or src.name,
        "imported": datetime.date.today().isoformat(),
        "autoAssign": bool((prev or {}).get("autoAssign", False)),
        "legacyIds": legacy,
        "height": height,
        "sheet": f"sheet-{pixel_hash(atlas)[:10]}.png",
        "characters": chars,
    }
    active = sum(1 for c in chars if not c["retired"])
    log(f"{coll}: {active} characters ({len(kept)} kept, {len(added)} new, {len(restored)} back, "
        f"{len(retired)} retired; {len(chars) - active} retired in all)")
    if added:
        log(f"  new: {' '.join(added)}")
    if restored:
        log(f"  back: {' '.join(restored)}")
    if retired:
        log(f"  retired: {' '.join(retired)}")
    for line in near_log:
        log(f"  near match (art changed slightly, kept the id): {line}")
    if same(prev, manifest):
        log(f"  unchanged: nothing written to {folder}")
        return manifest
    if args.dry_run:
        log(f"  dry run: nothing written (would write {folder})")
        return manifest
    backups = save(folder, manifest, png_bytes(atlas), prev)
    log(f"  written to {folder}")
    if backups:
        log(f"  previous import kept as {' and '.join(backups)}. {restore_hint(folder)}")
    return manifest


def do_migrate(args, log):
    coll = args.collection or "crew"
    if not ID_RE.match(coll):
        fail("--collection must be 1 to 32 characters of a-z, 0-9 and '-'.")
    pack = Path(args.pack).expanduser()
    src_manifest, src_sheet = pack / "characters.json", pack / "sheet.png"
    if not src_manifest.is_file() or not src_sheet.is_file():
        fail(f"No format-1 pack (characters.json and sheet.png) in {pack}.")
    legacy = json.loads(src_manifest.read_text())
    if legacy.get("format") == 2 or not isinstance(legacy.get("characters"), list):
        fail(f"{src_manifest} is not a format-1 pack.")
    folder = check_out(Path(args.out).expanduser() / coll, forbidden=[pack])
    sheet_data = src_sheet.read_bytes()
    sheet = read_png(src_sheet)
    if sheet.w > MAX_ATLAS or sheet.h > MAX_ATLAS:
        fail(f"{src_sheet} is larger than {MAX_ATLAS} x {MAX_ATLAS} px, which the app can't read.")
    check_entries(len(legacy["characters"]), 0)
    chars, seen, overrun = [], set(), []
    for c in legacy["characters"]:
        bx, by, bw, bh = c["body"]
        qx, qy, qw, qh = c["portrait"]
        if c["id"] in seen or bx < 0 or by < 0 or bx + bw > sheet.w or by + bh > sheet.h \
                or not (0 <= qx < sheet.w and 0 <= qy < sheet.h):
            fail(f"Character {c['id']} in {src_manifest} is duplicated or outside the sheet.")
        if qx + qw > sheet.w or qy + qh > sheet.h:
            overrun.append(c["id"])  # the v1 importer's cells could be narrower than a portrait
        seen.add(c["id"])
        chars.append({"id": c["id"], "name": c["name"], "body": list(c["body"]), "portrait": list(c["portrait"]),
                      "sig": signature(sheet.crop(bx, by, bw, bh)), "retired": False})
    manifest = {
        "format": 2, "id": coll, "name": args.name or legacy.get("collection") or "IDOLVERSE Crew",
        "provenance": "imported",
        "licence": args.licence or "Not recorded: the Product Owner's own pack, imported before collections "
                                   "existed. Stays on this Mac.",
        "source": args.source or "src/characters/pack (format 1)",
        "imported": datetime.date.today().isoformat(),
        "autoAssign": True, "legacyIds": True,
        "height": legacy.get("height", 40),
        "sheet": f"sheet-{pixel_hash(sheet)[:10]}.png",
        "characters": chars,
    }
    log(f"{coll}: {len(chars)} characters from the format-1 pack")
    log(f"  ids: {' '.join(c['id'] for c in chars)}")
    if overrun:
        log(f"  note: portraits of {' '.join(overrun)} reach past the sheet's edge (kept as they are)")
    prev = load_manifest(folder)
    if prev is not None:
        if same(prev, manifest):
            log(f"  already migrated: nothing written to {folder}")
            return manifest
        fail(f"{folder} already holds a different '{coll}' collection; migrate only creates it. Re-import "
             "with --collection to update it, or move that folder away first.")
    if args.dry_run:
        log(f"  dry run: nothing written (would write {folder})")
        return manifest
    save(folder, manifest, sheet_data, None)
    log(f"  written to {folder}")
    return manifest


def main(argv=None, log=print):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0],
                                 formatter_class=argparse.RawDescriptionHelpFormatter, epilog=__doc__)
    ap.add_argument("input", nargs="?", help="a sprite sheet PNG or a folder of one PNG per character")
    ap.add_argument("--collection", help="the collection's id and folder name: a-z, 0-9 and '-'")
    ap.add_argument("--out", default=str(DEFAULT_OUT), help="the characters folder (default: the app's data folder)")
    ap.add_argument("--name", help="the collection's display name")
    ap.add_argument("--provenance", choices=["imported", "original"], help="default: imported")
    ap.add_argument("--licence", "--license", dest="licence", help="required for imported collections")
    ap.add_argument("--source", help="where the art came from (free text)")
    ap.add_argument("--height", type=int, help="each character's height in the office, in art pixels (default 40, at most 128)")
    ap.add_argument("--migrate", action="store_true", help="turn the format-1 dev pack into the 'crew' collection")
    ap.add_argument("--pack", default=str(LEGACY_PACK), help="the format-1 pack for --migrate")
    ap.add_argument("--dry-run", action="store_true", help="report what would change; write nothing")
    args = ap.parse_args(argv)
    if args.height is not None and not 8 <= args.height <= MAX_HEIGHT:
        ap.error(f"--height must be between 8 and {MAX_HEIGHT} (the app's limit)")
    try:
        if args.migrate:
            return do_migrate(args, log)
        if not args.input:
            ap.error("give a sprite sheet or folder (or --migrate)")
        return do_import(args, log)
    except ImportError_ as e:
        sys.exit(str(e))


if __name__ == "__main__":
    main()

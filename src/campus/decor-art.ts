// The decorations you can place in a campus spot (Phase 3 batch 3A, D42/D43): ten original items
// from the catalogue (src/game/extras.json), and the frames that turn any character into a poster or
// a plush. All original designs, drawn in code at 16 px per tile in the theme's colours (P), outlined
// like every prop, and kept clear of the status colours in every theme.
//
// Every sprite fits a 1 × 1 footprint: 16 art px wide (18 with the outline), at most 32 tall (34),
// bottom-aligned like a prop, so `up` = art height − 16 + 1 for the outline.

import { type Sprite, P, canvas, currentTheme, outlined, rect, shade } from "../office/art";
import { STATUS } from "../themes/status";

type Ctx = CanvasRenderingContext2D;

// ---- colour --------------------------------------------------------------------------------------

/** `#rrggbb` or `rgb(…)` as [r, g, b]. */
function rgbOf(col: string): [number, number, number] {
  const m = col.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
  const n = m ? (+m[1] << 16) | (+m[2] << 8) | +m[3] : parseInt(col.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** The colour `t` of the way from `a` to `b`. */
function mix(a: string, b: string, t: number): string {
  const x = rgbOf(a);
  const y = rgbOf(b);
  const c = (k: number) => Math.round(x[k] + (y[k] - x[k]) * t);
  return `rgb(${c(0)},${c(1)},${c(2)})`;
}

/** CIE L*a*b* (D65) of an sRGB colour. */
function lab(col: string): [number, number, number] {
  const [r, g, b] = rgbOf(col).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
  const y = r * 0.2126 + g * 0.7152 + b * 0.0722;
  const z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

/** The colours that mean something in the world: needs you, working, done, the needs-you tag, and
 * the usage amber (retired from decoration in C7). Decorations keep clear of all of them. */
const SIGNALS = [STATUS.needs, STATUS.working, STATUS.done, STATUS.needsTag, "#e5b567"].map(lab);
/** How far (CIE76 ΔE) a decoration colour stays from every signal. The test holds them to 15; the
 * art keeps one point of margin. */
const CLEAR = 16;

const clearOfStatus = (col: string) => {
  const p = lab(col);
  return SIGNALS.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) >= CLEAR);
};

/** The first candidate that's clear of the status colours; the last is a fixed colour that always
 * is, so a theme whose palette sits near a status colour still gets a safe stand-in. */
function safe(...cands: string[]): string {
  return cands.find(clearOfStatus) ?? cands[cands.length - 1];
}

/** The theme's sky (P3), with the same fallbacks as the campus art. */
function sky() {
  const q = P as typeof P & Partial<{ sky: string; skyHi: string; star: string }>;
  return { sky: q.sky ?? P.void, skyHi: q.skyHi ?? shade(P.void, 0.15), star: q.star ?? "#ffffff" };
}

/** `shade(col, f)`, unless that lands near a status colour: then a stronger step, else `col` itself. */
function tone(col: string, f: number): string {
  return safe(shade(col, f), shade(col, f * 1.7), col);
}

const WHITE = "#ffffff";
const WARM = "#fff1c8";
/** A bright, lemony gold: the trophies' `#e8c25a` sits too near the usage amber for a decoration. */
const GOLD = "#f2cf3e";
const GOLD_HI = "#fff3b0";
const GOLD_LO = "#b8892a";

/** The colours most items share, picked once per sprite for the current theme. */
function ink() {
  const accent = safe(P.chair, P.rugs[0], P.rugs[7], "#e7a0c4");
  return {
    accent,
    accentHi: safe(P.chairHi, shade(accent, 0.3), WARM),
    lamp: safe(P.lampShade[1], P.lampShade[2], WARM),
    metal: safe(P.steel, P.leg, "#5b5566"),
    stone: safe(P.stone[0], "#c9c5cf"),
    stoneHi: safe(P.stone[1], WHITE),
    stoneLo: safe(P.stone[2], "#8f8b94"),
    leaf: safe(P.leaves[0], P.leaves[2], "#4f7d55"),
    leafLo: safe(P.leaves[2], shade(P.leaves[0], -0.25), "#3b5f40"),
  };
}

// ---- drawing helpers ------------------------------------------------------------------------------

/** Paints a mask of rows ("#" filled) at (x, y) in `col`. */
function mask(g: Ctx, rows: string[], x: number, y: number, col: string) {
  rows.forEach((row, v) => [...row].forEach((ch, u) => ch === "#" && rect(g, x + u, y + v, 1, 1, col)));
}

/** A one-pixel line from (x0, y0) to (x1, y1), stepped. */
function line(g: Ctx, x0: number, y0: number, x1: number, y1: number, col: string) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let k = 0; k <= n; k++) rect(g, Math.round(x0 + ((x1 - x0) * k) / (n || 1)), Math.round(y0 + ((y1 - y0) * k) / (n || 1)), 1, 1, col);
}

/** A filled disc of diameter `d` with its top-left at (x, y); `ink(i, j)` colours each pixel. */
function disc(g: Ctx, x: number, y: number, d: number, ink: (i: number, j: number) => string) {
  const r = d / 2;
  for (let j = 0; j < d; j++)
    for (let i = 0; i < d; i++) if ((i + 0.5 - r) ** 2 + (j + 0.5 - r) ** 2 <= r * r + 0.5) rect(g, x + i, y + j, 1, 1, ink(i, j));
}

const STAR5 = ["..#..", "#####", ".###.", ".###.", "#...#"];
const STAR7 = ["...#...", "..###..", "#######", ".#####.", "..###..", ".##.##.", "##...##"];
const HEART5 = [".#.#.", "#####", ".###.", "..#.."];
const HEART7 = [".##.##.", "#######", "#######", ".#####.", "..###..", "...#..."];
const HEART8 = [".##..##.", "########", "########", "########", ".######.", "..####..", "...##..."];

/** A canvas of art `h` px tall on the 16 px footprint, and the sprite it makes once drawn. */
function art(h: number, draw: (g: Ctx) => void): Sprite {
  const [c, g] = canvas(16, h);
  draw(g);
  return outlined({ img: c, up: h - 16 });
}

// ---- the original items ---------------------------------------------------------------------------

/** A paper lantern with a star cut out of it, glowing on a slim post. */
function starLantern(): Sprite {
  const k = ink();
  return art(30, (g) => {
    rect(g, 7, 0, 2, 1, k.metal);
    rect(g, 5, 1, 6, 1, k.metal);
    rect(g, 4, 2, 8, 11, k.lamp);
    rect(g, 3, 3, 10, 9, k.lamp);
    // Paper ribs, and the shade's lower half a touch deeper.
    rect(g, 3, 9, 10, 3, tone(k.lamp, -0.06));
    rect(g, 5, 3, 1, 9, tone(k.lamp, -0.12));
    rect(g, 10, 3, 1, 9, tone(k.lamp, -0.12));
    mask(g, STAR5, 6, 4, mix(k.lamp, WHITE, 0.75));
    rect(g, 8, 5, 1, 1, WHITE);
    rect(g, 5, 13, 6, 1, k.metal);
    // The post and its foot.
    rect(g, 7, 14, 2, 12, k.metal);
    rect(g, 7, 14, 1, 12, tone(k.metal, 0.2));
    rect(g, 5, 26, 6, 1, k.metal);
    rect(g, 4, 27, 8, 2, tone(k.metal, -0.2));
    rect(g, 4, 29, 8, 1, tone(k.metal, -0.35));
  });
}

/** Three round plushies in a heap, a cloud at the back, a heart and a ball in front, all asleep. */
function plushPile(): Sprite {
  const k = ink();
  const cloud = safe(P.rugs[2], P.stone[1], "#d9d4de");
  const heart = k.accent;
  const ball = safe(P.rugs[3], P.rugs[5], P.lampShade[1], WARM);
  const blush = safe("#f59ab9", "#f7b8d0");
  const sleepy = (g: Ctx, x: number, y: number, gap: number) => {
    rect(g, x, y, 2, 1, P.outline);
    rect(g, x + gap, y, 2, 1, P.outline);
  };
  return art(18, (g) => {
    // The cloud, behind.
    rect(g, 5, 3, 7, 7, cloud);
    rect(g, 3, 5, 11, 5, cloud);
    rect(g, 6, 2, 2, 1, cloud);
    rect(g, 9, 1, 3, 2, cloud);
    rect(g, 6, 2, 1, 1, tone(cloud, 0.3));
    sleepy(g, 6, 5, 4);
    // The heart, front left.
    mask(g, HEART8, 0, 8, heart);
    rect(g, 1, 9, 1, 1, tone(heart, 0.35));
    rect(g, 2, 14, 4, 1, tone(heart, -0.15));
    sleepy(g, 1, 11, 4);
    rect(g, 1, 12, 1, 1, blush);
    rect(g, 6, 12, 1, 1, blush);
    // The ball, front right.
    disc(g, 8, 9, 8, (i, j) => (j >= 6 ? tone(ball, -0.12) : i <= 2 && j <= 2 ? tone(ball, 0.3) : ball));
    sleepy(g, 9, 12, 4);
    rect(g, 11, 14, 2, 1, P.outline);
    rect(g, 8, 17, 8, 1, tone(ball, -0.2));
  });
}

/** A square raised planter on little feet, with tall-stemmed round blooms. */
function flowerPlanter(): Sprite {
  const k = ink();
  const box = safe(P.pot, P.deskFront, "#a0806a");
  const blooms = [P.rugs[0], P.rugs[3], P.rugs[5], P.rugs[7], P.chair].filter(clearOfStatus);
  const bloom = (n: number) => (blooms.length ? blooms[n % blooms.length] : WARM);
  const middle = safe(P.lampShade[1], WARM);
  return art(24, (g) => {
    // Stems and leaves.
    for (const [x, top] of [[3, 5], [6, 3], [9, 6], [12, 4]] as const) rect(g, x, top, 1, 13 - top, k.leafLo);
    for (const [x, y] of [[1, 9], [4, 7], [7, 10], [10, 8], [13, 10]] as const) rect(g, x, y, 2, 1, k.leaf);
    rect(g, 2, 11, 12, 2, k.leaf);
    rect(g, 4, 11, 1, 1, k.leafLo);
    rect(g, 10, 12, 1, 1, k.leafLo);
    // Blooms: a plus with filled corners, a lit petal and a centre.
    [[2, 3], [5, 1], [8, 4], [11, 2]].forEach(([x, y], n) => {
      const col = bloom(n);
      rect(g, x, y, 3, 3, col);
      rect(g, x + 1, y - 1, 1, 5, col);
      rect(g, x - 1, y + 1, 5, 1, col);
      rect(g, x, y, 1, 1, tone(col, 0.35));
      rect(g, x + 1, y + 1, 1, 1, middle);
    });
    // The planter: a rim, slatted sides, and feet.
    rect(g, 1, 13, 14, 2, tone(box, 0.18));
    rect(g, 2, 15, 12, 7, box);
    rect(g, 5, 15, 1, 7, tone(box, -0.15));
    rect(g, 10, 15, 1, 7, tone(box, -0.15));
    rect(g, 2, 21, 12, 1, tone(box, -0.25));
    rect(g, 2, 22, 2, 2, tone(box, -0.3));
    rect(g, 12, 22, 2, 2, tone(box, -0.3));
  });
}

/** Three balloons, a heart, a ball and a star, on strings tied to a little weight. */
function balloonBunch(): Sprite {
  const k = ink();
  const heart = k.accent;
  const ball = safe(P.rugs[2], P.rugs[6], P.stone[0], "#d9d4de");
  const star = k.lamp;
  const string = tone(k.metal, -0.25);
  return art(30, (g) => {
    line(g, 8, 25, 8, 9, string);
    line(g, 7, 25, 3, 13, string);
    line(g, 9, 25, 12, 15, string);
    // The ball, at the back.
    disc(g, 5, 0, 7, (_, j) => (j >= 5 ? tone(ball, -0.12) : ball));
    rect(g, 6, 1, 1, 2, WHITE);
    rect(g, 8, 7, 1, 1, tone(ball, -0.25));
    // The heart, left.
    mask(g, HEART7, 0, 6, heart);
    rect(g, 1, 7, 1, 1, WHITE);
    rect(g, 3, 12, 1, 1, tone(heart, -0.25));
    // The star, right.
    mask(g, STAR7, 9, 7, star);
    rect(g, 12, 8, 1, 2, WHITE);
    rect(g, 12, 14, 1, 1, tone(star, -0.25));
    // The weight.
    rect(g, 6, 26, 4, 1, tone(k.metal, 0.2));
    rect(g, 5, 27, 6, 3, k.metal);
    rect(g, 5, 29, 6, 1, tone(k.metal, -0.25));
  });
}

/** A vase holding three lightsticks: a heart, a star and a round one. */
function lightstickVase(): Sprite {
  const k = ink();
  const vase = safe(P.stone[0], P.rugs[2], "#c9c5cf");
  const ball = safe(P.rugs[0], P.rugs[5], P.stone[1], WHITE);
  return art(24, (g) => {
    // Handles.
    line(g, 6, 13, 3, 6, k.metal);
    rect(g, 7, 6, 2, 8, k.metal);
    line(g, 9, 13, 12, 7, k.metal);
    // Heads.
    mask(g, HEART5, 1, 2, k.accentHi);
    rect(g, 2, 3, 1, 1, WHITE);
    mask(g, STAR5, 6, 0, k.lamp);
    rect(g, 8, 1, 1, 1, WHITE);
    disc(g, 11, 3, 4, () => ball);
    rect(g, 12, 4, 1, 1, WHITE);
    // The vase: a lip, a neck, a round belly with a band in the accent.
    rect(g, 5, 13, 6, 1, tone(vase, 0.25));
    rect(g, 6, 14, 4, 2, vase);
    rect(g, 4, 16, 8, 6, vase);
    rect(g, 5, 22, 6, 2, tone(vase, -0.15));
    rect(g, 4, 18, 8, 1, k.accent);
    rect(g, 5, 16, 1, 4, tone(vase, 0.3));
    rect(g, 11, 17, 1, 5, tone(vase, -0.15));
  });
}

/** A floor lamp with a cloud for a shade, lit warm underneath, and a pull cord. */
function cloudLamp(): Sprite {
  const k = ink();
  const cloud = safe(mix(P.stone[1], WHITE, 0.3), WHITE);
  return art(28, (g) => {
    rect(g, 7, 9, 2, 16, k.metal);
    rect(g, 7, 9, 1, 16, tone(k.metal, 0.2));
    // The cloud.
    rect(g, 4, 1, 4, 2, cloud);
    rect(g, 9, 2, 4, 2, cloud);
    rect(g, 2, 3, 12, 3, cloud);
    rect(g, 1, 5, 14, 4, cloud);
    rect(g, 5, 2, 2, 1, WHITE);
    rect(g, 1, 8, 14, 1, tone(cloud, -0.08));
    rect(g, 2, 9, 12, 1, k.lamp);
    // The cord and its bead.
    rect(g, 12, 10, 1, 3, tone(k.metal, -0.2));
    rect(g, 12, 13, 1, 1, k.accent);
    // The foot.
    rect(g, 5, 25, 6, 1, k.metal);
    rect(g, 4, 26, 8, 2, tone(k.metal, -0.25));
  });
}

/** A mirror ball on a slim stand: stepped facets, lit top left, with two reflected glints. */
function mirrorBall(): Sprite {
  const k = ink();
  const tint = safe(mix(k.accent, WHITE, 0.45), k.stoneHi);
  const glint = safe(sky().star, WHITE);
  return art(32, (g) => {
    disc(g, 2, 0, 12, (i, j) => {
      const cell = ((i >> 1) + (j >> 1)) % 2;
      const d = i + j; // 0 at the top left, 22 at the bottom right
      if (d <= 6) return cell ? WHITE : k.stoneHi;
      if (d >= 16) return cell ? k.stoneLo : tone(k.stoneLo, -0.15);
      if ((i >> 1) === 4 && (j >> 1) === 1) return tint;
      return cell ? k.stone : k.stoneHi;
    });
    // Sparkles off the facets.
    rect(g, 4, 2, 1, 3, glint);
    rect(g, 3, 3, 3, 1, glint);
    rect(g, 10, 6, 1, 1, WHITE);
    // The cap, the pole and the foot.
    rect(g, 6, 12, 4, 1, tone(k.metal, -0.2));
    rect(g, 7, 13, 2, 15, k.metal);
    rect(g, 7, 13, 1, 15, tone(k.metal, 0.2));
    rect(g, 5, 28, 6, 1, k.metal);
    rect(g, 3, 29, 10, 2, tone(k.metal, -0.2));
    rect(g, 3, 31, 10, 1, tone(k.metal, -0.35));
  });
}

/** A framed gold record with a little gold name plate, on an easel. */
function goldRecord(): Sprite {
  const k = ink();
  const frame = safe(P.shelf, P.deskDark, "#5b4636");
  const mat = safe(P.wallFace, k.stoneHi, WHITE);
  return art(26, (g) => {
    // The easel's back leg, then the frame and its mat.
    rect(g, 7, 19, 2, 6, tone(frame, -0.25));
    rect(g, 1, 0, 14, 20, frame);
    rect(g, 1, 0, 14, 1, tone(frame, 0.2));
    rect(g, 2, 1, 12, 18, mat);
    // The disc: gold, lit top left, a groove, the label in the accent and the hole.
    disc(g, 3, 2, 10, (i, j) => (i + j <= 5 ? GOLD_HI : i + j >= 14 ? GOLD_LO : GOLD));
    for (const [x, y] of [[5, 5], [10, 7], [6, 10], [9, 4]] as const) rect(g, x, y, 1, 1, GOLD_LO);
    rect(g, 6, 5, 4, 4, k.accent);
    rect(g, 7, 5, 2, 4, k.accent);
    rect(g, 7, 6, 2, 2, k.accent);
    rect(g, 8, 6, 1, 1, P.outline);
    // The name plate.
    rect(g, 5, 14, 6, 3, GOLD_LO);
    rect(g, 6, 15, 4, 1, GOLD_HI);
    // The easel's front legs.
    rect(g, 3, 20, 2, 5, frame);
    rect(g, 11, 20, 2, 5, frame);
    rect(g, 2, 25, 3, 1, tone(frame, -0.3));
    rect(g, 11, 25, 3, 1, tone(frame, -0.3));
  });
}

/** A small stone birdbath fountain with a star on top, water falling into the basin. */
function fountain(): Sprite {
  const k = ink();
  const s = sky();
  const water = safe(mix(WHITE, s.skyHi, 0.35), mix(WHITE, s.skyHi, 0.2), mix(WHITE, k.stoneHi, 0.5), "#eef0f6");
  const waterLo = safe(mix(water, s.sky, 0.15), tone(water, -0.08), water);
  return art(22, (g) => {
    // The star on top, the small bowl and its column.
    mask(g, STAR5, 6, 0, k.accentHi);
    rect(g, 8, 1, 1, 1, WHITE);
    rect(g, 4, 5, 8, 1, k.stoneHi);
    rect(g, 5, 5, 6, 1, water);
    rect(g, 4, 6, 8, 1, k.stone);
    rect(g, 5, 7, 6, 1, k.stoneLo);
    // A curtain of water falling from the bowl into the basin, streaked, behind the column (one
    // solid shape, so the outline stays clean).
    rect(g, 4, 8, 8, 4, water);
    for (const [x, y] of [[5, 8], [5, 10], [10, 9], [10, 11]] as const) rect(g, x, y, 1, 1, waterLo);
    rect(g, 7, 8, 2, 5, k.stone);
    rect(g, 7, 8, 1, 5, k.stoneHi);
    // The basin: a rim round the water, the bowl, and its foot.
    rect(g, 1, 12, 14, 1, k.stoneHi);
    rect(g, 0, 13, 16, 2, k.stoneHi);
    rect(g, 2, 13, 12, 1, water);
    rect(g, 4, 13, 2, 1, waterLo);
    rect(g, 10, 13, 3, 1, waterLo);
    rect(g, 1, 15, 14, 3, k.stone);
    rect(g, 2, 18, 12, 1, k.stoneLo);
    rect(g, 5, 19, 6, 2, k.stoneLo);
    rect(g, 4, 21, 8, 1, tone(k.stoneLo, -0.2));
  });
}

/** A swallow-tailed banner between two poles: a little globe and four gold stars, one per city. */
function tourBanner(): Sprite {
  const k = ink();
  const cloth = k.accent;
  const globe = safe(mix(sky().skyHi, WHITE, 0.55), k.stoneHi);
  return art(32, (g) => {
    // Poles with gold tips, and a cross bar.
    for (const x of [0, 14]) {
      rect(g, x, 2, 2, 28, k.metal);
      rect(g, x, 2, 1, 28, tone(k.metal, 0.2));
      rect(g, x, 0, 2, 2, GOLD);
      rect(g, x, 30, 2, 2, tone(k.metal, -0.3));
    }
    rect(g, 2, 3, 12, 1, tone(k.metal, -0.2));
    // The cloth, hemmed in gold, with a swallow tail.
    rect(g, 2, 4, 12, 15, cloth);
    rect(g, 2, 4, 12, 1, GOLD);
    rect(g, 2, 19, 5, 1, cloth);
    rect(g, 9, 19, 5, 1, cloth);
    rect(g, 2, 20, 3, 1, cloth);
    rect(g, 11, 20, 3, 1, cloth);
    rect(g, 2, 21, 1, 1, cloth);
    rect(g, 13, 21, 1, 1, cloth);
    rect(g, 2, 5, 1, 14, tone(cloth, 0.25));
    // The globe, with a meridian and an equator.
    disc(g, 4, 6, 8, (i, j) => (i + j <= 4 ? mix(globe, WHITE, 0.5) : globe));
    rect(g, 7, 6, 1, 8, tone(globe, -0.18));
    rect(g, 4, 9, 8, 1, tone(globe, -0.18));
    // Four cities, four stars.
    for (const x of [3, 6, 9, 12]) {
      rect(g, x, 16, 1, 1, GOLD);
      rect(g, x, 15, 1, 1, GOLD_HI);
    }
  });
}

const ITEMS: Record<string, () => Sprite> = {
  "star-lantern": starLantern,
  "plush-pile": plushPile,
  "flower-planter": flowerPlanter,
  "balloon-bunch": balloonBunch,
  "lightstick-vase": lightstickVase,
  "cloud-lamp": cloudLamp,
  "mirror-ball": mirrorBall,
  "gold-record": goldRecord,
  fountain,
  "tour-banner": tourBanner,
};

const itemCache = new Map<string, Sprite>();
let itemTheme: string | null | undefined;

/** An original decoration by catalogue id (src/game/extras.json), theme-aware, cached per theme like
 *  propSprite. Fits a 1×1 tile footprint (16 px wide; may rise above it, `up` = px above the footprint;
 *  ≤ 32 px tall overall). null for unknown ids. */
export function decorSprite(id: string): Sprite | null {
  if (!Object.prototype.hasOwnProperty.call(ITEMS, id)) return null;
  if (itemTheme !== currentTheme()) {
    itemCache.clear();
    itemTheme = currentTheme();
  }
  let s = itemCache.get(id);
  if (!s) itemCache.set(id, (s = ITEMS[id]()));
  return s;
}

// ---- characters as posters and plushies ------------------------------------------------------------

/** Shrinks a character's art by a whole factor, for crisp pixels: it trims the empty margin, then
 * each k × k block becomes one pixel if at least half of it is filled, in the block's most common
 * colour (the darker one on a tie, so eyes and outlines survive). Only ever in memory. */
function shrink(src: HTMLCanvasElement, maxW: number, maxH: number, minK: number): HTMLCanvasElement {
  const w = src.width;
  const h = src.height;
  if (w < 1 || h < 1) return canvas(1, 1)[0];
  let data: Uint8ClampedArray | null = null;
  try {
    data = src.getContext("2d")!.getImageData(0, 0, w, h).data;
  } catch {
    data = null; // a canvas we may not read: fall back to plain nearest-neighbour below
  }
  if (!data) {
    const k = Math.max(minK, Math.ceil(w / maxW), Math.ceil(h / maxH));
    const [c, g] = canvas(Math.max(1, Math.floor(w / k)), Math.max(1, Math.floor(h / k)));
    g.drawImage(src, 0, 0, w, h, 0, 0, c.width, c.height);
    return c;
  }
  const d = data;
  const solid = (x: number, y: number) => d[(y * w + x) * 4 + 3] >= 128;
  let x0 = w;
  let y0 = h;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (solid(x, y)) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
  if (x1 < 0) return canvas(1, 1)[0];
  const bw = x1 - x0 + 1;
  const bh = y1 - y0 + 1;
  const k = Math.max(minK, Math.ceil(bw / maxW), Math.ceil(bh / maxH));
  const [c, g] = canvas(Math.ceil(bw / k), Math.ceil(bh / k));
  for (let v = 0; v < c.height; v++)
    for (let u = 0; u < c.width; u++) {
      const count = new Map<number, number>();
      let cells = 0;
      let filled = 0;
      for (let j = 0; j < k; j++)
        for (let i = 0; i < k; i++) {
          const x = x0 + u * k + i;
          const y = y0 + v * k + j;
          if (x > x1 || y > y1) continue;
          cells++;
          if (!solid(x, y)) continue;
          filled++;
          const p = (y * w + x) * 4;
          const rgb = (d[p] << 16) | (d[p + 1] << 8) | d[p + 2];
          count.set(rgb, (count.get(rgb) ?? 0) + 1);
        }
      if (filled * 2 < cells) continue;
      let best = -1;
      let most = 0;
      const lum = (n: number) => ((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114;
      for (const [rgb, n] of count) if (n > most || (n === most && lum(rgb) < lum(best))) [best, most] = [rgb, n];
      rect(g, u, v, 1, 1, `rgb(${(best >> 16) & 255},${(best >> 8) & 255},${best & 255})`);
    }
  return c;
}

/** Per source canvas, per theme: built once, so drawing one costs a single drawImage. */
function memo(cache: WeakMap<HTMLCanvasElement, Map<string, Sprite>>, src: HTMLCanvasElement, build: () => Sprite): Sprite {
  const key = String(currentTheme());
  let m = cache.get(src);
  if (!m) cache.set(src, (m = new Map()));
  let s = m.get(key);
  if (!s) m.set(key, (s = build()));
  return s;
}

const posters = new WeakMap<HTMLCanvasElement, Map<string, Sprite>>();
const plushes = new WeakMap<HTMLCanvasElement, Map<string, Sprite>>();

/** The picture area inside the poster's frame. */
const PIC = { x: 2, y: 2, w: 12, h: 13 };

/** A character's portrait in an original frame on a small stand, for `poster:<id>` decorations. Fits 1×1, rises like a standee. */
export function posterSprite(portrait: HTMLCanvasElement): Sprite {
  return memo(posters, portrait, () => {
    const k = ink();
    const frame = k.accent;
    const mat = safe(P.stone[1], WHITE);
    const pic = shrink(portrait, PIC.w, PIC.h, 1);
    return art(30, (g) => {
      // The frame, lit along the top, a pale mat, and a backdrop in a wash of the accent.
      rect(g, 0, 0, 16, 17, frame);
      rect(g, 0, 0, 16, 1, tone(frame, 0.25));
      rect(g, 0, 16, 16, 1, tone(frame, -0.2));
      rect(g, 1, 1, 14, 15, mat);
      rect(g, PIC.x, PIC.y, PIC.w, PIC.h, safe(mix(mat, frame, 0.25), mat));
      // The portrait, centred, standing on the bottom of the picture.
      g.drawImage(pic, PIC.x + Math.floor((PIC.w - pic.width) / 2), PIC.y + PIC.h - pic.height);
      // A gold star sticker in the corner.
      mask(g, [".#.", "###", ".#."], 13, 0, GOLD);
      rect(g, 14, 1, 1, 1, GOLD_HI);
      // The stand.
      rect(g, 7, 17, 2, 10, k.metal);
      rect(g, 7, 17, 1, 10, tone(k.metal, 0.2));
      rect(g, 5, 27, 6, 1, k.metal);
      rect(g, 3, 28, 10, 2, tone(k.metal, -0.25));
    });
  });
}

/** A character as a plush: the standing frame halved (nearest-neighbour or your shrink) on an original cushion, for `plush:<id>`. Fits 1×1. */
export function plushSprite(body: HTMLCanvasElement): Sprite {
  return memo(plushes, body, () => {
    const cushion = safe(P.rugs[3], P.rugs[0], P.stone[0], "#d9d4de");
    // Halved, or shrunk further if a big figure wouldn't otherwise fit the tile.
    const mini = shrink(body, 14, 26, 2);
    const h = Math.max(16, mini.height + 2);
    return art(h, (g) => {
      // A round cushion, buttoned, with a little gold tag.
      rect(g, 1, h - 5, 14, 1, tone(cushion, 0.25));
      rect(g, 0, h - 4, 16, 3, cushion);
      rect(g, 1, h - 1, 14, 1, tone(cushion, -0.2));
      rect(g, 4, h - 3, 1, 1, tone(cushion, -0.18));
      rect(g, 11, h - 3, 1, 1, tone(cushion, -0.18));
      // The plush, sitting into the cushion.
      g.drawImage(mini, Math.floor((16 - mini.width) / 2), h - 2 - mini.height);
      rect(g, 13, h - 3, 2, 2, GOLD);
    });
  });
}

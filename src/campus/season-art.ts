// The campus through the year (Phase 3 batch 3B, D42–D44): what each season and event adds to the
// ground and to the outdoor props. Blossom in spring, warm leaves in autumn, snow in winter (paths
// always swept clear), and the Year-End Awards' carpet, fairy lights, wreaths and banner. All original,
// drawn in code in the theme's colours (P), kept clear of the status colours in every theme, and
// deterministic: hashes of tile and pixel, never Math.random, so the same scene always looks the same.
//
// The ground is baked once per scene into the floor layer (`seasonFloor`), and a prop's variant is a
// cached sprite the same size as the plain one (`seasonProp`), so seasons cost nothing per frame.
// Summer's dream house never wears any of it.

import { type Sprite, P, TILE, canvas, currentTheme, outlined, rect, rng, shade } from "../office/art";
import type { Layout } from "../office/layout";
import { CAMPUS_ART } from "./art";
import { GOLD, GOLD_HI, GOLD_LO, WARM, WHITE, clearOfStatus, mask, mix, rgbOf, safe, sky } from "./decor-art";
import { pixelText, textWidth } from "./font";

type Ctx = CanvasRenderingContext2D;

export type Season = "spring" | "summer" | "autumn" | "winter";
export type EventId = "year-end-awards" | "fan-love-week" | "campus-festival" | "costume-party";
export type Weather = "clear" | "cloudy" | "rain" | "petals" | "leaves" | "snow" | "sun";
/** What the campus is wearing: the season, and the event on now, if any. */
export interface Scene {
  season: Season;
  event: EventId | null;
}

// The campus's tile kinds (CT in campus/layout.ts) and walls (T in office/layout.ts), as numbers so
// this file needs neither at load time.
const WALL = 1;
const DOOR = 4;
const GRASS = 5;
const PATH = 6;
const DECK = 14;
const ZONE_OUTSIDE = 0;
const ZONE_LOBBY = 1;

// ---- colour -----------------------------------------------------------------------------------------

/** A fixed hash of a cell and a channel, in [0, 1). */
export function hash01(x: number, y: number, k: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((k | 0) + 1, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** A colour at alpha `a`, as `rgba(…)`. */
export function rgba(col: string, a: number): string {
  const [r, g, b] = rgbOf(col);
  return `rgba(${r},${g},${b},${a})`;
}

/** Every colour the seasons paint with, for the current theme. Each one is checked against the status
 * colours, with a fixed stand-in that always passes. */
export function seasonInk() {
  const theme = currentTheme();
  const s = sky();
  const night = theme === "midnight";
  // Snow: white with a breath of the sky. In MIDNIGHT it's moonlit, pale periwinkle shading to
  // violet, never toward the black sky, which turned it to grey slush (D45, design review).
  const snow0 = mix(WHITE, s.skyHi, 0.08);
  const snow = safe(night ? "#dce3f7" : snow0, "#f4f4f8");
  const snowLo = night ? safe("#c3c8ea", "#d0d4ee") : safe(mix(snow, s.sky, 0.12), mix(snow, "#8a8aa0", 0.12), "#e2e2ea");
  const snowShadow = night ? safe("#9a98d0", "#a8a6d8") : safe(mix(snow, s.sky, 0.3), mix(snow, "#6a6a80", 0.3), "#b8b8c8");
  // Autumn: each theme's greens turned half way to an autumn triad.
  const [l0, l1, l2] = [P.leaves[0], P.leaves[1], P.leaves[2]];
  const autumn = [
    safe(mix(l0, "#c8893f", 0.5), mix(l0, "#b5703a", 0.5), "#9a7a4a"),
    safe(mix(l2, "#a85d34", 0.5), mix(l2, "#8c5a3c", 0.5), "#7a5a44"),
    safe(mix(l1, "#e0b35a", 0.5), mix(l1, "#d8c070", 0.5), "#a89a5a"),
  ];
  const litter = [safe("#c8893f", "#b5703a"), safe("#a85d34", "#8c5a3c"), safe("#d9a441", "#c49a5a", "#b89a6a"), autumn[0]];
  // Spring: each theme's own bloom colour, and a paler one.
  const blossom = safe(P.leaves[3], P.rugs[0], "#f7b8d0");
  const blossomHi = safe(mix(blossom, WHITE, 0.45), WHITE);
  const blooms = [blossom, blossomHi, safe(P.rugs[0], WARM), safe(P.chairHi, WHITE), WHITE];
  // Year-End: fairy lights (MIDNIGHT: violet and white), evergreen, the carpet in the accent deepened.
  const lights = night ? [WHITE, safe("#c9b8ff", WHITE), safe(P.leaves[3], WHITE)] : [WARM, P.lampShade[0], P.chairHi, P.rugs[0]].filter(clearOfStatus);
  if (lights.length < 2) lights.push(WHITE, WARM);
  const ever = safe(P.leaves[2], shade(P.leaves[0], -0.25), "#3b5f40");
  const everHi = safe(P.leaves[0], P.leaves[1], "#4f7d55");
  // The carpet in the theme's accent (D45): Pink Venom's and Dream's chair colour deepened, Euphoria's
  // rose gold, Midnight's violet. Never red, so it can't read as needs-you.
  const carpet =
    theme === "euphoria"
      ? safe(P.reception.base, "#c48d7e")
      : night
        ? safe(P.rugs[0], "#7a5cf0")
        : safe(shade(P.chair, -0.22), shade(P.chair, -0.38), shade(P.rugs[7], -0.25), "#8a4a7a");
  return {
    snow,
    snowLo,
    snowShadow,
    autumn,
    litter,
    // Light: the litter and the trees carry autumn; a stronger cast made the grass look dry.
    autumnTint: rgba(safe("#c8893f", "#b5703a"), 0.1),
    blossom,
    blossomHi,
    blooms,
    lights,
    wire: safe(shade(ever, -0.3), P.outline),
    ever,
    everHi,
    bow: safe(P.chair, P.rugs[0], "#e7a0c4"),
    bowLo: safe(shade(P.chair, -0.2), shade(P.rugs[0], -0.2), "#b8789a"),
    ribbon: safe(P.rugs[0], P.chairHi, "#e7a0c4"),
    carpet,
    carpetHi: safe(mix(carpet, WHITE, 0.14), carpet),
    carpetLo: safe(shade(carpet, -0.2), shade(carpet, -0.35), carpet),
    soil: "#6b5040",
  };
}
type Ink = ReturnType<typeof seasonInk>;

// ---- the ground ---------------------------------------------------------------------------------

/** Smooth value noise in [0, 1), `cell` pixels to a lattice step. */
function noise(x: number, y: number, cell: number, k: number): number {
  const gx = x / cell;
  const gy = y / cell;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const fx = gx - ix;
  const fy = gy - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash01(ix, iy, k);
  const b = hash01(ix + 1, iy, k);
  const c = hash01(ix, iy + 1, k);
  const d = hash01(ix + 1, iy + 1, k);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/** Draws runs of one colour along a row, merging neighbours: `colourAt(x)` for each 2 px block. */
function runs(g: Ctx, y: number, n: number, colourAt: (b: number) => string | null) {
  let start = 0;
  let cur: string | null = null;
  for (let b = 0; b <= n; b++) {
    const c = b < n ? colourAt(b) : null;
    if (c === cur) continue;
    if (cur) rect(g, start * 2, y, (b - start) * 2, 1, cur);
    cur = c;
    start = b;
  }
}

/** The share of the lawn that drifts may cover (about half; never more). */
const DRIFT = 0.5;

/** Winter on the lawn: soft-edged drifts over about half of it, a ridge along every path, a shadow
 * line under each drift. Worked out on 2 px blocks, drawn as merged runs. */
function snowLawn(g: Ctx, l: Layout, k: Ink) {
  const bw = l.w * 8;
  const bh = l.h * 8;
  const tile = (bx: number, by: number) => (bx < 0 || by < 0 || bx >= bw || by >= bh ? WALL : l.tiles[(by >> 3) * l.w + (bx >> 3)]);
  const snowy = new Uint8Array(bw * bh);
  for (let by = 0; by < bh; by++)
    for (let bx = 0; bx < bw; bx++) {
      if (tile(bx, by) !== GRASS) continue;
      // A ridge two blocks (4 px) deep where the lawn meets a path.
      const ridge = tile(bx, by - 2) === PATH || tile(bx, by + 2) === PATH || tile(bx - 2, by) === PATH || tile(bx + 2, by) === PATH;
      const x = bx * 2 + 1;
      const y = by * 2 + 1;
      const n = 0.62 * noise(x, y, 30, 7) + 0.38 * noise(x, y, 11, 8);
      const edge = Math.abs(n - (1 - DRIFT)) < 0.022;
      if (ridge || (edge ? (bx + by) % 2 === 0 : n > 1 - DRIFT)) snowy[by * bw + bx] = 1;
    }
  const at = (bx: number, by: number) => bx >= 0 && by >= 0 && bx < bw && by < bh && snowy[by * bw + bx] === 1;
  for (let y = 0; y < bh * 2; y++) {
    const by = y >> 1;
    const bottom = (y & 1) === 1;
    runs(g, y, bw, (bx) => {
      if (!at(bx, by)) return null;
      // The lower edge of a drift casts a line of shadow; its upper edge is a touch darker.
      if (bottom && !at(bx, by + 1)) return k.snowShadow;
      if (!bottom && !at(bx, by - 1) && (bx & 1) === 0) return k.snowLo;
      return k.snow;
    });
  }
}

/** Is tile (i, j) part of the hedge round the campus? */
const isHedge = (l: Layout, i: number, j: number) =>
  i >= 0 && j >= 0 && i < l.w && j < l.h && l.tiles[j * l.w + i] === WALL && (l.zones?.[j * l.w + i] ?? 0) === ZONE_OUTSIDE;

/** Which way a hedge tile runs: along the top or bottom of the campus, or down its sides. */
const hedgeAcross = (l: Layout, i: number, j: number) => j === 0 || j === l.h - 1 || (!isHedge(l, i, j - 1) && !isHedge(l, i, j + 1));

/** A snow cap on a hedge tile: a bumpy band along its top (or its middle, down the sides). */
function snowHedge(g: Ctx, l: Layout, i: number, j: number, k: Ink) {
  const [x, y] = [i * TILE, j * TILE];
  if (hedgeAcross(l, i, j)) {
    for (let c = 0; c < TILE; c += 2) {
      const d = 4 + Math.floor(hash01(i * 8 + c, j, 41) * 3);
      rect(g, x + c, y, 2, d, k.snow);
      rect(g, x + c, y + d, 2, 1, k.snowShadow);
    }
    return;
  }
  for (let r = 0; r < TILE; r += 2) {
    const a = 4 + Math.floor(hash01(i, j * 8 + r, 42) * 2);
    const b = 11 + Math.floor(hash01(i, j * 8 + r, 43) * 2);
    rect(g, x + a, y + r, b - a, 2, k.snow);
    rect(g, x + b, y + r, 1, 2, k.snowShadow);
  }
}

/** The deck, dusted with snow only where it meets a wall or the hedge. */
function snowDeck(g: Ctx, l: Layout, i: number, j: number, k: Ink) {
  const [x, y] = [i * TILE, j * TILE];
  const open = (a: number, b: number) => {
    const t = a < 0 || b < 0 || a >= l.w || b >= l.h ? WALL : l.tiles[b * l.w + a];
    return t === DECK || t === PATH || t === GRASS || t === DOOR;
  };
  for (let s = 0; s < TILE; s += 2) {
    const d = 2 + Math.floor(hash01(i * 8 + s, j, 44) * 3);
    if (!open(i, j - 1)) rect(g, x + s, y, 2, d, k.snow);
    if (!open(i, j + 1)) rect(g, x + s, y + TILE - d, 2, d, k.snow);
    if (!open(i - 1, j)) rect(g, x, y + s, d, 2, k.snow);
    if (!open(i + 1, j)) rect(g, x + TILE - d, y + s, d, 2, k.snow);
  }
}

/** A petal: a 2 × 1 or 1 × 2 fleck in the theme's blossom. */
function petal(g: Ctx, x: number, y: number, h: number, k: Ink) {
  const col = h < 0.5 ? k.blossom : k.blossomHi;
  if (h < 0.25 || (h >= 0.5 && h < 0.75)) rect(g, x, y, 2, 1, col);
  else rect(g, x, y, 1, 2, col);
}

/** A fallen leaf: 2 × 1 with a darker tip, in the autumn colours. */
function leaf(g: Ctx, x: number, y: number, h: number, k: Ink) {
  const col = k.litter[Math.floor(h * k.litter.length) % k.litter.length];
  rect(g, x, y, 2, 1, col);
  rect(g, x + (h < 0.5 ? 2 : -1), y + (h < 0.3 ? 1 : 0), 1, 1, shade(col, -0.2));
}

/** Scatters `n` (at most) things over a tile, `chance` each, via `draw`, inside a margin. */
function scatter(i: number, j: number, n: number, chance: number, salt: number, draw: (x: number, y: number, h: number) => void, inset = 2) {
  for (let s = 0; s < n; s++) {
    if (hash01(i, j, salt + s * 3) >= chance) continue;
    const x = i * TILE + inset + Math.floor(hash01(i, j, salt + s * 3 + 1) * (TILE - 2 * inset - 2));
    const y = j * TILE + inset + Math.floor(hash01(i, j, salt + s * 3 + 2) * (TILE - 2 * inset - 2));
    draw(x, y, hash01(j, i, salt + s));
  }
}

/** Does a path tile sit beside the lawn (its edges are where petals and leaves gather)? */
const pathEdge = (l: Layout, i: number, j: number) => {
  for (const [a, b] of [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]] as const) if (a >= 0 && b >= 0 && a < l.w && b < l.h && l.tiles[b * l.w + a] === GRASS) return true;
  return false;
};

/** A bloom: a plus of petals round a pale centre. */
function bloom(g: Ctx, x: number, y: number, col: string) {
  rect(g, x, y + 1, 3, 1, col);
  rect(g, x + 1, y, 1, 3, col);
  rect(g, x + 1, y + 1, 1, 1, WARM);
}

/** A little bow, 5 × 3, in the accent. */
function bow(g: Ctx, x: number, y: number, k: Ink) {
  mask(g, ["##.##", "#####", "##.##"], x, y, k.bow);
  rect(g, x + 2, y + 1, 1, 1, k.bowLo);
  rect(g, x + 1, y + 3, 1, 1, k.bowLo);
  rect(g, x + 3, y + 3, 1, 1, k.bowLo);
}

/** The flower beds on the terrace and the wildflower patches on the lawn, dressed for the season. */
function beds(g: Ctx, l: Layout, scene: Scene, k: Ink) {
  for (const p of l.props) {
    if (p.kind !== "flower-bed" && p.kind !== "flower-patch") continue;
    const [x, y, w, h] = [(p.x - l.ox) * TILE, p.y * TILE, p.w * TILE, p.h * TILE];
    const bed = p.kind === "flower-bed";
    // The soil inside a bed's timber edge, or the patch's own ground.
    const [sx, sy, sw, sh] = bed ? [x + 3, y + 4, w - 6, h - 8] : [x + 1, y + 3, w - 2, h - 5];
    if (scene.season === "winter") {
      // Snow mounds, with a few sprigs of evergreen poking through.
      rect(g, sx, sy, sw, sh, k.snow);
      rect(g, sx, sy + sh - 1, sw, 1, k.snowShadow);
      for (let c = 0; c < sw; c += 4) rect(g, sx + c, sy, 2, 1, k.snowLo);
      const r = rng(w * 31 + h * 7 + x + 5);
      for (let s = 0; s < (sw * sh) / 40; s++) {
        const fx = sx + 1 + Math.floor(r() * (sw - 4));
        const fy = sy + 1 + Math.floor(r() * (sh - 4));
        rect(g, fx, fy + 1, 3, 1, k.ever);
        rect(g, fx + 1, fy, 1, 3, k.ever);
        rect(g, fx + 1, fy, 1, 1, k.everHi);
        if (s % 3 === 0) rect(g, fx + 2, fy + 2, 1, 1, k.bow);
      }
    } else if (scene.season === "autumn" && bed) {
      // The same blooms as the plain bed (same seed), turned to warm tones.
      rect(g, sx, sy, sw, sh, k.soil);
      const r = rng(w * 31 + h * 7 + x);
      for (let s = 0; s < (w * h) / 22; s++) {
        const fx = x + 4 + Math.floor(r() * (w - 9));
        const fy = y + 5 + Math.floor(r() * (h - 11));
        rect(g, fx, fy + 1, 3, 2, k.autumn[s % 2]);
        rect(g, fx, fy - 1, 2, 2, k.litter[s % 3]);
      }
    } else if (scene.season === "spring") {
      // Fuller: as many blooms again, in the theme's blossom.
      const r = rng(w * 17 + h * 3 + x + 11);
      for (let s = 0; s < (sw * sh) / (bed ? 26 : 34); s++) {
        const fx = sx + Math.floor(r() * (sw - 3));
        const fy = sy + Math.floor(r() * (sh - 3));
        bloom(g, fx, fy, k.blooms[s % k.blooms.length]);
      }
    }
    // The Awards: a bow on each corner of the bed.
    if (scene.event === "year-end-awards" && bed) for (const [bx, by] of [[x + 1, y + 1], [x + w - 6, y + 1], [x + 1, y + h - 5], [x + w - 6, y + h - 5]] as const) bow(g, bx, by, k);
  }
}

/** Where the lobby's front door is, and the path tiles in front of it: the Awards carpet's run. */
export function lobbyApproach(l: Layout): { x: number; y0: number; y1: number } | null {
  if (!l.campus || !l.zones) return null;
  for (let j = 1; j < l.h; j++)
    for (let i = 0; i + 1 < l.w; i++) {
      const at = j * l.w + i;
      if (l.tiles[at] !== DOOR || l.tiles[at + 1] !== DOOR || l.zones[at] !== ZONE_LOBBY) continue;
      if (l.tiles[at - l.w] !== PATH || l.tiles[at + 1 - l.w] !== PATH) continue;
      let y0 = j;
      while (y0 > 0 && l.tiles[(y0 - 1) * l.w + i] === PATH && l.tiles[(y0 - 1) * l.w + i + 1] === PATH) y0--;
      return { x: i, y0, y1: j };
    }
  return null;
}

/** The Awards carpet: two tiles wide, from the top of the main path to the lobby's front door, in
 * the theme's accent deepened, edged with gold rope on gold posts. A decal: walking is unchanged. */
function carpet(g: Ctx, l: Layout, k: Ink) {
  const run = lobbyApproach(l);
  if (!run) return;
  const x = (run.x - l.ox) * TILE + 2;
  const w = 2 * TILE - 4;
  const top = run.y0 * TILE + 2;
  const bottom = (run.y1 + 1) * TILE;
  const h = bottom - top;
  rect(g, x, top, w, h, k.carpet);
  rect(g, x, top, w, 1, k.carpetHi);
  rect(g, x + 2, top + 1, 1, h - 1, k.carpetLo);
  rect(g, x + w - 3, top + 1, 1, h - 1, k.carpetLo);
  // A woven pattern: little diamonds down the middle.
  for (let y = top + 6; y + 3 < bottom; y += 10) {
    const cx = x + (w >> 1) - 1;
    rect(g, cx, y, 2, 1, k.carpetHi);
    rect(g, cx - 1, y + 1, 4, 1, k.carpetHi);
    rect(g, cx, y + 2, 2, 1, k.carpetHi);
  }
  // The rope, either side, on posts every tile; it stops at the door frame.
  const ropeEnd = run.y1 * TILE;
  for (const rx of [x - 1, x + w]) {
    rect(g, rx, top, 1, ropeEnd - top, GOLD);
    for (let y = top; y <= ropeEnd - 3; y += TILE) {
      rect(g, rx - 1, y, 3, 3, GOLD_LO);
      rect(g, rx, y, 1, 1, GOLD_HI);
    }
    rect(g, rx - 1, ropeEnd - 3, 3, 3, GOLD_LO);
    rect(g, rx, ropeEnd - 3, 1, 1, GOLD_HI);
  }
}

/** Fairy lights along the hedge: a wire with a bulb every 6 px, in the lights' colours. */
function hedgeLights(g: Ctx, l: Layout, i: number, j: number, k: Ink) {
  const [x, y] = [i * TILE, j * TILE];
  if (hedgeAcross(l, i, j)) {
    rect(g, x, y + 2, TILE, 1, k.wire);
    for (let c = 0; c < TILE; c++) if ((x + c) % 6 === 0) rect(g, x + c, y + 3, 1, 2, k.lights[((x + c) / 6) % k.lights.length]);
    return;
  }
  rect(g, x + 8, y, 1, TILE, k.wire);
  for (let r = 0; r < TILE; r++) if ((y + r) % 6 === 0) rect(g, x + 9, y + r, 2, 1, k.lights[((y + r) / 6) % k.lights.length]);
}

/**
 * Dresses the already-drawn floor layer for a scene, in art pixels at scale 1, in the same
 * coordinates as `floorLayer` (tile i, j at i × 16, j × 16). The campus only; the dream house and the
 * office are left as they are. Spring: petals on the lawn and path edges, fuller flower beds, blooms
 * on the hedge. Autumn: a light warm cast over the lawn and leaf litter. Winter: drifts over about half the
 * lawn, a ridge along the paths (swept clear), snow on the hedge and the deck's edges, beds under
 * snow. The Year-End Awards add the carpet to the lobby, fairy lights on the hedge and bows on the
 * beds. Walkability never changes: it's all paint.
 */
export function seasonFloor(g: Ctx, l: Layout, scene: Scene): void {
  if (!l.campus || currentTheme() === "summer") return;
  const k = seasonInk();
  const season = scene.season;
  if (season === "winter") snowLawn(g, l, k);
  for (let j = 0; j < l.h; j++)
    for (let i = 0; i < l.w; i++) {
      const t = l.tiles[j * l.w + i];
      const hedge = isHedge(l, i, j);
      if (season === "spring") {
        if (t === GRASS) {
          scatter(i, j, 3, 0.4, 100, (x, y, h) => petal(g, x, y, h, k));
          scatter(i, j, 1, 0.22, 110, (x, y, h) => bloom(g, x, y, k.blooms[Math.floor(h * k.blooms.length)]), 3);
        } else if (t === PATH && pathEdge(l, i, j)) scatter(i, j, 2, 0.45, 120, (x, y, h) => petal(g, x, y, h, k), 1);
        else if (t === DECK) scatter(i, j, 1, 0.15, 130, (x, y, h) => petal(g, x, y, h, k));
        else if (hedge) scatter(i, j, 2, 0.4, 140, (x, y, h) => bloom(g, x, y, k.blooms[Math.floor(h * 3)]), 3);
      } else if (season === "autumn") {
        if (t === GRASS) {
          rect(g, i * TILE, j * TILE, TILE, TILE, k.autumnTint);
          scatter(i, j, 3, 0.5, 200, (x, y, h) => leaf(g, x, y, h, k));
        } else if (t === PATH && pathEdge(l, i, j)) scatter(i, j, 2, 0.4, 210, (x, y, h) => leaf(g, x, y, h, k), 1);
        else if (t === DECK) scatter(i, j, 1, 0.2, 220, (x, y, h) => leaf(g, x, y, h, k));
        else if (hedge) scatter(i, j, 2, 0.45, 230, (x, y, h) => leaf(g, x, y, h, k), 3);
      } else if (season === "winter") {
        if (hedge) snowHedge(g, l, i, j, k);
        else if (t === DECK) snowDeck(g, l, i, j, k);
      }
    }
  beds(g, l, scene, k);
  if (scene.event === "year-end-awards") {
    carpet(g, l, k);
    // The banner, hung along the back of the stage: in the floor, so performers stand in front of it.
    const stage = l.props.find((p) => p.kind === "stage");
    const banner = stageBanner(scene);
    if (stage && banner) g.drawImage(banner.img, Math.round((stage.x - l.ox + stage.w / 2) * TILE - banner.img.width / 2), stage.y * TILE - banner.img.height + 6);
    for (let j = 0; j < l.h; j++) for (let i = 0; i < l.w; i++) if (isHedge(l, i, j)) hedgeLights(g, l, i, j, k);
  }
}

// ---- the props ------------------------------------------------------------------------------------

/** A copy of a sprite to dress, with its pixels to read: the plain one is never touched. */
function copyOf(s: Sprite): { c: HTMLCanvasElement; g: Ctx; d: Uint8ClampedArray; w: number; h: number } {
  const [c, g] = canvas(s.img.width, s.img.height);
  g.drawImage(s.img, 0, 0);
  return { c, g, d: g.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height };
}

/** Pixel helpers over a sprite's pixels. */
function reader(d: Uint8ClampedArray, w: number, h: number) {
  const [or, og, ob] = rgbOf(P.outline);
  const idx = (x: number, y: number) => (y * w + x) * 4;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h;
  /** Part of the object: fully opaque, not its outline. */
  const body = (x: number, y: number) => {
    if (!inside(x, y)) return false;
    const p = idx(x, y);
    return d[p + 3] === 255 && !(d[p] === or && d[p + 1] === og && d[p + 2] === ob);
  };
  const empty = (x: number, y: number) => !inside(x, y) || d[idx(x, y) + 3] === 0;
  const rgb = (x: number, y: number) => {
    const p = idx(x, y);
    return (d[p] << 16) | (d[p + 1] << 8) | d[p + 2];
  };
  return { body, empty, rgb };
}

const hex = (col: string) => {
  const [r, g, b] = rgbOf(col);
  return (r << 16) | (g << 8) | b;
};

/**
 * Snow on everything that faces up: the top pixel of each column of the object (and of each ledge),
 * two deep, with a shadow pixel under; only above `maxY`. Painted inside the silhouette, so the
 * outline stays as it was.
 */
function snowCap(s: ReturnType<typeof copyOf>, k: Ink, maxY = Infinity, salt = 0) {
  const { body } = reader(s.d, s.w, s.h);
  for (let x = 0; x < s.w; x++)
    for (let y = 1; y < Math.min(s.h, maxY); y++) {
      if (!body(x, y) || body(x, y - 1)) continue;
      const deep = hash01(x, y, 50 + salt) < 0.55 ? 2 : 1;
      let n = 0;
      while (n < deep && body(x, y + n)) rect(s.g, x, y + n++, 1, 1, n === 1 ? k.snow : k.snowLo);
      if (body(x, y + n)) rect(s.g, x, y + n, 1, 1, k.snowShadow);
    }
}

/** Repaints foliage: each of the theme's first three leaf greens becomes the matching autumn colour. */
function recolour(s: ReturnType<typeof copyOf>, k: Ink, maxY = Infinity) {
  const { body, rgb } = reader(s.d, s.w, s.h);
  const map = new Map([0, 1, 2].map((n) => [hex(P.leaves[n]), k.autumn[n === 1 ? 2 : n === 2 ? 1 : 0]]));
  for (let y = 0; y < Math.min(s.h, maxY); y++)
    for (let x = 0; x < s.w; x++) {
      if (!body(x, y)) continue;
      const to = map.get(rgb(x, y));
      if (to) rect(s.g, x, y, 1, 1, to);
    }
}

/** Dots blossom over foliage, about a fifth of it: small crosses in the theme's bloom colour, only
 * where every pixel is foliage, so nothing spills past the outline. */
function blossom(s: ReturnType<typeof copyOf>, k: Ink, maxY = Infinity, salt = 0) {
  const { body, rgb } = reader(s.d, s.w, s.h);
  const greens = new Set([0, 1, 2, 3].map((n) => hex(P.leaves[n])));
  const leafy = (x: number, y: number) => body(x, y) && greens.has(rgb(x, y));
  for (let y = 1; y + 1 < Math.min(s.h, maxY); y += 3)
    for (let x = 1 + (y % 2); x + 1 < s.w; x += 3) {
      if (hash01(x, y, 60 + salt) > 0.42) continue;
      if (!leafy(x, y) || !leafy(x - 1, y) || !leafy(x + 1, y) || !leafy(x, y - 1) || !leafy(x, y + 1)) continue;
      const col = hash01(x, y, 61 + salt) < 0.6 ? k.blossom : k.blossomHi;
      rect(s.g, x - 1, y, 3, 1, col);
      rect(s.g, x, y - 1, 1, 3, col);
      rect(s.g, x, y, 1, 1, hash01(x, y, 62) < 0.5 ? WARM : k.blossomHi);
    }
}

/**
 * Additions that stick out past a sprite's silhouette: drawn on their own layer by `draw`, then given
 * the same one-pixel outline as everything else (only where the sprite is empty), then laid over the
 * sprite. They must keep a pixel clear of the canvas edge, so the outline fits.
 */
function addOutlined(s: ReturnType<typeof copyOf>, draw: (g: Ctx) => void) {
  const [c, g] = canvas(s.w, s.h);
  draw(g);
  const a = g.getImageData(0, 0, s.w, s.h).data;
  const { empty } = reader(s.d, s.w, s.h);
  const added = (x: number, y: number) => x >= 0 && y >= 0 && x < s.w && y < s.h && a[(y * s.w + x) * 4 + 3] > 0;
  for (let y = 0; y < s.h; y++)
    for (let x = 0; x < s.w; x++)
      if (!added(x, y) && empty(x, y) && (added(x - 1, y) || added(x + 1, y) || added(x, y - 1) || added(x, y + 1))) rect(s.g, x, y, 1, 1, P.outline);
  s.g.drawImage(c, 0, 0);
}

/** Where the lamp post's head starts, in the outlined sprite (the campus themes put a finial on it). */
const lampTop = (theme: string | null) => (theme === "dream" || theme === "midnight" || theme === "pink-venom" || theme === "euphoria" ? 6 : 0) + 1;

/** The lamp post for the scene: a ribbon bow in spring, a snow-capped finial and head in winter, and
 * for the Awards fairy lights spiralling the post and a wreath under the head. */
function lampPost(plain: Sprite, scene: Scene, k: Ink): Sprite | null {
  const awards = scene.event === "year-end-awards";
  const spring = scene.season === "spring" && !awards;
  const winter = scene.season === "winter";
  if (!awards && !spring && !winter) return null;
  const s = copyOf(plain);
  const top = lampTop(currentTheme());
  // In the outlined sprite: the post is columns 8–9, its outline 7 and 10; the head is rows top to
  // top + 6; the foot two rows at the bottom.
  if (winter) snowCap(s, k, top + 7, 1);
  if (spring)
    addOutlined(s, (g) => {
      mask(g, ["##..##", "######", "##..##"], 6, top + 8, k.ribbon);
      rect(g, 8, top + 9, 2, 1, shade(k.ribbon, -0.2));
      rect(g, 7, top + 11, 1, 2, k.ribbon);
      rect(g, 10, top + 11, 1, 2, k.ribbon);
    });
  if (awards) {
    addOutlined(s, (g) => {
      // The wreath: a ring of evergreen with the post through it, berries, and a bow underneath.
      const ring = ["..####..", ".######.", "###..###", "##....##", "##....##", "###..###", ".######.", "..####.."];
      mask(g, ring, 5, top + 8, k.ever);
      for (const [x, y] of [[7, 0], [5, 2], [11, 2], [6, 6], [10, 6], [5, 4]] as const) rect(g, x, top + 8 + y, 1, 1, k.everHi);
      [[6, 1], [11, 4], [5, 5], [9, 7]].forEach(([x, y], n) => rect(g, x, top + 8 + y, 1, 1, n % 2 ? GOLD : k.bow));
      mask(g, ["##.##", "#####"], 6, top + 15, k.bow);
      rect(g, 8, top + 15, 1, 2, k.bowLo);
    });
    // Fairy lights wound down the post, below the wreath, bulbs on the outline either side.
    const foot = s.h - 4;
    let n = 0;
    for (let y = top + 19; y < foot; y += 4, n++) {
      const left = n % 2 === 0;
      rect(s.g, left ? 7 : 10, y, 1, 1, k.lights[n % k.lights.length]);
      rect(s.g, left ? 8 : 9, y + 1, 1, 1, k.wire);
      rect(s.g, left ? 9 : 8, y + 2, 1, 1, k.wire);
    }
  }
  return { img: s.c, up: plain.up };
}

/** Foliage for the scene: blossom in spring, autumn colours, snow caps in winter. `crown` limits it
 * to the rows above a trunk. */
function foliage(plain: Sprite, scene: Scene, k: Ink, crown = Infinity, salt = 0): Sprite | null {
  if (scene.season !== "spring" && scene.season !== "autumn" && scene.season !== "winter") return null;
  const s = copyOf(plain);
  if (scene.season === "spring") blossom(s, k, crown, salt);
  else if (scene.season === "autumn") recolour(s, k, crown);
  else snowCap(s, k, crown, salt);
  return { img: s.c, up: plain.up };
}

/** Only snow, on whatever faces up (parasols, the photo arch, flower boxes). */
function snowOnly(plain: Sprite, scene: Scene, k: Ink, salt: number): Sprite | null {
  if (scene.season !== "winter") return null;
  const s = copyOf(plain);
  snowCap(s, k, Infinity, salt);
  return { img: s.c, up: plain.up };
}

const DRESS: Record<string, (plain: Sprite, scene: Scene, k: Ink) => Sprite | null> = {
  "lamp-post": lampPost,
  // The garden tree's crown is above row 27 of the outlined sprite (its trunk starts there).
  "garden-tree": (p, s, k) => foliage(p, s, k, 27, 2),
  bush: (p, s, k) => foliage(p, s, k, Infinity, 3),
  "flower-box": (p, s, k) => snowOnly(p, s, k, 4),
  "parasol-table": (p, s, k) => snowOnly(p, s, k, 5),
  "photo-arch": (p, s, k) => snowOnly(p, s, k, 6),
};

const propCache = new Map<string, Sprite | null>();
let propTheme: string | null | undefined;

/**
 * The scene's variant of a campus prop, or null to keep the plain one. The same size and anchor as
 * the plain sprite (its `up` too), built from it, and cached per theme and scene. Covers lamp posts,
 * garden trees, bushes, flower boxes, parasol tables and the photo arch; null for anything else, for
 * a plain scene, and always in Summer's dream house. Flower beds and the hedge are floor art: see
 * `seasonFloor`.
 *
 * (It builds the plain sprite itself from the campus art, not through `propSprite`, which calls this.)
 */
export function seasonProp(kind: string, scene: Scene): Sprite | null {
  const theme = currentTheme();
  if (theme === "summer" || !scene || !Object.prototype.hasOwnProperty.call(DRESS, kind) || !CAMPUS_ART[kind]) return null;
  if (propTheme !== theme) {
    propCache.clear();
    propTheme = theme;
  }
  const key = `${kind}|${scene.season ?? ""}|${scene.event ?? ""}`;
  if (!propCache.has(key)) propCache.set(key, DRESS[kind](outlined(CAMPUS_ART[kind]()), scene, seasonInk()));
  return propCache.get(key)!;
}

// ---- the Awards banner -----------------------------------------------------------------------------

let bannerCache: { theme: string | null; img: Sprite } | null = null;

/**
 * The Year-End Awards banner, "AWARDS" in the pixel font on a swallow-tailed cloth in the accent,
 * hemmed in gold, with a star either side and two cords to hang it by. 48 × 17 with its outline.
 * `seasonFloor` already bakes it along the back of the stage; exported for the gallery and tests.
 * null outside the Awards.
 */
export function stageBanner(scene: Scene): Sprite | null {
  if (!scene || scene.event !== "year-end-awards" || currentTheme() === "summer") return null;
  const theme = currentTheme();
  if (bannerCache?.theme === theme) return bannerCache.img;
  const k = seasonInk();
  const W = 46;
  const [c, g] = canvas(W, 15);
  const cloth = k.carpet;
  // The cords, then the cloth with its gold hems.
  rect(g, 4, 0, 1, 3, GOLD_LO);
  rect(g, W - 5, 0, 1, 3, GOLD_LO);
  rect(g, 0, 3, W, 9, cloth);
  rect(g, 0, 3, W, 1, GOLD);
  rect(g, 0, 11, W, 1, GOLD);
  rect(g, 0, 4, 1, 7, shade(cloth, 0.15));
  // The swallow tails.
  for (const x of [0, W - 6]) {
    rect(g, x, 12, 6, 1, cloth);
    rect(g, x, 13, 2, 1, cloth);
    rect(g, x + 4, 13, 2, 1, cloth);
    rect(g, x, 14, 1, 1, cloth);
    rect(g, x + 5, 14, 1, 1, cloth);
  }
  const text = "AWARDS";
  const tx = Math.floor((W - textWidth(text)) / 2);
  // The campus font has no W, so it's drawn here on the same 3 × 5 grid.
  const ink = safe(GOLD_HI, WHITE);
  pixelText(g, "A", tx, 5, ink);
  mask(g, ["#.#", "#.#", "###", "###", "#.#"], tx + 4, 5, ink);
  pixelText(g, "ARDS", tx + 8, 5, ink);
  for (const sx of [tx - 7, tx + textWidth(text) + 3]) mask(g, [".#.", "###", ".#."], sx, 5, GOLD);
  const img = outlined({ img: c, up: 0 });
  bannerCache = { theme, img };
  return img;
}

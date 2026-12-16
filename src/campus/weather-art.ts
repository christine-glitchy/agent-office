// The campus's weather (Phase 3 batch 3B, D42): snow, soft rain, falling petals and leaves, a cloudy
// shade, still sun shafts (fireflies in MIDNIGHT), and on clear nights a rare shooting star. Outdoors
// only (the caller passes the visible outdoor regions), drawn under every tag, badge and emote. No
// storms, no lightning, no mist, and nothing near a status colour.
//
// Built for the world's quiet 4 redraws a second: `step` advances 4 times a second and every
// particle's place is a pure function of (particle, step), so a redraw at any rate shows the same
// frame for the same step, and Reduce Motion (`calm`) is one still frame at half density. Nothing is
// allocated per frame: the colours are worked out once per theme, the loops use plain numbers.
//
// Particles live in a repeating pattern tile, T × T art pixels, laid across the screen from its top
// left corner, so they fall continuously across tiles and across the outdoor regions. Density is per
// art pixel of outdoors, so a smaller outdoor view gets fewer; the caps hold whatever the view.

import { P, currentTheme } from "../office/art";
import { GOLD_HI, WARM, WHITE, mix, safe, sky } from "./decor-art";
import { type Weather, hash01, rgba, seasonInk } from "./season-art";

type Ctx = CanvasRenderingContext2D;
type Rect = { x: number; y: number; w: number; h: number };

/** The pattern tile, in art px. Every speed and sway period divides it, so the fall loops seamlessly. */
const T = 96;
/** Steps before the pattern repeats exactly (T, doubled for the half-speed drifts). */
const LOOP = 2 * T;
/** Shooting stars: one every 90 s or so (4 steps a second), each crossing in 4 steps. */
const STAR_EVERY = 360;
const STAR_STEPS = 4;

/** Particles on screen at most, by setting. */
export const CAPS = { gentle: 60, full: 150 } as const;

/** One layer of falling things: `n` per pattern tile (Full), `speed` art px down a step (+1 for every
 * other particle when `vary`), `drift` art px sideways every two steps, `sway` px of side-to-side. */
interface Layer {
  n: number;
  speed: number;
  vary: boolean;
  drift: number;
  sway: number;
}

const SNOW_FAR: Layer = { n: 10, speed: 2, vary: false, drift: 0, sway: 0 };
const SNOW_NEAR: Layer = { n: 6, speed: 4, vary: false, drift: 0, sway: 1 };
const RAIN: Layer = { n: 12, speed: 6, vary: false, drift: -2, sway: 0 };
const PETALS: Layer = { n: 7, speed: 2, vary: false, drift: 1, sway: 1 };
const LEAVES: Layer = { n: 7, speed: 1, vary: true, drift: 1, sway: 2 };
const FIREFLIES: Layer = { n: 1, speed: 0, vary: false, drift: 0, sway: 0 };

// ---- colours, once per theme --------------------------------------------------------------------------

interface Ink {
  snowFar: string;
  snowNear: string;
  snowShade: string | null;
  rain: string;
  petals: string[];
  leaves: string[];
  cloud: string;
  shaftWide: string;
  shaftCore: string;
  fly: string;
  flyDim: string;
  flyGlow: string;
  star: string;
  tail: string[];
}

let ink: Ink | null = null;
let inkTheme: string | null | undefined;

function inkNow(): Ink {
  const theme = currentTheme();
  if (ink && inkTheme === theme) return ink;
  const k = seasonInk();
  const s = sky();
  const pale = theme === "dream" || theme === "euphoria";
  // The lamps' warm light (as `lampGlow`), lifted toward white for sun shafts.
  const sun = safe(mix(mix("#ffc96a", P.lampShade[0], 0.12), WHITE, 0.4), WARM);
  const fly = safe("#f6f2b0", GOLD_HI, WARM);
  const star = safe(s.star, WHITE);
  // A shade under each near flake, so snow shows on pale paths and drifts (D45).
  const shade = theme === "dream" ? "#b9a9d6" : theme === "euphoria" ? "#d9b8a8" : theme === "pink-venom" ? "#c9c5cf" : null;
  ink = {
    snowFar: rgba(k.snow, 0.7),
    snowNear: rgba(k.snow, 0.9),
    snowShade: shade ? rgba(safe(shade, k.snowShadow), 0.5) : null,
    // Rain: on the pale themes the sky's own colour, stronger, so it shows on white; elsewhere lifted.
    rain: pale
      ? rgba(safe(s.sky, mix(s.sky, P.outline, 0.2), "#97a0ba"), 0.38)
      : rgba(safe(mix(s.sky, WHITE, 0.5), mix(s.skyHi, WHITE, 0.5), "#c8c8d4"), 0.3),
    petals: [k.blossom, k.blossomHi],
    leaves: k.litter,
    cloud: rgba(safe(mix(P.outline, s.sky, 0.5), P.outline), 0.08),
    shaftWide: rgba(sun, pale ? 0.09 : 0.07),
    shaftCore: rgba(sun, pale ? 0.12 : 0.09),
    fly,
    flyDim: rgba(fly, 0.55),
    flyGlow: rgba(fly, 0.22),
    star,
    tail: [rgba(star, 0.6), rgba(star, 0.35), rgba(star, 0.15)],
  };
  inkTheme = theme;
  return ink;
}

// ---- drawing, clipped to the outdoor region in hand ---------------------------------------------------

// The context, scale and region being drawn: module state, so the hot loops allocate nothing.
let G: Ctx;
let PX = 1;
let RX = 0;
let RY = 0;
let RR = 0;
let RB = 0;
let CALM = false;

/** A rectangle in device px, cut to the current region; nothing outside it is ever touched. */
function fill(x: number, y: number, w: number, h: number) {
  const x0 = x > RX ? x : RX;
  const y0 = y > RY ? y : RY;
  const x1 = x + w < RR ? x + w : RR;
  const y1 = y + h < RB ? y + h : RB;
  if (x1 > x0 && y1 > y0) G.fillRect(x0, y0, x1 - x0, y1 - y0);
}

/** `a` art px as whole device px, at least one. */
const dev = (a: number) => {
  const d = Math.round(a * PX);
  return d < 1 ? 1 : d;
};

/** A near particle's size: `a` art px, but at least 2 device px at the whole-campus zoom (an art
 * pixel under 1.5 device px), so flakes, petals and leaves still read as shapes (D45). */
const near = (a: number) => {
  const d = dev(a);
  return PX < 1.5 && d < 2 ? 2 : d;
};

const mod = (a: number, m: number) => ((a % m) + m) % m;

/** How many of a layer's particles a tile holds at this setting. */
const perTile = (L: Layer, full: boolean, calm: boolean) => {
  const n = Math.round(L.n * (full ? 1 : 0.45) * (calm ? 0.5 : 1));
  return n < 1 ? 1 : n;
};

/** Makes region `r` the one being drawn; says whether it has any area. */
function region(rects: Rect[], r: number): boolean {
  const q = rects[r];
  if (!(q.w > 0 && q.h > 0)) return false;
  RX = q.x;
  RY = q.y;
  RR = q.x + q.w;
  RB = q.y + q.h;
  return true;
}

/**
 * Draws one layer's particles over the current region, `which` saying how each looks. Copies of the
 * pattern tile are laid from the screen's top left; a copy keeps each particle only `keep` of the
 * time (so the caps hold over a big view), and drawing stops at the region's `budget`. Returns how
 * many it drew.
 */
function layer(which: 0 | 1 | 2 | 3 | 4, L: Layer, li: number, tile: number, n: number, s: number, keep: number, budget: number, k: Ink): number {
  if (budget <= 0) return 0;
  let count = 0;
  const td = tile * PX;
  const reach = 8 * PX;
  const tx0 = Math.floor((RX - reach) / td);
  const ty0 = Math.floor((RY - reach) / td);
  const tx1 = Math.floor(RR / td);
  const ty1 = Math.floor(RB / td);
  for (let ty = ty0; ty <= ty1; ty++)
    for (let tx = tx0; tx <= tx1; tx++)
      for (let i = 0; i < n; i++) {
        if (hash01(tx, ty, i * 8 + li) >= keep) continue;
        const sp = L.speed + (L.vary && i % 2 === 1 ? 1 : 0);
        const swing = L.sway === 0 ? 0 : (s + i) % 4 < 2 ? 0 : L.sway;
        const u = mod(Math.floor(hash01(i, li, 1) * tile) + L.drift * (s >> 1) + swing, tile);
        const v = mod(Math.floor(hash01(i, li, 2) * tile) + sp * s, tile);
        const X = Math.round((tx * tile + u) * PX);
        const Y = Math.round((ty * tile + v) * PX);
        if (X >= RR || Y >= RB || X + reach < RX || Y + reach < RY) continue;
        if (which === 0) {
          // Snow, far (1 px) or near (2 px, with a shade under it on the pale ground).
          const d = li === 0 ? dev(1) : near(2);
          G.fillStyle = li === 0 ? k.snowFar : k.snowNear;
          fill(X, Y, d, d);
          if (li === 1 && k.snowShade) {
            G.fillStyle = k.snowShade;
            fill(X, Y + d, d, dev(1));
          }
        } else if (which === 1) {
          // Rain: a soft streak five art px long, leaning with the wind, never a dot.
          const w = dev(1);
          const h = Math.max(3, Math.round(3 * PX));
          G.fillStyle = k.rain;
          fill(X, Y, w, h);
          fill(X - w, Y + h, w, Math.max(2, Math.round(2 * PX)));
        } else if (which === 2) {
          // Petals: 2 × 2 or 3 × 2, in the theme's blossom.
          G.fillStyle = k.petals[i % 2];
          fill(X, Y, near(i % 3 === 0 ? 3 : 2), near(2));
        } else if (which === 3) {
          // Leaves: 2 × 1 or 2 × 2, in the autumn colours.
          G.fillStyle = k.leaves[i % k.leaves.length];
          fill(X, Y, near(2), near(i % 2 === 0 ? 1 : 2));
        } else if (which === 4) {
          // Fireflies: a four-step twinkle (bright, dim, out, dim) and a one-pixel bob; lit when calm.
          const ph = CALM ? 0 : (s + i * 3 + (tx & 3)) % 4;
          if (ph !== 2) {
            const bob = ph === 1 ? -dev(1) : 0;
            if (ph === 0) {
              G.fillStyle = k.flyGlow;
              fill(X - dev(1), Y - dev(1) + bob, dev(3), dev(3));
            }
            G.fillStyle = ph === 0 ? k.fly : k.flyDim;
            fill(X, Y + bob, dev(1), dev(1));
          }
        }
        count++;
        if (count >= budget) return count;
      }
  return count;
}

/** Steps in a sun shaft (8 art px tall each, 4 px further left each), and the one at its anchor. */
const SHAFT_STEPS = 12;
const SHAFT_MID = 6;

/**
 * Exactly `n` still sun shafts, always (3 Gentle, 6 Full, half when calm), however narrow the outdoor
 * regions. Shaft j is anchored at a point inside a region, picked by area from a stratified spread
 * (j + a fixed hash of j) / n along the regions' total area, so they spread over the view, and its
 * middle step sits on that point: every shaft is seen. It's then drawn through every region it
 * crosses, clipped to each. Deterministic for the same regions and scale; still at every step.
 */
function sunShafts(rects: Rect[], area: number, n: number, k: Ink): number {
  let drawn = 0;
  for (let j = 0; j < n; j++) {
    // The region holding the point (j + h) / n of the way through the total area.
    const target = ((j + hash01(j, 0, 81)) / n) * area;
    let before = 0;
    let at = -1;
    for (let r = 0; r < rects.length; r++) {
      if (!(rects[r].w > 0 && rects[r].h > 0)) continue;
      at = r;
      before += rects[r].w * rects[r].h;
      if (before > target) break;
    }
    if (at < 0) return drawn;
    const q = rects[at];
    // The anchor: a point inside it; the shaft starts SHAFT_MID steps up and to the right of it.
    const ax = q.x + Math.floor(hash01(j, 1, 82) * q.w);
    const ay = q.y + Math.floor(hash01(j, 2, 83) * q.h);
    const X = ax + dev(4 * SHAFT_MID);
    const Y = ay - dev(8 * SHAFT_MID);
    const left = X - dev(4 * SHAFT_STEPS + 5);
    const right = X + dev(13);
    const bottom = Y + dev(8 * SHAFT_STEPS);
    for (let r = 0; r < rects.length; r++) {
      const c = rects[r];
      if (c.x >= right || c.x + c.w <= left || c.y >= bottom || c.y + c.h <= Y || !region(rects, r)) continue;
      for (let st = 0; st < SHAFT_STEPS; st++) {
        const sx = X - dev(4 * st);
        const sy = Y + dev(8 * st);
        G.fillStyle = k.shaftWide;
        fill(sx - dev(5), sy, dev(18), dev(8));
        G.fillStyle = k.shaftCore;
        fill(sx, sy, dev(8), dev(8));
      }
    }
    drawn++;
  }
  return drawn;
}

/** The share of each tile copy's particles to keep, so `cap` holds over this much outdoors. */
function keepFor(perTileTotal: number, tile: number, areaArt: number, cap: number): number {
  const expected = (perTileTotal * areaArt) / (tile * tile);
  return expected <= cap ? 1 : cap / expected;
}

/** A shooting star across the biggest region, every STAR_EVERY steps, for STAR_STEPS steps. */
function shootingStar(rects: Rect[], step: number, k: Ink): number {
  const cycle = Math.floor(step / STAR_EVERY);
  const ph = mod(step, STAR_EVERY);
  if (ph >= STAR_STEPS) return 0;
  let best = -1;
  let area = 0;
  for (let r = 0; r < rects.length; r++) {
    const a = rects[r].w * rects[r].h;
    if (a > area) {
      best = r;
      area = a;
    }
  }
  if (best < 0 || !region(rects, best)) return 0;
  const q = rects[best];
  const wArt = q.w / PX;
  const hArt = q.h / PX;
  if (wArt < 48 || hArt < 24) return 0;
  const u = Math.floor(hash01(cycle, 0, 71) * (wArt - 40)) + 8 * ph;
  const v = Math.floor(hash01(cycle, 1, 72) * (hArt * 0.5)) + 4 * ph;
  const X = Math.round(q.x + u * PX);
  const Y = Math.round(q.y + v * PX);
  for (let t = 3; t >= 1; t--) {
    G.fillStyle = k.tail[t - 1];
    fill(X - dev(2 * t), Y - dev(t), dev(2), dev(1));
  }
  G.fillStyle = k.star;
  fill(X, Y, dev(2), dev(1));
  return 1;
}

/**
 * Draws the weather over the visible outdoor regions `rects` (device px), at `px` device px per art
 * px, for `step` (advancing 4 times a second). Gentle draws at most 60 particles, Full 150, fewer
 * over a smaller outdoor view; `calm` (Reduce Motion) is one still frame at half density. Particles
 * are only ever drawn inside the rects, and the cap is shared out between them by area, so a lower
 * region (the terrace) gets its share as surely as the first. At the whole-campus zoom near
 * particles are at least 2 device px (D45; no extra halving there). Returns how many it drew.
 *
 * - snow: two layers of flakes; rain: soft, short, translucent streaks; petals, leaves: drifting.
 * - cloudy: a very light shade over the rects, nothing else.
 * - sun: still light shafts; in MIDNIGHT, twinkling fireflies instead.
 * - clear: nothing, but for a shooting star about every 90 s in MIDNIGHT and PINK VENOM (none when calm).
 * Summer's dream house has no weather: nothing is drawn there.
 */
export function drawWeather(g: Ctx, kind: Weather, rects: Rect[], px: number, step: number, density: "gentle" | "full", calm: boolean): number {
  const theme = currentTheme();
  if (theme === "summer" || !rects.length || !(px > 0) || !Number.isFinite(step)) return 0;
  const k = inkNow();
  G = g;
  PX = px;
  CALM = calm;
  const full = density === "full";
  const s = calm ? 0 : mod(Math.floor(step), LOOP);
  let area = 0;
  for (let r = 0; r < rects.length; r++) if (rects[r].w > 0 && rects[r].h > 0) area += rects[r].w * rects[r].h;
  const areaArt = area / (px * px);
  if (areaArt <= 0) return 0;
  if (kind === "cloudy") {
    g.fillStyle = k.cloud;
    for (let r = 0; r < rects.length; r++) if (rects[r].w > 0 && rects[r].h > 0) g.fillRect(rects[r].x, rects[r].y, rects[r].w, rects[r].h);
    return 0;
  }
  if (kind === "clear") return calm || (theme !== "midnight" && theme !== "pink-venom") ? 0 : shootingStar(rects, Math.floor(step), k);
  // What to draw: up to two layers, a tile size, and the cap for the whole view.
  let which: 0 | 1 | 2 | 3 | 4;
  let A: Layer;
  let B: Layer | null = null;
  const tile = T;
  let cap = Math.floor((full ? CAPS.full : CAPS.gentle) * (calm ? 0.5 : 1));
  let na: number;
  let nb = 0;
  if (kind === "snow") {
    which = 0;
    A = SNOW_FAR;
    B = SNOW_NEAR;
    na = perTile(SNOW_FAR, full, calm);
    nb = perTile(SNOW_NEAR, full, calm);
  } else if (kind === "rain" || kind === "petals" || kind === "leaves") {
    which = kind === "rain" ? 1 : kind === "petals" ? 2 : 3;
    A = kind === "rain" ? RAIN : kind === "petals" ? PETALS : LEAVES;
    na = perTile(A, full, calm);
  } else if (kind === "sun" && theme === "midnight") {
    // Eight to twelve fireflies over a full view, fewer when gentle, half when calm.
    which = 4;
    A = FIREFLIES;
    na = 1;
    cap = Math.floor((full ? 12 : 8) * (calm ? 0.5 : 1));
  } else if (kind === "sun") return sunShafts(rects, area, Math.floor((full ? 6 : 3) * (calm ? 0.5 : 1)) || 1, k);
  else return 0;
  const keep = keepFor(na + nb, tile, areaArt, cap);
  // The cap shared out by area: region r gets the whole-number step of cap × (area so far).
  let total = 0;
  let before = 0;
  for (let r = 0; r < rects.length; r++) {
    if (!region(rects, r)) continue;
    const from = Math.floor((cap * before) / area);
    before += rects[r].w * rects[r].h;
    const budget = Math.floor((cap * before) / area) - from;
    // Two layers (snow) share the region's budget by their sizes, the near layer always getting at
    // least one when there are two to give, so its 2 px flakes show at the whole-campus zoom.
    const forA = B ? Math.min(budget - (budget >= 2 ? 1 : 0), Math.round((budget * na) / (na + nb))) : budget;
    let used = layer(which, A, which === 0 ? 0 : which + 1, tile, na, s, keep, forA, k);
    if (B) used += layer(which, B, 1, tile, nb, s, keep, budget - used, k);
    total += used;
  }
  return total;
}

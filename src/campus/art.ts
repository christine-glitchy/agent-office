// The campus's own pixel art: department furniture, the lobby, the café and the garden stage. Drawn
// in code at 16 px per tile like the rest of the office, in the current theme's colours (P), so it
// repaints with the theme. All original designs.

import { type Sprite, P, TILE, canvas, chairSprite, currentTheme, leaves, outlined, rect, rng, rug, shade, tinyHeart } from "../office/art";
import { pixelText, textWidth } from "./font";
import type { SkyColours } from "../themes/palettes";
import type { Layout } from "../office/layout";

type Ctx = CanvasRenderingContext2D;

/** The theme's accent: the chairs' colour, which every palette makes its signature. */
const accent = () => P.chair;
const accentHi = () => P.chairHi;

// ---- department furniture, one tile each --------------------------------------------------------

/** Performance Centre: a tall speaker cabinet. */
function speaker(): Sprite {
  const [c, g] = canvas(16, 30);
  rect(g, 2, 0, 12, 29, "#2a2630");
  rect(g, 2, 0, 12, 1, "#423c4a");
  for (const [cy, r] of [[8, 4], [21, 5]] as const) {
    rect(g, 8 - r, cy - r + 1, r * 2, r * 2 - 2, "#3b3644");
    rect(g, 8 - r + 1, cy - r, r * 2 - 2, r * 2, "#3b3644");
    rect(g, 6, cy - 1, 4, 2, "#55505f");
    rect(g, 7, cy - 2, 2, 4, "#55505f");
  }
  rect(g, 12, 2, 1, 1, accent());
  rect(g, 3, 29, 2, 1, P.leg);
  rect(g, 11, 29, 2, 1, P.leg);
  return { img: c, up: 14 };
}

/** Sound Lab: a rack of outboard gear with lit meters. */
function rack(): Sprite {
  const [c, g] = canvas(16, 32);
  rect(g, 1, 0, 14, 31, P.steel);
  rect(g, 1, 0, 14, 1, shade(P.steel, 0.15));
  const r = rng(7);
  for (let y = 2; y < 28; y += 5) {
    rect(g, 3, y, 10, 4, "#2a2630");
    for (let x = 4; x < 12; x += 2) rect(g, x, y + 1, 1, 1, r() > 0.5 ? "#7cf0a8" : r() > 0.5 ? accentHi() : "#5a5466");
    rect(g, 4, y + 3, 4 + Math.floor(r() * 4), 1, "#8fd6ec");
  }
  rect(g, 1, 31, 14, 1, shade(P.steel, -0.3));
  return { img: c, up: 16 };
}

/** Sound Lab: a vocal mic on a stand, behind a pop filter. */
function mic(): Sprite {
  const [c, g] = canvas(16, 30);
  rect(g, 7, 9, 2, 18, "#3b3644");
  rect(g, 3, 27, 10, 2, "#3b3644");
  rect(g, 6, 2, 4, 7, "#9aa0ab");
  rect(g, 6, 2, 4, 1, "#c7ccd4");
  rect(g, 7, 3, 1, 5, "#c7ccd4");
  // The pop filter: a ring of mesh on an arm.
  rect(g, 11, 2, 4, 6, "rgba(40,36,48,0.35)");
  rect(g, 11, 1, 4, 1, "#3b3644");
  rect(g, 11, 8, 4, 1, "#3b3644");
  rect(g, 10, 4, 1, 1, "#3b3644");
  return { img: c, up: 14 };
}

/** The Styling Room: a dress form in the theme's colour, on a stand. */
function dressForm(): Sprite {
  const [c, g] = canvas(16, 30);
  const f = accent();
  rect(g, 6, 0, 4, 2, P.wallFaceLo);
  rect(g, 4, 2, 8, 6, f);
  rect(g, 5, 8, 6, 4, shade(f, -0.08));
  rect(g, 3, 12, 10, 8, f);
  rect(g, 4, 2, 1, 6, accentHi());
  rect(g, 3, 12, 1, 8, accentHi());
  rect(g, 5, 9, 6, 1, P.keys);
  rect(g, 7, 20, 2, 7, P.leg);
  rect(g, 4, 27, 8, 2, P.leg);
  return { img: c, up: 14 };
}

/** The Styling Room: a standing mirror ringed with bulbs. */
function vanity(): Sprite {
  const [c, g] = canvas(16, 32);
  rect(g, 2, 0, 12, 22, P.deskFront);
  rect(g, 4, 2, 8, 18, "#dff1f8");
  rect(g, 5, 3, 2, 6, "#ffffff");
  for (let y = 1; y < 21; y += 4) {
    rect(g, 2, y, 1, 2, "#fff1b8");
    rect(g, 13, y, 1, 2, "#fff1b8");
  }
  rect(g, 1, 22, 14, 4, P.deskTop);
  rect(g, 1, 22, 14, 1, P.deskHi);
  rect(g, 3, 23, 2, 1, accent());
  rect(g, 9, 23, 3, 1, "#f2c48d");
  rect(g, 2, 26, 2, 5, P.leg);
  rect(g, 12, 26, 2, 5, P.leg);
  return { img: c, up: 16 };
}

/** Artist Lounge: a capsule toy machine full of coloured capsules. */
function gacha(): Sprite {
  const [c, g] = canvas(16, 30);
  rect(g, 2, 1, 12, 12, "#e8f6fb");
  rect(g, 1, 2, 14, 10, "#e8f6fb");
  const r = rng(23);
  for (let k = 0; k < 9; k++) {
    const x = 2 + Math.floor(r() * 10);
    const y = 5 + Math.floor(r() * 6);
    rect(g, x, y, 3, 2, P.rugs[k % P.rugs.length]);
  }
  rect(g, 3, 2, 2, 1, "#ffffff");
  rect(g, 2, 13, 12, 15, accent());
  rect(g, 2, 13, 12, 1, accentHi());
  rect(g, 6, 16, 4, 4, P.keys);
  rect(g, 7, 17, 2, 2, shade(accent(), -0.25));
  rect(g, 5, 23, 6, 3, shade(accent(), -0.3));
  rect(g, 2, 28, 12, 1, shade(accent(), -0.35));
  return { img: c, up: 14 };
}

/** Artist Lounge: a big, soft, five-pointed star plush with a sleepy face. */
function plush(): Sprite {
  const [c, g] = canvas(16, 18);
  const body = P.rugs[3];
  const lo = shade(body, -0.12);
  // A chunky star: a body, with points out to each side and up.
  rect(g, 4, 6, 8, 9, body);
  rect(g, 6, 2, 4, 4, body);
  rect(g, 7, 0, 2, 2, body);
  rect(g, 0, 6, 4, 3, body);
  rect(g, 12, 6, 4, 3, body);
  rect(g, 2, 15, 4, 2, lo);
  rect(g, 10, 15, 4, 2, lo);
  rect(g, 4, 13, 8, 2, lo);
  // Closed eyes, blush and a little smile.
  rect(g, 5, 9, 2, 1, P.outline);
  rect(g, 9, 9, 2, 1, P.outline);
  rect(g, 4, 11, 1, 1, "#f59ab9");
  rect(g, 11, 11, 1, 1, "#f59ab9");
  rect(g, 7, 11, 2, 1, P.outline);
  return { img: c, up: 2 };
}

// ---- the lobby, the café and the garden stage -----------------------------------------------------

/** A tall floor lamp shaped like a concert lightstick: a glowing heart on a slim handle. */
function lightstick(): Sprite {
  const [c, g] = canvas(16, 40);
  const glow = accentHi();
  for (let j = 0; j < 9; j++)
    for (let i = 0; i < 12; i++) {
      const x = ((i + 0.5 - 6) / 6) * 1.15;
      const y = 1.25 - ((j + 0.5) / 9) * 2.3;
      const a = x * x + y * y - 1;
      if (a * a * a - x * x * y * y * y <= 0) rect(g, 2 + i, 2 + j, 1, 1, glow);
    }
  rect(g, 4, 3, 2, 2, "#ffffff");
  rect(g, 6, 11, 4, 2, P.steel);
  rect(g, 7, 13, 2, 22, shade(P.steel, -0.15));
  rect(g, 7, 18, 2, 4, accent());
  rect(g, 4, 35, 8, 3, P.steel);
  return { img: c, up: 24 };
}

/** The café counter: an espresso machine, a pastry case and cups, three tiles long. */
function cafeCounter(): Sprite {
  const [c, g] = canvas(48, 30);
  // The machine and the case stand on the counter.
  rect(g, 4, 0, 12, 10, P.steel);
  rect(g, 4, 0, 12, 1, shade(P.steel, 0.2));
  rect(g, 6, 2, 8, 3, "#2a2630");
  rect(g, 7, 3, 2, 1, "#7cf0a8");
  rect(g, 8, 6, 1, 3, "#2a2630");
  rect(g, 12, 6, 1, 3, "#2a2630");
  rect(g, 22, 3, 18, 7, "#e8f6fb");
  rect(g, 22, 3, 18, 1, "#ffffff");
  for (let i = 0; i < 4; i++) {
    rect(g, 24 + i * 4, 6, 3, 3, ["#f2c48d", "#f59ab9", "#e5b567", "#c9b8ec"][i]);
    rect(g, 24 + i * 4, 6, 3, 1, "#fff6e4");
  }
  rect(g, 42, 6, 3, 4, "#ffffff");
  rect(g, 42, 7, 3, 1, accent());
  rect(g, 0, 10, 48, 4, P.deskTop);
  rect(g, 0, 10, 48, 1, P.deskHi);
  rect(g, 0, 14, 48, 15, accent());
  rect(g, 0, 14, 48, 1, accentHi());
  for (let x = 3; x < 48; x += 5) rect(g, x, 16, 1, 11, shade(accent(), -0.12));
  rect(g, 0, 29, 48, 1, shade(accent(), -0.35));
  return { img: c, up: 14 };
}

/** A round café table with two drinks. */
function cafeTable(): Sprite {
  const [c, g] = canvas(16, 18);
  rect(g, 2, 2, 12, 5, P.deskTop);
  rect(g, 1, 3, 14, 3, P.deskTop);
  rect(g, 2, 2, 12, 1, P.deskHi);
  rect(g, 2, 7, 12, 1, P.deskDark);
  rect(g, 4, 1, 2, 3, "#ffffff");
  rect(g, 4, 2, 2, 1, accent());
  rect(g, 10, 0, 2, 4, "#f2c48d");
  rect(g, 10, 0, 2, 1, "#ffffff");
  rect(g, 7, 8, 2, 7, P.leg);
  rect(g, 4, 15, 8, 2, P.leg);
  return { img: c, up: 2 };
}

/** A planter of flowers, in the theme's rug colours. */
function flowerBox(): Sprite {
  const [c, g] = canvas(16, 20);
  leaves(g, 8, 7, 6, 4, 30, 211);
  const r = rng(5);
  for (let k = 0; k < 7; k++) {
    const x = 2 + Math.floor(r() * 11);
    const y = 3 + Math.floor(r() * 6);
    const col = P.rugs[(k * 3) % P.rugs.length];
    rect(g, x, y, 2, 2, col);
    rect(g, x, y, 1, 1, shade(col, 0.3));
  }
  rect(g, 1, 11, 14, 8, P.pot);
  rect(g, 0, 10, 16, 2, P.potRim);
  rect(g, 12, 12, 2, 7, P.potDark);
  return { img: c, up: 4 };
}

/** A stage light on a stand, aimed at the garden stage. */
function spotlight(): Sprite {
  const [c, g] = canvas(16, 34);
  rect(g, 3, 2, 9, 7, "#2a2630");
  rect(g, 2, 3, 2, 5, "#fff1b8");
  rect(g, 3, 2, 9, 1, "#423c4a");
  rect(g, 7, 9, 2, 20, "#3b3644");
  rect(g, 3, 29, 2, 4, "#3b3644");
  rect(g, 11, 29, 2, 4, "#3b3644");
  rect(g, 5, 28, 6, 1, "#3b3644");
  return { img: c, up: 18 };
}

// ---- the Starship Lobby ------------------------------------------------------------------------

/** Your executive desk: three tiles of pearl lacquer with a laptop, a nameplate and flowers. */
function execDesk(): Sprite {
  const [c, g] = canvas(48, 30);
  const top = P.reception.top;
  // Top, then the front panel with its accent trim, then the plinth.
  rect(g, 0, 10, 48, 7, top);
  rect(g, 0, 10, 48, 1, P.reception.topHi);
  rect(g, 1, 17, 46, 11, P.reception.front);
  rect(g, 1, 17, 46, 1, P.reception.trim);
  for (let x = 6; x < 44; x += 6) rect(g, x, 19, 1, 8, shade(P.reception.front, -0.12));
  rect(g, 2, 28, 44, 2, P.reception.base);
  // The laptop, open, its screen lit.
  rect(g, 18, 2, 13, 9, P.bezel);
  rect(g, 19, 3, 11, 6, "#bfe1ee");
  rect(g, 20, 4, 5, 1, "#e9f6fb");
  rect(g, 16, 11, 17, 2, P.steel);
  // A nameplate, and a vase of flowers in the theme's colours.
  rect(g, 36, 11, 7, 3, P.reception.trim);
  rect(g, 37, 12, 5, 1, P.reception.topHi);
  rect(g, 6, 6, 4, 6, P.potRim);
  rect(g, 5, 3, 2, 2, P.rugs[0]);
  rect(g, 8, 2, 2, 2, P.rugs[3]);
  rect(g, 10, 4, 2, 2, P.rugs[5]);
  rect(g, 7, 4, 1, 3, P.leaves[0]);
  return { img: c, up: 14 };
}

/** A management desk: two monitors, one with a bar chart, one with a line. Two tiles wide. */
function mgmtDesk(): Sprite {
  const [c, g] = canvas(32, 30);
  rect(g, 0, 12, 32, 5, P.deskTop);
  rect(g, 0, 12, 32, 1, P.deskHi);
  rect(g, 1, 17, 30, 11, P.deskFront);
  rect(g, 2, 28, 3, 2, P.leg);
  rect(g, 27, 28, 3, 2, P.leg);
  for (const [x, chart] of [[2, "bars"], [17, "line"]] as const) {
    rect(g, x, 1, 13, 10, P.bezel);
    rect(g, x + 1, 2, 11, 7, "#20263a");
    rect(g, x + 5, 11, 3, 2, P.steel);
    if (chart === "bars")
      [3, 5, 2, 6, 4].forEach((h, i) => rect(g, x + 2 + i * 2, 9 - h, 1, h, i % 2 ? accentHi() : "#7cb9e0"));
    else [6, 5, 5, 3, 4, 2, 3, 2, 1].forEach((y, i) => rect(g, x + 2 + i, 2 + y, 1, 1, "#8fd6a0"));
  }
  rect(g, 11, 14, 10, 1, P.keys);
  return { img: c, up: 14 };
}

/** A glass trophy case: albums on the top shelf, trophies below. Two tiles wide. */
function trophyCase(): Sprite {
  const [c, g] = caseShell();
  // Albums standing face out.
  P.books.slice(0, 5).forEach((col, i) => {
    rect(g, 4 + i * 5, 7, 4, 10, col);
    rect(g, 5 + i * 5, 10, 2, 2, shade(col, 0.4));
  });
  // A gold cup, a star award and a silver cup.
  const gold = "#e8c25a";
  const goldHi = "#fff0a8";
  rect(g, 5, 23, 6, 5, gold);
  rect(g, 4, 23, 1, 3, gold);
  rect(g, 11, 23, 1, 3, gold);
  rect(g, 7, 28, 2, 4, gold);
  rect(g, 5, 32, 6, 3, shade(gold, -0.25));
  rect(g, 6, 24, 1, 2, goldHi);
  rect(g, 15, 22, 2, 7, goldHi);
  rect(g, 13, 24, 6, 2, goldHi);
  rect(g, 14, 29, 4, 6, P.reception.trim);
  rect(g, 22, 25, 5, 5, "#dfe4ea");
  rect(g, 24, 30, 1, 3, "#dfe4ea");
  rect(g, 22, 33, 5, 2, "#b9c0c9");
  caseFront(g);
  return { img: c, up: 24 };
}

/** The trophy case's frame, back and middle shelf: 32 × 40, shelves floored at rows 17 and 35. */
function caseShell(): [HTMLCanvasElement, Ctx] {
  const [c, g] = canvas(32, 40);
  rect(g, 0, 0, 32, 40, P.steel);
  rect(g, 2, 2, 28, 34, caseBack());
  rect(g, 2, 2, 28, 1, "#ffffff");
  rect(g, 2, 18, 28, 1, P.steel);
  return [c, g];
}
const caseBack = () => shade(P.wallFace, -0.04);

/** The case's plinth, and its pane of glass catching the light, over whatever is on the shelves. */
function caseFront(g: Ctx) {
  rect(g, 0, 36, 32, 4, shade(P.steel, -0.25));
  g.fillStyle = "rgba(255,255,255,0.35)";
  for (let k = 0; k < 6; k++) g.fillRect(20 + k, 4 + k * 2, 1, 2);
}

// Award metal keeps its own colour in every theme, as gold does elsewhere; the trim is the theme's.
const GOLD = "#e8c25a";
const GOLD_HI = "#fff0a8";
const GOLD_LO = "#c49a3c";

/** A small gold cup, 5 × 9, standing on the shelf whose floor is row `floor`. */
function goldCup(g: Ctx, x: number, floor: number) {
  const y = floor - 8;
  rect(g, x, y, 5, 3, GOLD);
  rect(g, x, y, 5, 1, GOLD_HI);
  rect(g, x + 1, y + 1, 1, 2, GOLD_HI);
  rect(g, x + 1, y + 3, 3, 1, GOLD);
  rect(g, x + 2, y + 4, 1, 2, GOLD_LO);
  rect(g, x + 1, y + 6, 3, 1, GOLD_LO);
  rect(g, x, y + 7, 5, 2, P.reception.trim);
}

/** A gold record, 7 × 9: a disc with the theme's label, on a little stand. */
function goldRecord(g: Ctx, x: number, floor: number) {
  const y = floor - 8;
  rect(g, x + 2, y, 3, 1, GOLD);
  rect(g, x + 1, y + 1, 5, 1, GOLD);
  rect(g, x, y + 2, 7, 3, GOLD);
  rect(g, x + 1, y + 5, 5, 1, GOLD);
  rect(g, x + 2, y + 6, 3, 1, GOLD_LO);
  rect(g, x + 2, y + 1, 2, 1, GOLD_HI);
  rect(g, x + 1, y + 2, 1, 1, GOLD_HI);
  rect(g, x + 2, y + 2, 3, 3, P.reception.trim);
  rect(g, x + 3, y + 3, 1, 1, caseBack());
  rect(g, x + 1, y + 7, 1, 1, GOLD_LO);
  rect(g, x + 5, y + 7, 1, 1, GOLD_LO);
  rect(g, x, y + 8, 7, 1, shade(P.steel, -0.25));
}

/** A little gold mic award, 5 × 9: a round grille on a handle, on a base in the theme's trim. */
function goldMic(g: Ctx, x: number, floor: number) {
  const y = floor - 8;
  rect(g, x + 1, y, 3, 1, GOLD);
  rect(g, x, y + 1, 5, 2, GOLD);
  rect(g, x + 1, y + 3, 3, 1, GOLD);
  rect(g, x + 1, y, 1, 2, GOLD_HI);
  rect(g, x + 3, y + 2, 1, 1, GOLD_LO);
  rect(g, x + 2, y + 4, 1, 3, GOLD_LO);
  rect(g, x + 2, y + 4, 1, 1, P.reception.trim);
  rect(g, x, y + 7, 5, 2, P.reception.trim);
}

/** Where each set's trophies stand: [x, shelf floor] per slot. Firsts: 4 + 4; the Tour: 4 + 3. */
const SLOTS: Record<"firsts" | "tour", [number, number][]> = {
  firsts: [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [2 + (k % 4) * 7, k < 4 ? 17 : 35]),
  tour: [0, 1, 2, 3, 4, 5, 6].map((k) => [k < 4 ? 2 + k * 7 : 5 + (k - 4) * 7, k < 4 ? 17 : 35]),
};

/** A lobby trophy case with `filled` of its slots taken: gold cups for the Agency Firsts (8 slots),
 * gold records and mics, alternately, for the Concert Tour (7). Empty slots are bare shelf, with
 * only a faint mark where a trophy will stand. The same size as the `trophy-case` prop, outlined. */
export function trophyCaseArt(set: "firsts" | "tour", filled: number): HTMLCanvasElement {
  const slots = SLOTS[set];
  const n = Math.max(0, Math.min(slots.length, Math.floor(Number.isFinite(filled) ? filled : 0)));
  return cached(`case:${set}:${n}`, () => {
    const [c, g] = caseShell();
    slots.forEach(([x, floor], k) => {
      if (k >= n) rect(g, x + 1, floor, 5, 1, shade(caseBack(), -0.07));
      else if (set === "firsts") goldCup(g, x + 1, floor);
      else if (k % 2 === 0) goldRecord(g, x, floor);
      else goldMic(g, x + 1, floor);
    });
    caseFront(g);
    return outlined({ img: c, up: 24 }).img;
  });
}

// ---- the Concert Tour's show ----------------------------------------------------------------------

/** Sprites drawn outside the prop table, cached for the current theme and redrawn after a change. */
const extraCache = new Map<string, HTMLCanvasElement>();
let extraTheme: string | null | undefined;
function cached(key: string, draw: () => HTMLCanvasElement): HTMLCanvasElement {
  if (extraTheme !== currentTheme()) {
    extraCache.clear();
    extraTheme = currentTheme();
  }
  let c = extraCache.get(key);
  if (!c) extraCache.set(key, (c = draw()));
  return c;
}

/** A colour from the palette (`#rrggbb` or `rgb(…)`), at opacity `a`. */
function rgba(col: string, a: number): string {
  const m = col.match(/^rgb\((\d+),(\d+),(\d+)\)$/);
  const n = m ? (+m[1] << 16) | (+m[2] << 8) | +m[3] : parseInt(col.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** A soft cone of stage light, 32 × 64, pointing down: narrow at the lamp, wide on the floor, lit
 * brightest down the middle and in a pool where it lands, tinted with the theme's accent. Drawn
 * in a few flat bands of opacity so it stays crisp; no outline. */
export function spotlightBeam(): HTMLCanvasElement {
  return cached("beam", () => {
    const W = 32;
    const H = 64;
    const [c, g] = canvas(W, H);
    const light = shade(accentHi(), 0.2);
    const core = shade(accentHi(), 0.6);
    for (let y = 0; y < H; y++) {
      const half = 3 + (y / (H - 1)) * 13;
      for (let x = 0; x < W; x++) {
        const d = Math.abs(x + 0.5 - W / 2) / half;
        if (d > 1) continue;
        // Fainter toward the edges and toward the floor, stepped rather than smooth.
        const a = d > 0.75 ? 0.14 : d > 0.4 ? 0.22 : 0.3;
        rect(g, x, y, 1, 1, rgba(d > 0.4 ? light : core, a - (y > 40 ? 0.03 : 0)));
      }
    }
    // The pool of light on the floor: an ellipse, a little brighter.
    for (let y = H - 8; y < H; y++)
      for (let x = 0; x < W; x++) {
        const dx = (x + 0.5 - W / 2) / 16;
        const dy = (y + 0.5 - (H - 4)) / 4;
        if (dx * dx + dy * dy <= 1) rect(g, x, y, 1, 1, rgba(core, 0.15));
      }
    return c;
  });
}

/** The shapes of the three notes: an eighth note, two beamed eighths and a quarter note. */
const NOTES: [number, number, number, number][][] = [
  // [x, y, w, h] runs on a 5 × 7 grid.
  [[0, 5, 3, 2], [2, 0, 1, 5], [3, 1, 1, 1], [4, 2, 1, 2]],
  [[2, 0, 5, 2], [2, 2, 1, 3], [6, 2, 1, 3], [0, 5, 3, 2], [4, 5, 3, 2]],
  [[0, 4, 3, 3], [2, 0, 1, 4]],
];

/** A tiny music note to float over a performance: 0, 1 or 2, each in its own palette colour,
 * outlined like every sprite (7 × 9 at most). */
export function musicNote(i: 0 | 1 | 2): HTMLCanvasElement {
  const k = i === 1 || i === 2 ? i : 0;
  return cached(`note:${k}`, () => {
    const col = [accentHi(), P.lampShade[0], accent()][k];
    const w = k === 1 ? 7 : k === 2 ? 3 : 5;
    const [c, g] = canvas(w, 7);
    for (const [x, y, rw, rh] of NOTES[k]) rect(g, x, y, rw, rh, col);
    // A glint on each note head.
    rect(g, 0, k === 2 ? 4 : 5, 1, 1, shade(col, 0.55));
    if (k === 1) rect(g, 4, 5, 1, 1, shade(col, 0.55));
    return outlined({ img: c, up: 0 }).img;
  });
}

/** A star painted on the floor, 10 × 6 and flat, in front of a tour stop not yet performed here.
 * Half see-through so the floor shows, with a lighter heart; no outline. */
export function tourMark(): HTMLCanvasElement {
  return cached("tour-mark", () => {
    const [c, g] = canvas(10, 6);
    const rows = ["....##....", "...####...", "##########", "..######..", ".###..###.", ".##....##."];
    const edge = rgba(shade(accent(), -0.25), 0.6);
    const mid = rgba(shade(accentHi(), 0.3), 0.8);
    rows.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        if (ch !== "#") return;
        const inner = y >= 1 && y <= 3 && x >= 3 && x <= 6;
        rect(g, x, y, 1, 1, inner ? mid : edge);
      }),
    );
    return c;
  });
}

/** A visitor's armchair, in the theme's sofa colours. */
function armchair(): Sprite {
  const [c, g] = canvas(16, 22);
  rect(g, 1, 2, 14, 10, P.sofa);
  rect(g, 1, 2, 14, 1, P.sofaHi);
  rect(g, 0, 8, 3, 10, P.sofaDark);
  rect(g, 13, 8, 3, 10, P.sofaDark);
  rect(g, 3, 11, 10, 6, P.sofaHi);
  rect(g, 3, 17, 10, 2, P.sofa);
  rect(g, 1, 19, 2, 3, P.leg);
  rect(g, 13, 19, 2, 3, P.leg);
  return { img: c, up: 6 };
}

/** The agency's logo inlaid in the lobby marble: a star in a ring, with the name below it. */
function logoFloor(g: Ctx, x: number, y: number, w: number, h: number) {
  const cx = x + Math.floor(w / 2);
  const cy = y + Math.floor((h - 10) / 2);
  const r = Math.min(Math.floor((h - 14) / 2), 22);
  const ring = shade(P.lobbyRug, -0.08);
  const fill = shade(P.lobbyRug, 0.45);
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++) {
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d <= r - 0.5 && d > r - 3.5) rect(g, cx + dx, cy + dy, 1, 1, ring);
      else if (d <= r - 3.5) rect(g, cx + dx, cy + dy, 1, 1, fill);
    }
  // A five-pointed star, filled by scanning which points are inside it.
  const R = r - 6;
  const pts: [number, number][] = [];
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const rr = k % 2 ? R * 0.42 : R;
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  const inside = (px: number, py: number) => {
    let n = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i];
      const [xj, yj] = pts[j];
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) n = !n;
    }
    return n;
  };
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) if (inside(dx + 0.5, dy + 0.5)) rect(g, cx + dx, cy + dy, 1, 1, accent());
  const word = "IDOLVERSE";
  pixelText(g, word, cx - Math.floor(textWidth(word) / 2), cy + r + 4, shade(P.lobbyRug, -0.2));
}

// ---- the department buildings -----------------------------------------------------------------

/** Performance Centre: a big screen on a rolling stand, playing back the choreography. */
function choreoScreen(): Sprite {
  const [c, g] = canvas(32, 36);
  rect(g, 0, 0, 32, 20, P.bezel);
  rect(g, 2, 2, 28, 16, "#23283c");
  // Three dancers mid-move, in the accent colour.
  for (const [x, arm] of [[7, -1], [15, 1], [23, -1]] as const) {
    rect(g, x, 5, 3, 3, accentHi());
    rect(g, x + 1, 8, 1, 5, accentHi());
    rect(g, x - 1 + (arm < 0 ? 0 : 2), 7 + (arm < 0 ? 0 : 1), 3, 1, accentHi());
    rect(g, x, 13, 1, 3, accentHi());
    rect(g, x + 2, 13, 1, 3, accentHi());
  }
  rect(g, 4, 16, 24, 1, "#4b5372");
  rect(g, 4, 16, 9, 1, "#7cb9e0");
  rect(g, 15, 20, 2, 12, P.steel);
  rect(g, 6, 32, 20, 2, P.steel);
  rect(g, 6, 34, 2, 2, P.leg);
  rect(g, 24, 34, 2, 2, P.leg);
  return { img: c, up: 20 };
}

/** Sound Lab: a vocal booth, felt-lined behind glass, with a mic and pop filter inside. */
function vocalBooth(): Sprite {
  const [c, g] = canvas(32, 42);
  rect(g, 0, 0, 32, 42, P.steel);
  rect(g, 2, 2, 28, 36, "#3a3446");
  for (let y = 4; y < 36; y += 6) for (let x = 4; x < 28; x += 6) rect(g, x, y, 4, 4, "#463f54");
  // The mic on its stand, the pop filter, a red recording light above the door.
  rect(g, 15, 14, 2, 22, "#9aa1ab");
  rect(g, 14, 10, 4, 5, "#cfd4db");
  rect(g, 19, 10, 5, 5, "rgba(20,20,20,0.6)");
  rect(g, 20, 11, 3, 3, "#2b2735");
  rect(g, 11, 36, 10, 2, "#9aa1ab");
  rect(g, 13, 0, 6, 2, "#ff5a6e");
  g.fillStyle = "rgba(220,240,255,0.28)";
  g.fillRect(2, 2, 28, 36);
  g.fillStyle = "rgba(255,255,255,0.45)";
  for (let k = 0; k < 8; k++) g.fillRect(5 + k, 6 + k * 3, 1, 3);
  rect(g, 0, 38, 32, 4, shade(P.steel, -0.25));
  return { img: c, up: 26 };
}

/** Sound Lab: a mixing console, faders and knobs, with monitors and a pair of headphones. */
function mixingDesk(): Sprite {
  const [c, g] = canvas(48, 30);
  // Studio monitors either end.
  for (const x of [1, 40]) {
    rect(g, x, 0, 7, 11, "#26222d");
    rect(g, x + 2, 2, 3, 3, "#4a4556");
    rect(g, x + 1, 6, 5, 4, "#4a4556");
  }
  rect(g, 0, 11, 48, 9, "#2f2b38");
  rect(g, 0, 11, 48, 1, "#4a4556");
  for (let i = 0; i < 12; i++) {
    const x = 3 + i * 3.5;
    rect(g, Math.round(x), 13, 1, 5, "#16131b");
    rect(g, Math.round(x) - 1, 13 + ((i * 7) % 4), 3, 1, i % 4 === 0 ? accentHi() : "#d9d4e0");
  }
  for (let i = 0; i < 8; i++) rect(g, 10 + i * 4, 9, 2, 2, i % 3 ? "#8fd6a0" : "#e5b567");
  // Headphones, resting on the desk.
  rect(g, 20, 6, 8, 1, P.bezel);
  rect(g, 19, 7, 2, 3, accent());
  rect(g, 27, 7, 2, 3, accent());
  rect(g, 1, 20, 46, 8, P.deskFront);
  rect(g, 3, 28, 3, 2, P.leg);
  rect(g, 42, 28, 3, 2, P.leg);
  return { img: c, up: 14 };
}

/** Artist Lounge: a beanbag, slumped. */
function beanbag(): Sprite {
  const [c, g] = canvas(16, 15);
  const col = P.rugs[(P.rugs.length / 2) | 0];
  rect(g, 2, 3, 12, 11, col);
  rect(g, 1, 6, 14, 8, col);
  rect(g, 4, 1, 8, 3, col);
  rect(g, 4, 5, 6, 3, shade(col, 0.3));
  rect(g, 2, 13, 12, 2, shade(col, -0.25));
  return { img: c, up: 0 };
}

/** Artist Lounge: the karaoke screen, lyrics scrolling, the next line lit. */
function karaoke(): Sprite {
  const [c, g] = canvas(32, 34);
  rect(g, 0, 0, 32, 20, P.bezel);
  rect(g, 2, 2, 28, 16, "#2a2140");
  rect(g, 5, 6, 18, 2, "#f4f1f6");
  rect(g, 5, 11, 22, 2, accentHi());
  rect(g, 5, 11, 11, 2, "#fff1b8");
  rect(g, 24, 4, 3, 3, "#fff1b8");
  rect(g, 6, 20, 20, 10, P.deskFront);
  rect(g, 8, 22, 5, 5, "#26222d");
  rect(g, 19, 22, 5, 5, "#26222d");
  rect(g, 9, 23, 3, 3, "#4a4556");
  rect(g, 20, 23, 3, 3, "#4a4556");
  rect(g, 7, 30, 2, 4, P.leg);
  rect(g, 23, 30, 2, 4, P.leg);
  return { img: c, up: 18 };
}

/** Artist Lounge: a games set-up, a big screen on a low cabinet, a console and two controllers. */
function gameSetup(): Sprite {
  const [c, g] = canvas(32, 32);
  rect(g, 1, 0, 30, 18, P.bezel);
  rect(g, 3, 2, 26, 14, "#2b5a7a");
  rect(g, 3, 11, 26, 5, "#5aa36f");
  rect(g, 10, 7, 3, 4, accentHi());
  rect(g, 19, 6, 4, 5, "#f4f1f6");
  rect(g, 0, 18, 32, 10, P.shelf);
  rect(g, 0, 18, 32, 1, P.shelfLight);
  rect(g, 4, 20, 10, 3, "#f4f1f6");
  rect(g, 5, 21, 2, 1, "#7cb9e0");
  rect(g, 18, 21, 4, 2, P.bezel);
  rect(g, 24, 21, 4, 2, accent());
  rect(g, 1, 28, 30, 4, P.shelfBack);
  return { img: c, up: 16 };
}

/** The Styling Room: a rail of stage outfits in the theme's colours. Two tiles wide. */
function clothesRack(): Sprite {
  const [c, g] = canvas(32, 32);
  rect(g, 1, 2, 30, 1, P.steel);
  rect(g, 1, 2, 1, 28, P.steel);
  rect(g, 30, 2, 1, 28, P.steel);
  rect(g, 0, 29, 4, 2, P.leg);
  rect(g, 28, 29, 4, 2, P.leg);
  const cols = [P.rugs[0], P.rugs[3], P.steel, P.rugs[5], P.rugs[1], P.rugs[6]];
  cols.forEach((col, i) => {
    const x = 3 + i * 4.5;
    const long = i % 2 === 0;
    rect(g, Math.round(x) + 1, 3, 1, 2, "#9aa1ab");
    rect(g, Math.round(x), 5, 4, long ? 20 : 13, col);
    rect(g, Math.round(x), 5, 4, 1, shade(col, 0.3));
    if (i === 2) for (let y = 7; y < 18; y += 3) rect(g, Math.round(x) + 1, y, 2, 1, "#ffffff");
  });
  return { img: c, up: 16 };
}

/** The Styling Room: costume storage, shelves of hat boxes and shoes. Two tiles wide. */
function costumeShelf(): Sprite {
  const [c, g] = canvas(32, 38);
  rect(g, 0, 0, 32, 38, P.shelf);
  rect(g, 2, 2, 28, 32, P.shelfBack);
  for (const y of [12, 23]) rect(g, 2, y, 28, 2, P.shelfLight);
  // Hat boxes, round-lidded, then folded costumes, then shoes.
  [P.rugs[0], P.rugs[3], P.rugs[5]].forEach((col, i) => {
    rect(g, 3 + i * 9, 5, 8, 7, col);
    rect(g, 3 + i * 9, 4, 8, 2, shade(col, 0.3));
  });
  [P.rugs[2], P.rugs[6], P.rugs[4], P.rugs[1]].forEach((col, i) => {
    rect(g, 3 + i * 7, 18, 6, 5, col);
    rect(g, 3 + i * 7, 20, 6, 1, shade(col, -0.2));
  });
  for (let i = 0; i < 4; i++) {
    rect(g, 4 + i * 7, 31, 5, 3, i % 2 ? accent() : P.bezel);
    rect(g, 4 + i * 7, 29, 2, 2, i % 2 ? accent() : P.bezel);
  }
  rect(g, 0, 36, 32, 2, shade(P.shelf, -0.25));
  return { img: c, up: 22 };
}

/** Performance Centre: tape marks on the dance floor, where each member stands. */
function tapeMarks(g: Ctx, x: number, y: number, w: number, h: number) {
  for (let py = y + 10; py < y + h - 4; py += 16)
    for (let px = x + 10 + (((py - y) / 16) % 2) * 10; px < x + w - 6; px += 22) {
      rect(g, px, py, 5, 1, accent());
      rect(g, px + 2, py - 2, 1, 5, accent());
    }
}

// ---- the Comeback Café -------------------------------------------------------------------------

/** A vending machine: drinks behind glass, a lit panel, the slot at the bottom. */
function vending(): Sprite {
  const [c, g] = canvas(16, 38);
  rect(g, 0, 0, 16, 36, accent());
  rect(g, 0, 0, 16, 2, accentHi());
  rect(g, 2, 4, 9, 22, "#2b3348");
  const cans = ["#7cb9e0", "#f07b6b", "#8fd6a0", "#e5b567", "#f4f1f6", accentHi()];
  for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) rect(g, 3 + k * 3, 6 + r * 5, 2, 4, cans[(r * 3 + k) % cans.length]);
  rect(g, 2, 4, 9, 1, "rgba(255,255,255,0.4)");
  rect(g, 12, 6, 3, 6, "#e9f6fb");
  for (let k = 0; k < 3; k++) rect(g, 12, 14 + k * 3, 3, 2, "#2b2735");
  rect(g, 3, 29, 10, 4, "#1c1923");
  rect(g, 0, 36, 16, 2, shade(accent(), -0.35));
  return { img: c, up: 22 };
}

/** A dessert case: two glass shelves of cakes, macarons and tarts. Two tiles wide. */
function dessertCase(): Sprite {
  const [c, g] = canvas(32, 30);
  rect(g, 0, 8, 32, 22, P.reception.front);
  rect(g, 0, 8, 32, 1, P.reception.trim);
  rect(g, 2, 0, 28, 17, "rgba(225,242,250,0.55)");
  rect(g, 2, 0, 28, 1, "#ffffff");
  rect(g, 2, 8, 28, 1, P.steel);
  // Top shelf: macarons in a row. Bottom: a cake with a slice out, and tarts.
  const mac = [P.rugs[0], P.rugs[3], "#8fd6a0", P.rugs[5], "#e5b567", P.rugs[2]];
  mac.forEach((col, i) => {
    rect(g, 4 + i * 4, 4, 3, 1, col);
    rect(g, 4 + i * 4, 5, 3, 1, "#fff8ef");
    rect(g, 4 + i * 4, 6, 3, 1, col);
  });
  rect(g, 4, 11, 10, 5, "#fff3e6");
  rect(g, 4, 11, 10, 2, accentHi());
  rect(g, 11, 11, 3, 5, "rgba(225,242,250,0.55)");
  rect(g, 8, 9, 2, 2, "#f07b6b");
  for (let k = 0; k < 3; k++) {
    rect(g, 17 + k * 4, 13, 3, 3, "#e0b072");
    rect(g, 17 + k * 4, 13, 3, 1, k === 1 ? "#f07b6b" : "#fff1b8");
  }
  rect(g, 4, 20, 24, 1, shade(P.reception.front, -0.15));
  rect(g, 1, 28, 30, 2, P.reception.base);
  return { img: c, up: 14 };
}

/** The kitchen's range: an oven under a four-ring hob, with a pan on. Two tiles wide. */
function kitchenRange(): Sprite {
  const [c, g] = canvas(32, 30);
  rect(g, 0, 10, 32, 20, "#dfe2e7");
  rect(g, 0, 10, 32, 2, "#f6f7f9");
  for (const [x, y] of [[4, 12], [12, 12], [20, 12], [26, 12]] as const) rect(g, x, y, 4, 2, "#3a3446");
  rect(g, 3, 6, 8, 5, "#4a4556");
  rect(g, 11, 8, 6, 1, "#4a4556");
  rect(g, 4, 3, 1, 2, "rgba(255,255,255,0.7)");
  rect(g, 7, 2, 1, 3, "rgba(255,255,255,0.7)");
  rect(g, 3, 16, 26, 10, "#2b2735");
  rect(g, 5, 18, 22, 6, "#4a3a3a");
  rect(g, 5, 15, 22, 1, P.steel);
  rect(g, 0, 28, 32, 2, "#b9c0c9");
  return { img: c, up: 14 };
}

/** The kitchen's fridge, tall and pearly, with a magnet or two. */
function fridge(): Sprite {
  const [c, g] = canvas(16, 38);
  rect(g, 0, 0, 16, 38, "#eef0f4");
  rect(g, 0, 0, 16, 1, "#ffffff");
  rect(g, 0, 13, 16, 1, "#c9ced6");
  rect(g, 12, 4, 1, 6, "#9aa1ab");
  rect(g, 12, 17, 1, 10, "#9aa1ab");
  rect(g, 3, 18, 3, 3, accent());
  rect(g, 6, 22, 2, 2, "#8fd6a0");
  rect(g, 0, 36, 16, 2, "#b9c0c9");
  return { img: c, up: 22 };
}

/** The menu over the counter: today's drinks on a chalkboard, on the wall. Two tiles wide. */
function menuBoard(g: Ctx, x: number, y: number) {
  rect(g, x + 2, y + 2, 28, 12, "#6b5444");
  rect(g, x + 3, y + 3, 26, 10, "#2f3a36");
  for (let k = 0; k < 3; k++) {
    rect(g, x + 5, y + 5 + k * 3, 10 + ((k * 5) % 7), 1, "#e9efe9");
    rect(g, x + 22, y + 5 + k * 3, 4, 1, "#fff1b8");
  }
}

/** The kitchen's floor: small white tiles with grey grout. */
function kitchenFloor(g: Ctx, x: number, y: number, w: number, h: number) {
  rect(g, x, y, w, h, "#f2f3f6");
  for (let j = 0; j < h; j += 4) rect(g, x, y + j, w, 1, "#d9dce2");
  for (let i = 0; i < w; i += 4) rect(g, x + i, y, 1, h, "#d9dce2");
}

// ---- the Dreamscape terrace ---------------------------------------------------------------------

/** Flowers stay flower-coloured in every theme, with the theme's accent among them. */
const BLOOMS = () => ["#ff8fb8", "#ffd166", "#c49bff", "#ffffff", accentHi(), "#ff6f91"];

/** A bench for the audience, slatted, on iron legs. Two tiles wide. */
function bench(): Sprite {
  const [c, g] = canvas(32, 18);
  rect(g, 0, 2, 32, 3, "#c99c6e");
  rect(g, 0, 6, 32, 3, "#c99c6e");
  rect(g, 0, 10, 32, 3, "#b88a5d");
  rect(g, 0, 2, 32, 1, "#ddb88c");
  for (const x of [2, 28]) rect(g, x, 5, 2, 13, "#3a3446");
  return { img: c, up: 2 };
}

/** A café table under a parasol in the theme's colours, two stools tucked in. */
function parasolTable(): Sprite {
  const [c, g] = canvas(16, 40);
  const a = accent();
  const b = "#fbf7f2";
  for (let k = 0; k < 4; k++) rect(g, k * 4, 4, 4, 6, k % 2 ? b : a);
  rect(g, 2, 2, 12, 2, a);
  rect(g, 6, 0, 4, 2, a);
  rect(g, 0, 10, 16, 1, shade(a, -0.25));
  rect(g, 7, 11, 2, 18, "#9aa1ab");
  rect(g, 1, 28, 14, 3, P.reception.top);
  rect(g, 1, 31, 14, 1, shade(P.reception.top, -0.2));
  rect(g, 7, 32, 2, 6, "#9aa1ab");
  rect(g, 4, 38, 8, 2, "#9aa1ab");
  return { img: c, up: 24 };
}

/** The photo arch: two posts wound with flowers, an arc of blooms over the top. Three tiles wide. */
function photoArch(): Sprite {
  const [c, g] = canvas(48, 44);
  const leaf = P.leaves[1];
  const blooms = BLOOMS();
  for (const x of [3, 42]) {
    rect(g, x, 12, 3, 32, "#f4f1f6");
    for (let y = 14; y < 42; y += 5) {
      rect(g, x - 1, y, 5, 3, leaf);
      rect(g, x + (y % 2 ? -1 : 3), y + 1, 2, 2, blooms[(y / 5) % blooms.length | 0]);
    }
  }
  // The arc, as a band of leaves following a half circle, studded with flowers.
  const arc = (a: number) => {
    const t = (a * Math.PI) / 180;
    return [Math.round(24 - Math.cos(t) * 20), Math.round(16 - Math.sin(t) * 13)];
  };
  for (let a = 0; a <= 180; a += 3) {
    const [px, py] = arc(a);
    rect(g, px - 1, py - 1, 4, 4, leaf);
  }
  // The flowers go on after all the leaves, so none are hidden.
  for (let a = 0; a <= 180; a += 9) {
    const [px, py] = arc(a);
    rect(g, px, py - 1 + ((a / 9) % 2), 3, 3, blooms[(a / 9) % blooms.length]);
  }
  return { img: c, up: 28 };
}

/** A giant picture frame on an easel, to pose in. Two tiles wide. */
function photoFrame(): Sprite {
  const [c, g] = canvas(32, 40);
  rect(g, 4, 30, 2, 10, "#8a6a4a");
  rect(g, 26, 30, 2, 10, "#8a6a4a");
  rect(g, 0, 0, 32, 30, "#e8c25a");
  rect(g, 1, 1, 30, 1, "#fff0a8");
  rect(g, 4, 4, 24, 22, "rgba(255,255,255,0.12)");
  g.clearRect(5, 5, 22, 20);
  for (const [x, y] of [[0, 0], [28, 0], [0, 26], [28, 26]] as const) rect(g, x, y, 4, 4, accentHi());
  return { img: c, up: 24 };
}

/** A garden lamp post: the string lights hang from its top. */
function lampPost(): Sprite {
  const [c, g] = canvas(16, 44);
  rect(g, 7, 6, 2, 36, "#3a3446");
  rect(g, 5, 0, 6, 7, "#3a3446");
  rect(g, 6, 2, 4, 4, "#fff1b8");
  rect(g, 5, 42, 6, 2, "#3a3446");
  return { img: c, up: 28 };
}

/** A raised flower bed: a timber edge round a bed of blooms. */
function flowerBed(g: Ctx, x: number, y: number, w: number, h: number) {
  rect(g, x + 1, y + 2, w - 2, h - 3, "#a77d55");
  rect(g, x + 3, y + 4, w - 6, h - 8, "#6b5040");
  const r = rng(w * 31 + h * 7 + x);
  for (let k = 0; k < (w * h) / 22; k++) {
    const fx = x + 4 + Math.floor(r() * (w - 9));
    const fy = y + 5 + Math.floor(r() * (h - 11));
    rect(g, fx, fy + 1, 3, 2, P.leaves[k % 2]);
    rect(g, fx, fy - 1, 2, 2, BLOOMS()[k % 6]);
  }
}

// ---- outside: facades, the hedge, doorways, greenery ---------------------------------------------

/** Tiles you're outdoors on (see CT in campus/layout.ts): lawn, paving and the terrace deck. */
const outdoors = (t: number) => t === 5 || t === 6 || t === 14;

/** Each building's own outside: the colour of its roofline and the material of its front. Indexed
 * by zone (ZONE in campus/layout.ts). */
type Facade = { roof: string; face: string; trim: string; texture: (g: Ctx, x: number, y: number, i: number) => void; glass?: boolean };
const FACADES: Record<number, () => Facade> = {
  // The Starship Lobby: a glass front with silver mullions.
  1: () => ({
    roof: "#b9c0cc",
    face: "#cfe6f2",
    trim: "#e9eef5",
    glass: true,
    texture: (g, x, y) => {
      for (let k = 3; k < 16; k += 5) rect(g, x + k, y + 4, 1, 10, "#e9eef5");
      rect(g, x + 1, y + 6, 1, 1, "#ffffff");
      rect(g, x + 2, y + 5, 1, 1, "#ffffff");
    },
  }),
  // Performance Centre: warm timber planks.
  2: () => ({
    roof: "#8a5a3c",
    face: "#c99c6e",
    trim: "#ddb88c",
    texture: (g, x, y) => {
      for (let k = 0; k < 16; k += 4) rect(g, x + k, y + 4, 1, 10, "#b88a5d");
    },
  }),
  // Sound Lab: charcoal, in a grid of acoustic squares.
  3: () => ({
    roof: "#24202b",
    face: "#3a3446",
    trim: "#4a4556",
    texture: (g, x, y) => {
      for (let k = 1; k < 16; k += 5) for (let m = 5; m < 13; m += 4) rect(g, x + k, y + m, 3, 3, "#463f54");
    },
  }),
  // The Styling Room: blush, with a gold line.
  4: () => ({
    roof: "#c8708c",
    face: "#f6cfd9",
    trim: "#e8c25a",
    texture: (g, x, y) => rect(g, x, y + 9, 16, 1, "#e8c25a"),
  }),
  // Artist Lounge: lavender, with dots.
  5: () => ({
    roof: "#7e6bbd",
    face: "#d9cff5",
    trim: "#ece6fb",
    texture: (g, x, y, i) => {
      rect(g, x + 3 + (i % 2) * 6, y + 6, 2, 2, "#ece6fb");
      rect(g, x + 9 - (i % 2) * 6, y + 10, 2, 2, "#ece6fb");
    },
  }),
  // Comeback Café: cream brick under a striped awning.
  6: () => ({
    roof: accent(),
    face: "#efdcc8",
    trim: "#ffffff",
    texture: (g, x, y, i) => {
      for (let m = 6; m < 14; m += 3) rect(g, x, y + m, 16, 1, "#dcc3aa");
      for (let m = 6, row = 0; m < 14; m += 3, row++) rect(g, x + ((row + i) % 2 ? 4 : 12), y + m - 2, 1, 2, "#dcc3aa");
    },
  }),
};

/** A clipped hedge, the campus's boundary. */
function hedgeTile(g: Ctx, x: number, y: number, front: boolean, r: () => number) {
  const [dark, mid, light] = [P.leaves[2], P.leaves[0], P.leaves[1]];
  rect(g, x, y, TILE, TILE, mid);
  for (let k = 0; k < 10; k++) rect(g, x + Math.floor(r() * 15), y + Math.floor(r() * 12), 2, 2, k % 2 ? dark : light);
  if (r() > 0.75) rect(g, x + 4 + Math.floor(r() * 8), y + 3 + Math.floor(r() * 6), 2, 2, P.leaves[3]);
  if (front) {
    rect(g, x, y + 12, TILE, 4, dark);
    rect(g, x, y + 12, TILE, 1, shade(dark, -0.15));
  }
}

/** A building's wall, seen from outside: its front with windows, or its roofline. */
function facadeTile(g: Ctx, l: Layout, i: number, j: number, x: number, y: number, zone: number, front: boolean) {
  const f = FACADES[zone]?.();
  if (!f) return false;
  const t = (a: number, b: number) => (a < 0 || b < 0 || a >= l.w || b >= l.h ? 1 : l.tiles[b * l.w + a]);
  if (!front) {
    // The roofline: the building's colour, with a light edge.
    rect(g, x, y, TILE, TILE, f.roof);
    rect(g, x, y, TILE, 1, shade(f.roof, 0.25));
    rect(g, x, y + 15, TILE, 1, shade(f.roof, -0.2));
    return true;
  }
  rect(g, x, y, TILE, 4, f.roof);
  rect(g, x, y, TILE, 1, shade(f.roof, 0.25));
  rect(g, x, y + 4, TILE, 10, f.face);
  f.texture(g, x, y, i);
  // Windows every third tile, not right beside a door, lit softly. The lobby is glass already.
  const byDoor = t(i - 1, j) === 4 || t(i + 1, j) === 4;
  if (!f.glass && i % 3 === 1 && !byDoor) {
    rect(g, x + 3, y + 5, 10, 7, f.trim);
    rect(g, x + 4, y + 6, 8, 5, "#bfe1ee");
    rect(g, x + 4, y + 6, 8, 1, "#e9f6fb");
    rect(g, x + 8, y + 6, 1, 5, f.trim);
  }
  // Sound Lab's on-air light, over its door.
  if (zone === 3 && byDoor && t(i + 1, j) === 4) {
    rect(g, x + 6, y + 6, 8, 4, "#1c1923");
    rect(g, x + 7, y + 7, 6, 2, "#ff5a6e");
  }
  // The café's awning hangs over its front.
  if (zone === 6) {
    for (let k = 0; k < 16; k += 4) rect(g, x + k, y + 2, 2, 4, "#ffffff");
    for (let k = 1; k < 16; k += 4) rect(g, x + k, y + 6, 2, 1, accent());
  }
  rect(g, x, y + 14, TILE, 2, shade(f.face, -0.3));
  return true;
}

/** Draws the campus's walls and doorways. Says whether it drew the tile, so the office skips it. */
export function campusEdge(g: Ctx, l: Layout, i: number, j: number, x: number, y: number, r: () => number): boolean {
  const t = (a: number, b: number) => (a < 0 || b < 0 || a >= l.w || b >= l.h ? 1 : l.tiles[b * l.w + a]);
  const here = t(i, j);
  const zone = l.zones?.[j * l.w + i] ?? 0;
  const below = t(i, j + 1);
  const front = below !== 1 && below !== 0;
  if (here === 1) {
    if (zone === 0) {
      hedgeTile(g, x, y, front, r);
      return true;
    }
    // Only a building's outer walls: those with the outdoors beside them.
    let outer = false;
    for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) if (outdoors(t(a, b))) outer = true;
    if (!outer) return false;
    return facadeTile(g, l, i, j, x, y, zone, front && outdoors(below));
  }
  if (here === 4) {
    campusTile(g, 13, x, y, i, j, r);
    const outside = [t(i - 1, j), t(i + 1, j), t(i, j - 1), t(i, j + 1)].some(outdoors);
    if (outside) {
      // A front door: glass-door frames either side, and a mat in the theme's colour.
      if (t(i - 1, j) === 1) rect(g, x, y, 2, TILE, P.steel);
      if (t(i + 1, j) === 1) rect(g, x + 14, y, 2, TILE, P.steel);
      if (t(i, j - 1) === 1) rect(g, x, y, TILE, 2, P.steel);
      if (t(i, j + 1) === 1) rect(g, x, y + 14, TILE, 2, P.steel);
      rect(g, x + 3, y + 5, 10, 6, accent());
      rect(g, x + 4, y + 6, 8, 4, accentHi());
    }
    return true;
  }
  return false;
}

/** A garden tree, planted in the lawn: a trunk and a full round crown. Two tiles wide. */
function gardenTree(): Sprite {
  const [c, g] = canvas(32, 46);
  const [dark, mid, light] = [P.leaves[2], P.leaves[0], P.leaves[1]];
  g.fillStyle = "rgba(40,60,30,0.22)";
  g.fillRect(6, 42, 20, 4);
  rect(g, 14, 26, 4, 18, "#7a5a40");
  rect(g, 14, 26, 1, 18, "#94704f");
  rect(g, 12, 42, 8, 2, "#6a4c35");
  // The crown: overlapping rounds, dark below and light where the sun catches it.
  const blob = (cx: number, cy: number, r: number, col: string) => {
    for (let y = -r; y <= r; y++) {
      const half = Math.round(Math.sqrt(r * r - y * y));
      rect(g, cx - half, cy + y, half * 2, 1, col);
    }
  };
  blob(16, 18, 13, dark);
  blob(10, 15, 9, mid);
  blob(22, 15, 9, mid);
  blob(16, 11, 10, mid);
  blob(13, 9, 5, light);
  blob(20, 13, 4, light);
  const r = rng(99);
  for (let k = 0; k < 14; k++) rect(g, 5 + Math.floor(r() * 22), 4 + Math.floor(r() * 22), 1, 1, k % 3 ? dark : light);
  for (const [x, y] of [[8, 18], [21, 8], [24, 21]]) rect(g, x, y, 2, 2, P.leaves[3]);
  return { img: c, up: 30 };
}

/** A round garden shrub. */
function bush(): Sprite {
  const [c, g] = canvas(16, 16);
  rect(g, 2, 4, 12, 10, P.leaves[0]);
  rect(g, 1, 6, 14, 7, P.leaves[0]);
  rect(g, 4, 2, 8, 3, P.leaves[0]);
  rect(g, 4, 4, 4, 3, P.leaves[1]);
  rect(g, 9, 8, 3, 2, P.leaves[1]);
  rect(g, 3, 11, 10, 3, P.leaves[2]);
  rect(g, 10, 4, 2, 2, P.leaves[3]);
  rect(g, 5, 9, 2, 2, P.leaves[3]);
  return { img: c, up: 0 };
}

/** A patch of wildflowers on the lawn: walk right through it. */
function flowerPatch(g: Ctx, x: number, y: number, w: number, h: number) {
  const r = rng(x * 13 + y * 7);
  for (let k = 0; k < (w * h) / 28; k++) {
    const fx = x + 2 + Math.floor(r() * (w - 4));
    const fy = y + 3 + Math.floor(r() * (h - 5));
    rect(g, fx, fy + 1, 1, 2, P.leaves[2]);
    rect(g, fx - 1, fy - 1, 3, 2, BLOOMS()[k % 6]);
  }
}

export const CAMPUS_ART: Record<string, () => Sprite> = {
  bush,
  "garden-tree": gardenTree,
  vending,
  "dessert-case": dessertCase,
  "kitchen-range": kitchenRange,
  fridge,
  bench,
  "parasol-table": parasolTable,
  "photo-arch": photoArch,
  "photo-frame": photoFrame,
  "lamp-post": lampPost,
  "choreo-screen": choreoScreen,
  "vocal-booth": vocalBooth,
  "mixing-desk": mixingDesk,
  beanbag,
  karaoke,
  "game-setup": gameSetup,
  "clothes-rack": clothesRack,
  "costume-shelf": costumeShelf,
  "exec-desk": execDesk,
  "mgmt-desk": mgmtDesk,
  "trophy-case": trophyCase,
  armchair,
  "desk-chair": chairSprite,
  speaker,
  rack,
  mic,
  "dress-form": dressForm,
  vanity,
  gacha,
  plush,
  lightstick,
  "cafe-counter": cafeCounter,
  "cafe-table": cafeTable,
  "flower-box": flowerBox,
  spotlight,
};

// ---- on the walls -----------------------------------------------------------------------------

/** Performance Centre: a wall of dance mirrors with a barre. Two tiles wide, on the wall face. */
function mirrorWall(g: Ctx, x: number, y: number) {
  rect(g, x + 1, y + 3, 30, 11, P.steel);
  for (const mx of [2, 17]) {
    rect(g, x + mx, y + 4, 13, 9, "#dff1f8");
    rect(g, x + mx + 1, y + 5, 2, 5, "#ffffff");
    rect(g, x + mx + 5, y + 4, 1, 9, "#cbe5ef");
  }
  rect(g, x, y + 11, 32, 1, P.leg);
}

/** Sound Lab: acoustic foam panels in a wedge pattern. */
function acoustic(g: Ctx, x: number, y: number) {
  const a = shade(P.rugs[1], -0.25);
  for (let k = 0; k < 4; k++) {
    const px = x + 1 + k * 8;
    rect(g, px, y + 4, 7, 9, a);
    for (let j = 0; j < 9; j += 2) rect(g, px, y + 4 + j, 7, 1, shade(a, -0.15));
  }
}

/** The Styling Room: a mood board of swatches and sketches. */
function moodboard(g: Ctx, x: number, y: number) {
  rect(g, x + 2, y + 4, 28, 9, "#d9c6ab");
  rect(g, x + 3, y + 5, 26, 7, "#efe2cc");
  const r = rng(13);
  for (let k = 0; k < 6; k++) rect(g, x + 4 + k * 4, y + 6 + Math.floor(r() * 2), 3, 4, P.rugs[k % P.rugs.length]);
  rect(g, x + 8, y + 5, 1, 1, accent());
  rect(g, x + 20, y + 5, 1, 1, accent());
}

/** Artist Lounge: polaroids pinned to the wall, and a little neon heart. */
function polaroids(g: Ctx, x: number, y: number) {
  for (let k = 0; k < 3; k++) {
    const px = x + 2 + k * 7;
    const py = y + 5 + (k % 2);
    rect(g, px, py, 6, 7, "#ffffff");
    rect(g, px + 1, py + 1, 4, 4, P.rugs[(k * 2 + 1) % P.rugs.length]);
  }
  tinyHeart(g, x + 25, y + 6, accent());
  tinyHeart(g, x + 25, y + 9, accentHi());
}

// ---- on the floor ------------------------------------------------------------------------------

/** The lobby rug: the theme's lobby colour, with a field of little stars. With `cut`, in pixels
 * from the rug's top left, the corner from there to the right and bottom edges is left bare, and
 * the rug's border follows the notch. */
function starRug(g: Ctx, x: number, y: number, w: number, h: number, cut?: { x: number; y: number }) {
  const [c, rg] = canvas(w, h);
  rug(rg, 4, 4, w - 8, h - 8, P.lobbyRug);
  const star = shade(P.lobbyRug, 0.35);
  for (let py = 14; py < h - 12; py += 14)
    for (let px = 14 + ((py / 14) % 2) * 7; px < w - 14; px += 14) {
      rect(rg, px, py - 1, 1, 3, star);
      rect(rg, px - 1, py, 3, 1, star);
    }
  if (cut && cut.x > 12 && cut.y > 12 && cut.x < w - 4 && cut.y < h - 4) {
    // The rug's edge runs 4 px in from its box; the notch's edge does the same from the cut.
    const ex = cut.x - 4;
    const ey = cut.y - 4;
    rg.clearRect(ex, ey, w - ex, h - ey);
    const edge = shade(P.lobbyRug, -0.22);
    const hi = shade(P.lobbyRug, 0.18);
    // The rim, then the band of plain rug, then the highlight line, as on the outer edges.
    rect(rg, ex - 4, ey - 2, w - 4 - (ex - 4), 2, edge);
    rect(rg, ex - 2, ey - 2, 2, h - 4 - (ey - 2), edge);
    rect(rg, ex - 4, ey - 4, w - 6 - (ex - 4), 2, P.lobbyRug);
    rect(rg, ex - 4, ey - 4, 2, h - 6 - (ey - 4), P.lobbyRug);
    rect(rg, ex - 5, ey - 5, w - 9 - (ex - 5), 1, hi);
    rect(rg, ex - 5, ey - 5, 1, h - 9 - (ey - 5), hi);
  }
  g.drawImage(c, x, y);
}

/** The café floor: checkerboard tiles. */
function cafeFloor(g: Ctx, x: number, y: number, w: number, h: number) {
  const a = P.keys;
  const b = shade(P.rugs[0], 0.25);
  for (let j = 0; j < h; j += 8) for (let i = 0; i < w; i += 8) rect(g, x + i, y + j, 8, 8, (i + j) / 8 % 2 ? a : b);
}

/** Dreamscape: a patch of garden lawn, dotted with flowers. */
function garden(g: Ctx, x: number, y: number, w: number, h: number) {
  rect(g, x + 2, y + 2, w - 4, h - 4, P.leaves[1]);
  const r = rng(w * 7 + h);
  for (let k = 0; k < (w * h) / 40; k++) rect(g, x + 3 + Math.floor(r() * (w - 6)), y + 3 + Math.floor(r() * (h - 6)), 1, 2, P.leaves[0]);
  for (let k = 0; k < (w * h) / 160; k++) {
    const fx = x + 4 + Math.floor(r() * (w - 8));
    const fy = y + 4 + Math.floor(r() * (h - 8));
    rect(g, fx, fy, 2, 2, P.rugs[k % P.rugs.length]);
  }
}

/** Dreamscape: a low wooden stage deck, with footlights along its front edge. */
function stage(g: Ctx, x: number, y: number, w: number, h: number) {
  const deck = "#c99c6e";
  rect(g, x + 1, y + 2, w - 2, h - 6, deck);
  for (let j = y + 5; j < y + h - 4; j += 4) rect(g, x + 1, j, w - 2, 1, shade(deck, -0.14));
  rect(g, x + 1, y + 2, w - 2, 1, shade(deck, 0.18));
  // The riser, then footlights.
  rect(g, x + 1, y + h - 4, w - 2, 4, shade(deck, -0.32));
  for (let i = x + 4; i < x + w - 3; i += 6) {
    rect(g, i, y + h - 6, 3, 2, "#fff1b8");
    rect(g, i + 1, y + h - 7, 1, 1, "#ffffff");
  }
  rect(g, x + 1, y + 2, 1, h - 2, accent());
  rect(g, x + w - 2, y + 2, 1, h - 2, accent());
}

// ---- the campus's ground, one tile at a time ---------------------------------------------------

/** Lawn: soft grass with a few darker blades. */
function grassTile(g: Ctx, x: number, y: number, r: () => number) {
  const base = shade(P.leaves[1], 0.38);
  rect(g, x, y, TILE, TILE, base);
  for (let k = 0; k < 6; k++) rect(g, x + Math.floor(r() * 15), y + Math.floor(r() * 14), 1, 2, shade(base, -0.12));
  if (r() > 0.86) rect(g, x + 3 + Math.floor(r() * 9), y + 3 + Math.floor(r() * 9), 2, 2, P.rugs[Math.floor(r() * P.rugs.length)]);
}

/** Paved path: offset pearl slabs with grout lines. */
function pathTile(g: Ctx, x: number, y: number, i: number, j: number) {
  const [a, b, grout] = [P.stone[1], P.stone[0], P.stone[2]];
  rect(g, x, y, TILE, TILE, (i + j) % 3 === 0 ? b : a);
  rect(g, x, y + 7, TILE, 1, grout);
  rect(g, x, y + 15, TILE, 1, grout);
  rect(g, x + (j % 2 ? 4 : 12), y, 1, 7, grout);
  rect(g, x + (j % 2 ? 12 : 4), y + 8, 1, 7, grout);
}

/** Performance Centre: sprung maple boards, the same in every theme, as dance floors are. */
function danceTile(g: Ctx, x: number, y: number, j: number, r: () => number) {
  const tones = ["#e9cfa9", "#e3c69d", "#eed6b3"];
  for (let row = 0; row < 4; row++) {
    const py = y + row * 4;
    rect(g, x, py, TILE, 4, tones[Math.floor(r() * tones.length)]);
    rect(g, x, py + 3, TILE, 1, "#d4b386");
    rect(g, x + ((j * 4 + row) * 5) % 16, py, 1, 3, "#d4b386");
  }
}

/** Sound Lab: deep studio carpet, ribbed like acoustic felt. */
function studioTile(g: Ctx, x: number, y: number) {
  const base = shade(P.carpet, -0.28);
  rect(g, x, y, TILE, TILE, base);
  g.fillStyle = shade(base, -0.08);
  for (let k = 1; k < TILE; k += 3) g.fillRect(x + k, y, 1, TILE);
}

/** The Styling Room: pearl and blush salon tiles. */
function salonTile(g: Ctx, x: number, y: number, i: number, j: number) {
  const a = P.wallFace;
  const b = shade(P.rugs[3], 0.32);
  for (let v = 0; v < 2; v++) for (let u = 0; u < 2; u++) rect(g, x + u * 8, y + v * 8, 8, 8, (u + v + i + j) % 2 ? a : b);
}

/** Artist Lounge: plush carpet, in the theme's lobby colour, softened. */
function loungeTile(g: Ctx, x: number, y: number, i: number, j: number, r: () => number) {
  const base = shade(P.lobbyRug, 0.42);
  rect(g, x, y, TILE, TILE, base);
  for (let k = 0; k < 5; k++) rect(g, x + Math.floor(r() * 15), y + Math.floor(r() * 15), 1, 1, shade(base, -0.06));
  if ((i + j) % 4 === 0) {
    rect(g, x + 7, y + 6, 1, 3, shade(base, 0.25));
    rect(g, x + 6, y + 7, 3, 1, shade(base, 0.25));
  }
}

/** Starship Lobby: polished marble in big squares, with a faint vein. */
function lobbyTile(g: Ctx, x: number, y: number, i: number, j: number, r: () => number) {
  const base = (i + j) % 2 ? P.stone[1] : shade(P.stone[1], -0.03);
  rect(g, x, y, TILE, TILE, base);
  rect(g, x, y, TILE, 1, shade(base, 0.06));
  rect(g, x, y + 15, TILE, 1, shade(base, -0.1));
  rect(g, x + 15, y, 1, TILE, shade(base, -0.1));
  if (r() > 0.6) {
    const vx = Math.floor(r() * 10) + 2;
    for (let k = 0; k < 6; k++) rect(g, x + vx + k, y + 3 + Math.floor(k * 1.5), 1, 1, shade(base, -0.06));
  }
}

/** Comeback Café: a checkerboard floor. */
function cafeTile(g: Ctx, x: number, y: number, i: number, j: number) {
  const a = P.keys;
  const b = shade(P.rugs[0], 0.25);
  for (let v = 0; v < 2; v++) for (let u = 0; u < 2; u++) rect(g, x + u * 8, y + v * 8, 8, 8, (u + v) % 2 ? a : b);
  void i;
  void j;
}

/** A building's corridor: a soft runner carpet, flecked. */
function corridorTile(g: Ctx, x: number, y: number, i: number, j: number) {
  const base = P.carpet;
  rect(g, x, y, TILE, TILE, base);
  rect(g, x + ((i * 5 + j * 3) % 13) + 1, y + ((i * 3 + j * 7) % 13) + 1, 1, 1, shade(base, -0.08));
  rect(g, x + ((i * 11 + j * 5) % 13) + 1, y + ((i * 7 + j * 11) % 13) + 1, 1, 1, shade(base, 0.3));
}

/** Dreamscape: the roof terrace's timber decking. */
function deckTile(g: Ctx, x: number, y: number, i: number) {
  const tones = ["#d8b892", "#d1b08a", "#dcbf9a"];
  for (let k = 0; k < 4; k++) {
    rect(g, x + k * 4, y, 4, TILE, tones[(i + k) % 3]);
    rect(g, x + k * 4 + 3, y, 1, TILE, "#b8946c");
  }
  rect(g, x, y + ((i * 7) % 16), TILE, 1, "#c4a07a");
}

/** Draws one of the campus's own tiles (CT in campus/layout.ts). Says whether it drew it. */
export function campusTile(g: Ctx, t: number, x: number, y: number, i: number, j: number, r: () => number): boolean {
  if (t === 5) grassTile(g, x, y, r);
  else if (t === 6) pathTile(g, x, y, i, j);
  else if (t === 7) danceTile(g, x, y, j, r);
  else if (t === 8) studioTile(g, x, y);
  else if (t === 9) salonTile(g, x, y, i, j);
  else if (t === 10) loungeTile(g, x, y, i, j, r);
  else if (t === 11) lobbyTile(g, x, y, i, j, r);
  else if (t === 12) cafeTile(g, x, y, i, j);
  else if (t === 13) corridorTile(g, x, y, i, j);
  else if (t === 14) deckTile(g, x, y, i);
  else return false;
  return true;
}

/** Draws the campus's floors and wall pieces. Says whether it drew `kind`, so the office skips it. */
export function campusFloor(g: Ctx, kind: string, x: number, y: number, w: number, h: number, cut?: { x: number; y: number }): boolean {
  if (kind === "mirror-wall") mirrorWall(g, x, y);
  else if (kind === "acoustic") acoustic(g, x, y);
  else if (kind === "moodboard") moodboard(g, x, y);
  else if (kind === "polaroids") polaroids(g, x, y);
  else if (kind === "rug-star") starRug(g, x, y, w, h, cut);
  else if (kind === "cafe-floor") cafeFloor(g, x, y, w, h);
  else if (kind === "garden") garden(g, x, y, w, h);
  else if (kind === "stage") stage(g, x, y, w, h);
  else if (kind === "logo-floor") logoFloor(g, x, y, w, h);
  else if (kind === "tape-marks") tapeMarks(g, x, y, w, h);
  else if (kind === "menu-board") menuBoard(g, x, y);
  else if (kind === "kitchen-floor") kitchenFloor(g, x, y, w, h);
  else if (kind === "flower-bed") flowerBed(g, x, y, w, h);
  else if (kind === "flower-patch") flowerPatch(g, x, y, w, h);
  else return false;
  return true;
}

// ---- the sky and soft light (P3) --------------------------------------------------------------

/** The theme's sky colours. Every theme palette has them (setTheme copies them onto P); before a
 * theme is picked they fall back to the void. */
function skyColours(): SkyColours {
  const q = P as typeof P & Partial<SkyColours>;
  return {
    sky: q.sky ?? P.void,
    skyHi: q.skyHi ?? shade(P.void, 0.15),
    star: q.star ?? "#ffffff",
    moon: q.moon ?? "#fff6dc",
  };
}

/** `#rrggbb` or `rgb(…)` as [r, g, b]. */
function rgbOf(col: string): [number, number, number] {
  const m = col.match(/^rgb\((\d+),(\d+),(\d+)\)$/);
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

/** A fixed hash of a cell and a channel, in [0, 1): the same stars every time, at every size. */
function hash01(x: number, y: number, k: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(k + 1, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Stars sit one to a cell at most, CELL × CELL art pixels, so they keep their places from the
 * top-left corner when the window is resized. */
const CELL = 12;
const MOON_R = 6;

type Star = { x: number; y: number; big: boolean; silver: boolean; group: number; bg: string };

/** Everything that depends on the theme and the size but not the twinkle: the bands and the stars. */
type SkyPlan = {
  w: number;
  h: number;
  bands: { y: number; h: number; col: string }[];
  stars: Star[];
  mx: number;
  my: number;
  ink: StarInk;
};

/** The star colours, worked out once per plan rather than once per star. */
type StarInk = Record<"main" | "silver", { dot: string; bright: string; dim: string; arm: string; armBright: string }>;

function starInk(star: string): StarInk {
  const one = (col: string) => ({
    dot: col,
    bright: shade(col, 0.5),
    dim: rgba(col, 0.4),
    arm: rgba(col, 0.32),
    armBright: rgba(col, 0.6),
  });
  return { main: one(star), silver: one(shade(star, 0.55)) };
}

function planSky(w: number, h: number, moonX?: number, moonY?: number): SkyPlan {
  const S = skyColours();
  // A stepped gradient: a band every 14 art pixels or so, between 4 and 12 bands.
  const n = Math.max(2, Math.min(12, Math.round(h / 14)));
  const [r, g, b] = rgbOf(S.sky);
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  const bands: SkyPlan["bands"] = [];
  for (let i = 0; i < n; i++) {
    const y0 = Math.round((h * i) / n);
    const y1 = Math.round((h * (i + 1)) / n);
    // A light sky is lifted a little through the middle, so two far-apart hues (EUPHORIA's blue and
    // cream) don't pass through grey; a dark one stays dark.
    const t = i / (n - 1);
    const lift = lum > 0.4 ? 0.1 * Math.sin(Math.PI * t) : 0;
    bands.push({ y: y0, h: y1 - y0, col: shade(mix(S.sky, S.skyHi, t), lift) });
  }
  const bandAt = (y: number) => bands.find((b) => y < b.y + b.h) ?? bands[n - 1];
  // The crescent near the top-right corner.
  // The crescent: where the caller puts it, or else near the top-right corner.
  const mx = moonX ?? (w >= 64 ? w - 24 : Math.round(w * 0.7));
  const my = moonY ?? Math.min(16, Math.max(MOON_R + 2, Math.round(h * 0.15)));
  // Darker skies show more stars: MIDNIGHT and PINK VENOM the most, EUPHORIA and DREAM the fewest.
  // PINK VENOM's sky is nearly as dark as MIDNIGHT's, but MIDNIGHT keeps the densest field.
  const density = Math.max(0.14, Math.min(0.6, 0.62 - lum * 0.8)) * (currentTheme() === "pink-venom" ? 0.6 : 1);
  const stars: Star[] = [];
  for (let cy = 0; cy * CELL < h; cy++)
    for (let cx = 0; cx * CELL < w; cx++) {
      const x = cx * CELL + 1 + Math.floor(hash01(cx, cy, 1) * (CELL - 2));
      const y = cy * CELL + 1 + Math.floor(hash01(cx, cy, 2) * (CELL - 2));
      if (x > w - 2 || y > h - 2) continue;
      // Thinning toward the horizon, and none round the moon.
      const fall = 1 - 0.75 * (y / h);
      if (hash01(cx, cy, 0) > density * fall) continue;
      if (Math.abs(x - mx) <= MOON_R + 5 && Math.abs(y - my) <= MOON_R + 5) continue;
      // A twinkling star keeps clear of a band edge and the checker row above the next band, so
      // repainting it repaints one flat colour.
      const t = hash01(cx, cy, 4);
      let group = t < 0.12 ? 1 : t < 0.24 ? 2 : t < 0.36 ? 3 : 0;
      const band = bandAt(y);
      if (group && (y - 1 < band.y || y + 1 >= band.y + band.h - 1)) group = 0;
      stars.push({ x, y, big: hash01(cx, cy, 3) < 0.16, silver: hash01(cx, cy, 5) < 0.3, group, bg: band.col });
    }
  return { w, h, bands, stars, mx, my, ink: starInk(S.star) };
}

/** A star: a 1-px dot, or for a big one a dot with four soft 1-px arms (3 × 3 at most). */
function drawStar(g: Ctx, ink: StarInk, s: Star, mode: "normal" | "bright" | "dim") {
  const k = s.silver ? ink.silver : ink.main;
  if (mode === "dim") {
    rect(g, s.x, s.y, 1, 1, k.dim);
    return;
  }
  rect(g, s.x, s.y, 1, 1, mode === "bright" ? k.bright : k.dot);
  if (mode === "bright" || s.big) {
    const a = mode === "bright" ? k.armBright : k.arm;
    rect(g, s.x - 1, s.y, 1, 1, a);
    rect(g, s.x + 1, s.y, 1, 1, a);
    rect(g, s.x, s.y - 1, 1, 1, a);
    rect(g, s.x, s.y + 1, 1, 1, a);
  }
}

/** The crescent moon: a disc with a second disc taken out of its upper right, and a faint
 * one-band halo round it. */
function drawMoon(g: Ctx, cx: number, cy: number) {
  const S = skyColours();
  const halo = rgba(S.moon, 0.1);
  const R = MOON_R;
  for (let y = -R - 3; y <= R + 3; y++)
    for (let x = -R - 3; x <= R + 3; x++) {
      const d = Math.hypot(x + 0.5, y + 0.5);
      const bite = Math.hypot(x + 0.5 - 3, y + 0.5 + 2);
      if (d <= R && bite > R - 0.5) rect(g, cx + x, cy + y, 1, 1, bite <= R + 0.8 ? shade(S.moon, -0.06) : S.moon);
      else if (d <= R + 3 && d > R) rect(g, cx + x, cy + y, 1, 1, halo);
    }
}

/** Phase 0: the bands (with a one-row checker where they meet), the moon and every star at rest. */
function paintSky(p: SkyPlan): HTMLCanvasElement {
  const [c, g] = canvas(p.w, p.h);
  for (const b of p.bands) rect(g, 0, b.y, p.w, b.h, b.col);
  for (let i = 1; i < p.bands.length; i++) {
    const { y, col } = p.bands[i];
    g.fillStyle = col;
    for (let x = i & 1; x < p.w; x += 2) g.fillRect(x, y - 1, 1, 1);
  }
  drawMoon(g, p.mx, p.my);
  for (const s of p.stars) drawStar(g, p.ink, s, "normal");
  return c;
}

/** Phases 1–3: phase 0, with one group of twinkling stars brighter and another dimmer. */
function twinkle(p: SkyPlan, still: HTMLCanvasElement, phase: number): HTMLCanvasElement {
  const [c, g] = canvas(p.w, p.h);
  g.drawImage(still, 0, 0);
  const dimGroup = (phase % 3) + 1; // 1 brightens 1 and dims 2; 2 brightens 2, dims 3; 3: 3 and 1
  for (const s of p.stars) {
    if (s.group !== phase && s.group !== dimGroup) continue;
    rect(g, s.x - 1, s.y - 1, 3, 3, s.bg);
    drawStar(g, p.ink, s, s.group === phase ? "bright" : "dim");
  }
  return c;
}

// One size at a time: four frames at most, dropped when the theme or the size changes.
// The cache's identity, compared field by field so a cache hit allocates nothing.
let skyTheme: string | null | undefined;
let skyW = 0;
let skyH = 0;
let skyMoonX: number | undefined;
let skyMoonY: number | undefined;
let skyPlan: SkyPlan | null = null;
let skyFrames: HTMLCanvasElement[] = [];

/**
 * The sky behind the campus, `w` × `h` art pixels: a banded gradient from the palette's `sky` at
 * the top to `skyHi` at the bottom, a fixed field of 1–2 px stars and a crescent moon near the top
 * right, or centred on (`moonX`, `moonY`) art px when given. `phase` 0–3 picks a twinkle frame; 0 is
 * the still frame (Reduce Motion). Cached per theme, size, moon position and phase.
 */
export function skyArt(w: number, h: number, phase: number, moonX?: number, moonY?: number): HTMLCanvasElement {
  w = Math.max(1, Math.round(w));
  h = Math.max(1, Math.round(h));
  const mx = moonX === undefined ? undefined : Math.round(moonX);
  const my = moonY === undefined ? undefined : Math.round(moonY);
  const theme = currentTheme();
  if (!skyPlan || theme !== skyTheme || w !== skyW || h !== skyH || mx !== skyMoonX || my !== skyMoonY) {
    skyTheme = theme;
    skyW = w;
    skyH = h;
    skyMoonX = mx;
    skyMoonY = my;
    skyPlan = planSky(w, h, mx, my);
    skyFrames = [];
  }
  const ph = (((Math.floor(phase) || 0) % 4) + 4) % 4;
  if (!skyFrames[0]) skyFrames[0] = paintSky(skyPlan);
  if (!skyFrames[ph]) skyFrames[ph] = twinkle(skyPlan, skyFrames[0], ph);
  return skyFrames[ph];
}

/** Warm lamplight tinted by the theme's lamp shade. */
const lampLight = () => mix("#ffc96a", P.lampShade[0], 0.12);

/** Stepped elliptical bands, from `alphas[0]` in the middle out to the last at the rim. */
function glow(w: number, h: number, col: string, alphas: number[], rims: number[]): HTMLCanvasElement {
  const [c, g] = canvas(w, h);
  const fills = alphas.map((a) => rgba(col, a));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = (x + 0.5 - w / 2) / (w / 2);
      const dy = (y + 0.5 - h / 2) / (h / 2);
      const d = Math.sqrt(dx * dx + dy * dy);
      const k = rims.findIndex((r) => d <= r);
      if (k >= 0) rect(g, x, y, 1, 1, fills[k]);
    }
  return c;
}

/** A pool of lamplight on the ground under a lamp post, 48 × 32 (3 × 2 tiles): three translucent
 * bands, about 30%, 18% and 9%. Centre it under the lamp's head. */
export function lampGlow(): HTMLCanvasElement {
  return cached("lamp-glow", () => glow(3 * TILE, 2 * TILE, lampLight(), [0.3, 0.18, 0.09], [0.4, 0.7, 1]));
}

/** A tiny halo round a string-light bulb, 7 × 7: two bands. Centre it on the bulb. */
export function bulbGlow(): HTMLCanvasElement {
  return cached("bulb-glow", () => glow(7, 7, shade(lampLight(), 0.2), [0.42, 0.16], [0.55, 1]));
}

export { TILE };

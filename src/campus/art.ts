// The campus's own pixel art: department furniture, the lobby, the café and the garden stage. Drawn
// in code at 16 px per tile like the rest of the office, in the current theme's colours (P), so it
// repaints with the theme. All original designs.

import { type Sprite, P, TILE, canvas, chairSprite, leaves, rect, rng, rug, shade, tinyHeart } from "../office/art";
import { pixelText, textWidth } from "./font";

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
  const [c, g] = canvas(32, 40);
  rect(g, 0, 0, 32, 40, P.steel);
  rect(g, 2, 2, 28, 34, shade(P.wallFace, -0.04));
  rect(g, 2, 2, 28, 1, "#ffffff");
  rect(g, 2, 18, 28, 1, P.steel);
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
  rect(g, 0, 36, 32, 4, shade(P.steel, -0.25));
  // A pane of glass, catching the light.
  g.fillStyle = "rgba(255,255,255,0.35)";
  for (let k = 0; k < 6; k++) g.fillRect(20 + k, 4 + k * 2, 1, 2);
  return { img: c, up: 24 };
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

export const CAMPUS_ART: Record<string, () => Sprite> = {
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
  else return false;
  return true;
}

export { TILE };

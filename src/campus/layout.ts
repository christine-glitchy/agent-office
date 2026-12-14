// The IDOLVERSE campus as a tile map: buildings on a lawn, joined by paved paths.
//
//   ┌ PERFORMANCE ┐  ┌ SOUND LAB ┐  ┌ STYLING ┐     department buildings, doors facing down
//   ═══════════════════ main path ═════════════
//   ┌ CAFÉ ┐  ┌ STARSHIP LOBBY ┐  ┌ LOUNGE ┐         doors facing up; the lobby has four
//   ═══════════════════ plaza ═════════════════
//   ░░░░░░░░░░░░░ DREAMSCAPE terrace ░░░░░░░░░░
//
// Each department is a building, and every repo or folder in that department is a studio in it: a
// room with a desk per agent plus a free one, off a corridor that runs from the building's door.
// Each building also has a space of its own, like the Sound Lab's vocal booths, and a plot for a
// new studio. Buildings are as long as their studios need; every room is built like the office's
// side rooms, whose desks, doors and paths layout.test.ts checks.

import type { Room } from "../api";
import { type Layout, PITCH, type Prop, type RoomBox, T } from "../office/layout";
import { DEPTS, type Dept, deptDef } from "./departments";

/** The campus's own floors and walls, after the office's five tile kinds. */
export const CT = {
  GRASS: 5,
  PATH: 6,
  DANCE: 7,
  STUDIO: 8,
  SALON: 9,
  LOUNGE: 10,
  LOBBY: 11,
  CAFE: 12,
  CORRIDOR: 13,
  DECK: 14,
} as const;

/** Which building a tile belongs to, so each can wear its own walls. */
export const ZONE = { OUTSIDE: 0, LOBBY: 1, performance: 2, sound: 3, styling: 4, lounge: 5, CAFE: 6, DREAMSCAPE: 7 } as const;

const FLOOR: Record<Dept, number> = { performance: CT.DANCE, sound: CT.STUDIO, styling: CT.SALON, lounge: CT.LOUNGE };

/** Each building's own space, at the far end from its door. */
export const AMENITY: Record<Dept, { name: string; h: number }> = {
  performance: { name: "REHEARSAL ROOM", h: 7 },
  sound: { name: "VOCAL BOOTHS", h: 6 },
  styling: { name: "COSTUME STORAGE", h: 6 },
  lounge: { name: "KARAOKE & GAMES", h: 7 },
};

/** Desks across a studio. */
const COLS = 3;
/** A department building's width: its wall and a two-tile corridor, then rooms three desks wide
 * (thirteen tiles from wall to wall, the office's side rooms' width), and its far wall. */
const BW = 3 + (COLS - 1) * PITCH + 5 + 1;
const GAP = 4;
const MARGIN = 2;
const PATH_H = 3;
const TERRACE_H = 7;
const LOBBY_W = 25;
const LOBBY_H = 15;
const CAFE_W = 15;
const CAFE_H = 14;
/** The lobby's side doors, from its top wall: the café's and the lounge's doors line up with them. */
const SIDE_DOOR = 9;

export const vacantId = (d: Dept) => `vacant:${d}`;

type Place = (kind: string, x: number, y: number, w?: number, h?: number, blocks?: boolean) => void;

/** A studio's own touches, around its desks: something on the wall, one piece in each right-hand
 * corner. Desks fill the rest; the gaps between them stay clear for walking up to them. */
const STUDIO: Record<Dept, { wall: string; top: string; bottom: string }> = {
  performance: { wall: "mirror-wall", top: "speaker", bottom: "plant-small" },
  sound: { wall: "acoustic", top: "rack", bottom: "mic" },
  styling: { wall: "moodboard", top: "dress-form", bottom: "vanity" },
  lounge: { wall: "polaroids", top: "gacha", bottom: "plush" },
};

/** Each building's own space, in tiles from the room's top left corner. The room's door is on its
 * left wall at rows 3 and 4, so the two columns inside it stay clear there. */
const FURNISH: Record<Dept, (at: Place, last: number) => void> = {
  // The rehearsal room: a wall of mirrors, speakers either end, tape marks and the playback screen.
  performance: (at, last) => {
    for (const x of [3, 5, 7, 9]) at("mirror-wall", x, 0, 2, 1, false);
    at("tape-marks", 3, 2, 8, last - 2, false);
    at("speaker", 1, 1);
    at("speaker", 12, 1);
    at("choreo-screen", 11, last, 2);
  },
  // Vocal booths along the back, the mixing desk in front of them, a rack and a spare mic.
  sound: (at, last) => {
    for (const x of [3, 5]) at("acoustic", x, 0, 2, 1, false);
    at("rack", 1, 1);
    at("vocal-booth", 7, 1, 2);
    at("vocal-booth", 10, 1, 2);
    at("mixing-desk", 4, last, 3);
    at("mic", 12, last);
  },
  // Costume storage: rails of outfits, a shelf of boxes, a dress form and a makeup station.
  styling: (at, last) => {
    for (const x of [3, 9]) at("moodboard", x, 0, 2, 1, false);
    at("clothes-rack", 3, 1, 2);
    at("clothes-rack", 6, 1, 2);
    at("dress-form", 9, 1);
    at("costume-shelf", 11, 1, 2);
    at("vanity", 12, last);
    at("desk-chair", 11, last, 1, 1, false);
  },
  // Karaoke on one side, games on the other, beanbags in front of each, a sofa and a table to work at.
  lounge: (at, last) => {
    for (const x of [3, 9]) at("polaroids", x, 0, 2, 1, false);
    at("karaoke", 3, 1, 2);
    at("mic", 5, 1);
    at("beanbag", 3, 3);
    at("beanbag", 4, 3);
    at("game-setup", 9, 1, 2);
    at("beanbag", 9, 3);
    at("beanbag", 10, 3);
    at("bookcase", 12, 1);
    at("sofa", 5, last, 3);
    at("table", 11, last, 2);
  },
};

interface Piece {
  kind: "studio" | "vacant" | "amenity";
  room?: Room;
  desks: number;
  h: number;
}

function studioHeight(desks: number) {
  const rows = Math.max(1, Math.ceil(desks / COLS));
  return (rows - 1) * PITCH + 6;
}

/** A department building's rooms, from its door to its far end. */
function piecesFor(d: Dept, rooms: Room[], counts: Map<string, number>): Piece[] {
  const out: Piece[] = rooms.map((room) => {
    const desks = (counts.get(room.id) ?? 0) + 1;
    return { kind: "studio", room, desks, h: studioHeight(desks) };
  });
  out.push({ kind: "vacant", desks: 0, h: 6 });
  out.push({ kind: "amenity", desks: 0, h: AMENITY[d].h });
  return out;
}

const heightOf = (pieces: Piece[]) => pieces.reduce((a, p) => a + p.h - 1, 0) + 1;

/** A number from 0 to 1 that's the same for a tile every time, so the garden doesn't move. */
const hash = (i: number, j: number, salt = 0) => {
  let h = (i * 374761393 + j * 668265263 + salt * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Lamp posts along both edges of each path, then trees, shrubs and wildflowers across the lawn.
 * Everything that blocks stands on lawn with lawn all round it, so no path or doorway is ever
 * narrowed and you can walk round all of it. `paths` are the top rows of the three-row paths. */
function outdoorsProps(tiles: Uint8Array, W: number, H: number, paths: number[]): Prop[] {
  const out: Prop[] = [];
  const taken = new Uint8Array(W * H);
  const grass = (i: number, j: number) => i >= 0 && j >= 0 && i < W && j < H && tiles[j * W + i] === CT.GRASS && !taken[j * W + i];
  const clear = (x0: number, y0: number, x1: number, y1: number) => {
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) if (!grass(i, j)) return false;
    return true;
  };
  const take = (x0: number, y0: number, x1: number, y1: number) => {
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) if (i >= 0 && j >= 0 && i < W && j < H) taken[j * W + i] = 1;
  };
  // Lamps: on the lawn just off each path, every six tiles or more.
  for (const yp of paths)
    for (const [row, away] of [[yp - 1, -1], [yp + PATH_H, 1]] as const) {
      let last = -99;
      for (let i = 3; i < W - 3; i++) {
        if (i - last < 6) continue;
        const ok = clear(i - 1, Math.min(row, row + away), i + 1, Math.max(row, row + away));
        if (!ok) continue;
        out.push({ kind: "lamp-post", x: i, y: row, w: 1, h: 1, blocks: true });
        take(i - 1, row - 1, i + 1, row + 1);
        last = i;
      }
    }
  // Greenery, in an order that looks scattered but is the same every time.
  const spots: [number, number][] = [];
  for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) spots.push([i, j]);
  spots.sort((a, b) => hash(a[0], a[1]) - hash(b[0], b[1]));
  // Trees first, as they need the most room, then shrubs in the gaps, then a few wildflowers.
  for (const [i, j] of spots) {
    if (hash(i, j, 1) > 0.5 || !clear(i - 2, j - 2, i + 3, j + 1)) continue;
    out.push({ kind: "garden-tree", x: i, y: j, w: 2, h: 1, blocks: true });
    take(i - 2, j - 2, i + 3, j + 1);
  }
  for (const [i, j] of spots) {
    if (hash(i, j, 2) > 0.35 || !clear(i - 1, j - 1, i + 1, j + 1)) continue;
    out.push({ kind: "bush", x: i, y: j, w: 1, h: 1, blocks: true });
    // Room between shrubs, so they never line up into a hedge.
    take(i - 3, j - 3, i + 3, j + 3);
  }
  for (const [i, j] of spots) {
    if (hash(i, j, 3) > 0.12 || !clear(i - 1, j, i + 2, j)) continue;
    out.push({ kind: "flower-patch", x: i, y: j, w: 2, h: 1, blocks: false });
    take(i - 1, j - 1, i + 2, j + 1);
  }
  // Flowers under everything else: floor drawings go first.
  return [...out.filter((p) => !p.blocks), ...out.filter((p) => p.blocks)];
}

export function campusLayout(rooms: Room[], counts: Map<string, number>, depts: Map<string, Dept>): Layout {
  const byDept = new Map<Dept, Room[]>(DEPTS.map((d) => [d.id, []]));
  for (const r of rooms) byDept.get(depts.get(r.id) ?? "performance")!.push(r);
  const pieces = new Map<Dept, Piece[]>(DEPTS.map((d) => [d.id, piecesFor(d.id, byDept.get(d.id)!, counts)]));

  const top: Dept[] = ["performance", "sound", "styling"];
  const topH = Math.max(...top.map((d) => heightOf(pieces.get(d)!)));
  const loungeH = heightOf(pieces.get("lounge")!);
  const midH = Math.max(LOBBY_H, CAFE_H, loungeH);
  const topW = top.length * BW + (top.length - 1) * GAP;
  const midW = CAFE_W + LOBBY_W + BW + 2 * GAP;
  const W = 1 + MARGIN + Math.max(topW, midW) + MARGIN + 1;

  const yTop = 1 + MARGIN;
  const yPath = yTop + topH;
  const yMid = yPath + PATH_H;
  const yPlaza = yMid + midH;
  const yDeck = yPlaza + PATH_H;
  const H = yDeck + TERRACE_H + 1 + 1;

  const tiles = new Uint8Array(W * H);
  const zones = new Uint8Array(W * H);
  const fill = (x0: number, y0: number, x1: number, y1: number, t: number, z?: number) => {
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++)
        if (x >= 0 && x < W && y >= 0 && y < H) {
          tiles[y * W + x] = t;
          if (z !== undefined) zones[y * W + x] = z;
        }
  };
  const box = (x0: number, y0: number, x1: number, y1: number, floor: number, z: number) => {
    fill(x0, y0, x1, y1, T.WALL, z);
    fill(x0 + 1, y0 + 1, x1 - 1, y1 - 1, floor, z);
  };

  // The lawn, inside a hedge, with the paths across it and the terrace along the bottom.
  fill(0, 0, W - 1, H - 1, CT.GRASS, ZONE.OUTSIDE);
  fill(0, 0, W - 1, 0, T.WALL);
  fill(0, H - 1, W - 1, H - 1, T.WALL);
  fill(0, 0, 0, H - 1, T.WALL);
  fill(W - 1, 0, W - 1, H - 1, T.WALL);
  fill(2, yPath, W - 3, yPath + PATH_H - 1, CT.PATH);
  fill(2, yPlaza, W - 3, yPlaza + PATH_H - 1, CT.PATH);
  fill(2, yDeck, W - 3, yDeck + TERRACE_H - 1, CT.DECK, ZONE.DREAMSCAPE);
  const signs: NonNullable<Layout["signs"]> = [];
  const lights: NonNullable<Layout["lights"]> = [];
  const terrace: Prop[] = [];
  {
    // The Dreamscape, out from the plaza: a stage in the middle, a photo zone either side, tables
    // under parasols, flower beds at each end, and lamp posts strung with lights along the back.
    const tc = Math.floor(W / 2);
    const [tx0, tx1] = [2, W - 3];
    const y = yDeck;
    const at = (kind: string, x: number, dy: number, w = 1, h = 1, blocks = true) => {
      if (x >= tx0 && x + w - 1 <= tx1) terrace.push({ kind, x, y: y + dy, w, h, blocks });
    };
    at("stage", tc - 4, 1, 8, 3, false);
    at("spotlight", tc - 6, 1);
    at("spotlight", tc + 5, 1);
    at("speaker", tc - 6, 3);
    at("speaker", tc + 5, 3);
    for (const x of [tc - 5, tc - 2, tc + 1, tc + 4]) at("bench", x, 5, 2);
    // Pose under the arch (walk right through it) or inside the frame.
    at("photo-arch", tc - 13, 3, 3, 1, false);
    at("standee", tc - 13, 3);
    at("standee", tc - 11, 3);
    at("photo-frame", tc + 10, 3, 2);
    at("flower-box", tc + 9, 3);
    at("flower-box", tc + 12, 3);
    for (const m of [-1, 1]) {
      for (const d of [16, 20, 24]) at("parasol-table", tc + m * d, 2);
      for (const d of [18, 22]) at("parasol-table", tc + m * d, 5);
    }
    at("flower-bed", tx0 + 1, 1, 5, 2);
    at("flower-bed", tx0 + 1, 4, 5, 2);
    at("flower-bed", tx1 - 5, 1, 5, 2);
    at("flower-bed", tx1 - 5, 4, 5, 2);
    const posts = [-31, -24, -16, -8, 8, 16, 24, 31].map((d) => tc + d).filter((x) => x >= tx0 && x <= tx1);
    for (const x of posts) at("lamp-post", x, 0);
    for (let k = 1; k < posts.length; k++) lights.push({ x0: posts[k - 1], x1: posts[k], y });
    signs.push({ x: tc, y: y + 0.15, text: "DREAMSCAPE" });
  }

  const out: RoomBox[] = [];
  const props: Prop[] = [];
  const amenities: { dept: Dept; x0: number; y0: number; x1: number; y1: number }[] = [];

  /** A department building at x0, its door on the side facing the path. */
  const building = (d: Dept, x0: number, door: "top" | "bottom", y0: number) => {
    const list = pieces.get(d)!;
    const h = heightOf(list);
    const yb0 = door === "bottom" ? y0 - h : y0;
    const yb1 = yb0 + h - 1;
    const z = ZONE[d];
    box(x0, yb0, x0 + BW - 1, yb1, CT.CORRIDOR, z);
    // From the door to the far end: on a building whose door is at the bottom, that's upward.
    const ordered = door === "bottom" ? [...list].reverse() : list;
    let y = yb0;
    const rx0 = x0 + 3;
    const rx1 = x0 + BW - 1;
    for (const p of ordered) {
      const ry0 = y;
      const ry1 = y + p.h - 1;
      box(rx0, ry0, rx1, ry1, FLOOR[d], z);
      // Its door opens onto the corridor, at the same height in every room.
      fill(rx0, ry0 + 3, rx0, ry0 + 4, T.DOOR, z);
      const at: Place = (kind, x, y, w = 1, h = 1, blocks = true) => props.push({ kind, x: rx0 + x, y: ry0 + y, w, h, blocks });
      if (p.kind === "amenity") {
        FURNISH[d](at, p.h - 2);
        amenities.push({ dept: d, x0: rx0, y0: ry0, x1: rx1, y1: ry1 });
        signs.push({ x: (rx0 + rx1 + 1) / 2, y: ry0 + 0.25, text: AMENITY[d].name });
      } else if (p.kind === "vacant") {
        const room: Room = { id: vacantId(d), name: "+ New studio", original: "+ New studio", path: "", kind: "folder", color: null, areas: [] };
        out.push({ room, side: "right", vacant: true, x0: rx0, x1: rx1, y0: ry0, y1: ry1, slots: [], rug: 0, sign: { x: (rx0 + rx1 + 1) / 2, y: (ry0 + ry1) / 2 - 0.1, align: "center" } });
        props.push({ kind: "plot", x: rx0 + 1, y: ry0 + 1, w: rx1 - rx0 - 1, h: ry1 - ry0 - 1 });
      } else {
        const rows = Math.max(1, Math.ceil(p.desks / COLS));
        const slots = [];
        for (let k = 0; k < COLS * rows; k++) slots.push({ x: rx0 + 2 + (k % COLS) * PITCH, y: ry0 + 2 + Math.floor(k / COLS) * PITCH });
        out.push({ room: p.room!, side: "right", x0: rx0, x1: rx1, y0: ry0, y1: ry1, slots, rug: out.length % 8, sign: { x: rx0 + 1.3, y: ry0 + 0.25, align: "left" } });
        const look = STUDIO[d];
        at(look.wall, 8, 0, 2, 1, false);
        at(look.top, rx1 - rx0 - 1, 1);
        at(look.bottom, rx1 - rx0 - 1, ry1 - ry0 - 1);
      }
      y = ry1;
    }
    // The front door, at the end of the corridor, and the building's name over it.
    const dy = door === "bottom" ? yb1 : yb0;
    fill(x0 + 1, dy, x0 + 2, dy, T.DOOR, z);
    signs.push({ x: x0 + BW / 2, y: dy + (door === "bottom" ? -0.15 : 0.1), text: deptDef(d).name.toUpperCase() });
  };

  // Top row: the department buildings stand on the main path, doors down.
  let x = Math.floor((W - topW) / 2);
  for (const d of top) {
    building(d, x, "bottom", yPath);
    x += BW + GAP;
  }

  // Middle row: the café, the lobby and the Artist Lounge hang below the main path, doors up.
  x = Math.floor((W - midW) / 2);
  const cx0 = x;
  box(cx0, yMid, cx0 + CAFE_W - 1, yMid + CAFE_H - 1, CT.CAFE, ZONE.CAFE);
  fill(cx0 + CAFE_W - 5, yMid, cx0 + CAFE_W - 4, yMid, T.DOOR, ZONE.CAFE);
  // Its side door, facing the lobby's.
  fill(cx0 + CAFE_W - 1, yMid + SIDE_DOOR, cx0 + CAFE_W - 1, yMid + SIDE_DOOR + 1, T.DOOR, ZONE.CAFE);
  signs.push({ x: cx0 + CAFE_W / 2, y: yMid + 0.1, text: "COMEBACK CAFÉ" });
  const standees: NonNullable<Layout["standees"]> = [];
  {
    const at = (kind: string, x: number, y: number, w = 1, h = 1, blocks = true) => props.push({ kind, x: cx0 + x, y: yMid + y, w, h, blocks });
    // The kitchen, behind the counter: its own tiled floor, the range, the fridge, the menu.
    at("kitchen-floor", 1, 1, 6, 3, false);
    at("menu-board", 4, 0, 2, 1, false);
    at("kitchen-range", 1, 1, 2);
    at("fridge", 3, 1);
    at("plant-small", 6, 1);
    // The counter, with the coffee machine and the dessert case; staff slip through at the end.
    at("cafe-counter", 1, 4, 3);
    at("dessert-case", 4, 4, 2);
    // Vending machines by the door from the main path.
    at("vending", 12, 1);
    at("vending", 13, 1);
    // Dining tables, clear of the way between the two doors.
    for (const [x, y] of [[2, 7], [5, 7], [8, 7], [2, 10], [5, 10], [8, 10]]) at("cafe-table", x, y);
    // The fan corner: life-size standees of you and your chief of staff, with plush and a lightstick.
    at("standee", 11, 12);
    at("standee", 13, 12);
    at("plush", 12, 12);
    at("lightstick", 10, 12);
    standees.push({ x: cx0 + 11, y: yMid + 12, who: "you" }, { x: cx0 + 13, y: yMid + 12, who: "cos" });
  }

  const lx0 = cx0 + CAFE_W + GAP;
  const lx1 = lx0 + LOBBY_W - 1;
  const ly0 = yMid;
  const ly1 = yMid + LOBBY_H - 1;
  box(lx0, ly0, lx1, ly1, CT.LOBBY, ZONE.LOBBY);
  const cx = lx0 + Math.floor(LOBBY_W / 2);
  // Four ways in: from the main path, the plaza, the café and the lounge.
  fill(cx - 1, ly0, cx, ly0, T.DOOR, ZONE.LOBBY);
  fill(cx - 1, ly1, cx, ly1, T.DOOR, ZONE.LOBBY);
  fill(lx0, ly0 + SIDE_DOOR, lx0, ly0 + SIDE_DOOR + 1, T.DOOR, ZONE.LOBBY);
  fill(lx1, ly0 + SIDE_DOOR, lx1, ly0 + SIDE_DOOR + 1, T.DOOR, ZONE.LOBBY);
  // Paths to the side doors, and down to the plaza when the lobby is shorter than the row.
  fill(cx0 + CAFE_W, ly0 + SIDE_DOOR, lx0 - 1, ly0 + SIDE_DOOR + 1, CT.PATH);
  fill(lx1 + 1, ly0 + SIDE_DOOR, lx1 + GAP, ly0 + SIDE_DOOR + 1, CT.PATH);
  if (ly1 + 1 < yPlaza) fill(cx - 1, ly1 + 1, cx, yPlaza - 1, CT.PATH);
  // Your office, in the lobby's top left corner, its door onto the hall.
  const ex1 = lx0 + 8;
  const ey1 = ly0 + 6;
  box(lx0, ly0, ex1, ey1, CT.LOBBY, ZONE.LOBBY);
  fill(lx0 + 4, ey1, lx0 + 5, ey1, T.DOOR, ZONE.LOBBY);
  signs.push({ x: lx0 + 4.5, y: ly0 + 0.25, text: "EXECUTIVE OFFICE" });
  signs.push({ x: cx, y: ly0 + 0.1, text: "STARSHIP LOBBY" });

  // Reception, with the chief of staff behind it, in the middle of the hall.
  const cy = ly0 + 7;
  const at = (kind: string, x: number, y: number, w = 1, h = 1, blocks = true): Prop => ({ kind, x: lx0 + x, y: ly0 + y, w, h, blocks });
  props.push(
    // The agency's logo in the marble, in front of reception: drawn first, under everything.
    at("logo-floor", cx - lx0 - 3, 9, 7, 4, false),
    { kind: "reception", x: cx - 2, y: cy + 1, w: 4, h: 1, blocks: true },
    { kind: "plant-big", x: cx - 4, y: cy + 1, w: 1, h: 1, blocks: true },
    { kind: "plant-big", x: cx + 3, y: cy + 1, w: 1, h: 1, blocks: true },
    // Your office: the executive desk, with you in front of it, a bookcase and plants.
    at("desk-chair", 3, 1, 1, 1, false),
    at("exec-desk", 2, 2, 3),
    at("bookcase", 7, 1),
    at("plant-big", 1, 1),
    at("lamp", 1, 5),
    at("plant-small", 7, 5),
    // The management workspace, under the activity wall.
    at("activity-wall", 16, 1, 7),
    at("mgmt-desk", 15, 3, 2),
    at("mgmt-desk", 20, 3, 2),
    at("desk-chair", 15.5, 4, 1, 1, false),
    at("desk-chair", 20.5, 4, 1, 1, false),
    at("plant-big", 14, 1),
    at("cooler", 23, 1),
    // The visitors' waiting area, by the café door.
    at("sofa", 2, 11, 3),
    at("coffee-table", 2, 12, 3),
    at("armchair", 6, 11),
    at("armchair", 6, 12),
    at("plant-big", 1, 13),
    // The hall of fame, by the lounge door.
    at("trophy-case", 16, 12, 2),
    at("trophy-case", 19, 12, 2),
    at("lightstick", 22, 12),
    at("plant-big", 23, 13),
  );

  building("lounge", lx1 + 1 + GAP, "top", yMid);
  // The lounge's side door, onto its corridor, facing the lobby's.
  fill(lx1 + 1 + GAP, yMid + SIDE_DOOR, lx1 + 1 + GAP, yMid + SIDE_DOOR + 1, T.DOOR, ZONE.lounge);

  props.push(...terrace);
  props.push(...outdoorsProps(tiles, W, H, [yPath, yPlaza]));
  const key = `campus|${out.map((r) => `${r.room.id}:${r.slots.length}@${r.x0},${r.y0},${r.x1},${r.y1}`).join("|")}`;
  return {
    w: W,
    h: H,
    ox: 0,
    tiles,
    zones,
    campus: true,
    rooms: out,
    props,
    signs,
    amenities,
    standees,
    lights,
    display: { x: lx0 + 16, y: ly0 + 1, w: 7 },
    entrance: { x: cx + 3.5, y: cy + 3 },
    cos: { x: cx, y: cy + 0.95 },
    reception: { x: cx, y: cy },
    // You start at your desk in the executive office.
    spawn: { x: lx0 + 3, y: ly0 + 4.2 },
    atrium: { x0: lx0 + 1, x1: lx1 - 1, y0: ey1 + 1, y1: ly1 - 1 },
    key,
  };
}

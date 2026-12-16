// The IDOLVERSE campus as a tile map: buildings on a lawn, joined by paved paths. It's laid out to
// fit a laptop screen whole: a landscape map, two rows of buildings either side of one path.
//
//   ┌ PERFORMANCE ┐ ┌ SOUND LAB ┐ ┌ STYLING ┐       department buildings, doors facing down
//   ═══════════════════ main path ═════════════
//   ┌ CAFÉ ┐ ═ ┌ STARSHIP LOBBY ┐ ═ ┌ LOUNGE ┐       doors facing up; the lobby has four
//   ░░░░░░░░░░░░░ DREAMSCAPE terrace ░░░░░░░░░░       off the lobby's back door
//
// Each department is a building, and every repo or folder in that department is a studio in it: a
// room with a desk per agent plus a free one, all in one row. A building is two rows of rooms either
// side of a corridor, which runs from a small entrance hall behind its front door; a building with
// more studios grows longer, never taller, so the map keeps its height and grows sideways. Each
// building also has a space of its own, like the Sound Lab's vocal booths, and a plot for a new
// studio. layout.test.ts checks that every desk, door and piece of furniture can be walked to.

import type { Room } from "../api";
import { type Layout, PITCH, type Prop, type RoomBox, T } from "../office/layout";
import { DEPTS, type Dept, deptDef } from "./departments";
import { type DecorSpot, type SpotId, spotInfo } from "./decor";

/** A campus: the office's layout plus its decoration spots (D42), each an existing prop's footprint. */
export type CampusLayout = Layout & { decor: DecorSpot[] };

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

/** Each building's own space. */
export const AMENITY: Record<Dept, { name: string }> = {
  performance: { name: "REHEARSAL ROOM" },
  sound: { name: "VOCAL BOOTHS" },
  styling: { name: "COSTUME STORAGE" },
  lounge: { name: "KARAOKE & GAMES" },
};

/** The fewest desks across a studio. More agents make it longer, never deeper. */
const COLS = 3;
/** Every room is this deep, wall to wall: a row of desks with room to walk in front and behind. */
const ROOM_H = 6;
/** A department building: a row of rooms, a two-tile corridor, another row of rooms. */
const BH = 2 * ROOM_H + 2;
/** Where the front row of rooms starts: past the building's wall and its two-tile entrance hall. */
const HALL = 3;
/** A building's own space, and the narrowest a plot for a new studio gets. */
const AMENITY_W = 14;
const PLOT_W = 10;
/** The side doors of the lobby, the café and the lounge: the corridor's rows. */
const SIDE_DOOR = ROOM_H;
const PATH_H = 3;
const TERRACE_H = 5;
const LOBBY_W = 25;
const LOBBY_H = BH;
const CAFE_W = 15;
const CAFE_H = BH;
/** The paths from the lobby's side doors to the café's and the lounge's. */
const STUB = 4;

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

/** Each building's own space, in tiles from the room's top left corner, `w` wide (fourteen or more)
 * and four rows deep inside. Its door is at columns 1 and 2, in the top wall or the bottom one, so
 * those two columns stay clear all the way down. */
const FURNISH: Record<Dept, (at: Place, w: number) => void> = {
  // The rehearsal room: a wall of mirrors, speakers, tape marks and the playback screen.
  performance: (at, w) => {
    const r = w - 2;
    for (const x of [3, 5, 7, 9]) at("mirror-wall", x, 0, 2, 1, false);
    at("tape-marks", 4, 2, r - 5, 2, false);
    at("speaker", 3, 1);
    at("choreo-screen", r - 1, 1, 2);
    at("speaker", r, 4);
  },
  // Vocal booths along the back, the mixing desk in front of them, a rack and a spare mic.
  sound: (at, w) => {
    const r = w - 2;
    for (const x of [3, 5]) at("acoustic", x, 0, 2, 1, false);
    at("rack", 3, 1);
    at("vocal-booth", 6, 1, 2);
    at("vocal-booth", 9, 1, 2);
    at("mixing-desk", 5, 3, 3);
    at("mic", r, 4);
  },
  // Costume storage: rails of outfits, a shelf of boxes, a dress form and a makeup station.
  styling: (at, w) => {
    const r = w - 2;
    for (const x of [3, 9]) at("moodboard", x, 0, 2, 1, false);
    at("clothes-rack", 3, 1, 2);
    at("clothes-rack", 6, 1, 2);
    at("dress-form", 9, 1);
    at("costume-shelf", r - 1, 1, 2);
    at("vanity", r, 4);
    at("desk-chair", r - 1, 4, 1, 1, false);
  },
  // Karaoke on one side, games on the other, beanbags in front of each, a sofa and a table to work at.
  lounge: (at, w) => {
    const r = w - 2;
    for (const x of [3, 9]) at("polaroids", x, 0, 2, 1, false);
    at("karaoke", 3, 1, 2);
    at("mic", 5, 1);
    at("beanbag", 3, 3);
    at("beanbag", 4, 3);
    at("game-setup", 8, 1, 2);
    at("beanbag", 8, 3);
    at("beanbag", 9, 3);
    at("bookcase", r, 1);
    at("sofa", 5, 4, 3);
    at("table", r - 1, 4, 2);
  },
};

interface Piece {
  kind: "studio" | "vacant" | "amenity";
  room?: Room;
  desks: number;
  /** Wall to wall, in tiles. */
  w: number;
  /** In the front row (the door's side of the corridor) or the back one; and its left wall, from
   * the building's. Set by `arrange`. */
  front?: boolean;
  x?: number;
}

/** A studio's width: three desks across, or one per desk if it needs more. */
const studioWidth = (desks: number) => (Math.max(COLS, desks) - 1) * PITCH + 6;

/**
 * A department building's rooms, in its two rows. Its own space comes first in the front row, by
 * the entrance hall; the first two studios go in the back row, then they alternate front and back,
 * which keeps the rows about even. Which row a studio is in depends only on its place in the order,
 * so a studio that grows only pushes along the rooms after it in its own row. The plot for a new
 * studio ends the shorter row; the last room in each row reaches the building's far wall. Returns
 * the building's width.
 */
function arrange(rooms: Room[], counts: Map<string, number>): { pieces: Piece[]; w: number } {
  // Where each row's last room has its right wall (rooms share walls).
  const end = { front: HALL, back: 0 };
  const pieces: Piece[] = [];
  const put = (p: Piece, front: boolean) => {
    p.front = front;
    p.x = front ? end.front : end.back;
    if (front) end.front += p.w - 1;
    else end.back += p.w - 1;
    pieces.push(p);
  };
  put({ kind: "amenity", desks: 0, w: AMENITY_W }, true);
  rooms.forEach((room, i) => {
    const desks = (counts.get(room.id) ?? 0) + 1;
    put({ kind: "studio", room, desks, w: studioWidth(desks) }, i >= 2 && i % 2 === 0);
  });
  const front = end.front < end.back;
  put({ kind: "vacant", desks: 0, w: Math.max(PLOT_W, Math.abs(end.front - end.back) + 1) }, front);
  const right = Math.max(end.front, end.back);
  for (const row of [true, false]) {
    const last = pieces.filter((p) => p.front === row).pop()!;
    last.w = right - last.x! + 1;
  }
  return { pieces, w: right + 1 };
}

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

export function campusLayout(rooms: Room[], counts: Map<string, number>, depts: Map<string, Dept>): CampusLayout {
  const byDept = new Map<Dept, Room[]>(DEPTS.map((d) => [d.id, []]));
  for (const r of rooms) byDept.get(depts.get(r.id) ?? "performance")!.push(r);
  const plans = new Map(DEPTS.map((d) => [d.id, arrange(byDept.get(d.id)!, counts)]));
  const width = (d: Dept) => plans.get(d)!.w;

  // The top row: three department buildings. The middle row: the café, the lobby and the lounge,
  // with short paths between their side doors.
  const top: Dept[] = ["performance", "sound", "styling"];
  const topW = top.reduce((a, d) => a + width(d), 0) + (top.length - 1);
  const midW = CAFE_W + STUB + LOBBY_W + STUB + width("lounge");
  const inner = Math.max(topW, midW);
  const W = inner + 2;

  const yTop = 1;
  const yPath = yTop + BH;
  const yMid = yPath + PATH_H;
  const yDeck = yMid + BH;
  const H = yDeck + TERRACE_H + 1;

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

  // The lawn, inside a hedge, with the main path across it and the terrace along the bottom.
  fill(0, 0, W - 1, H - 1, CT.GRASS, ZONE.OUTSIDE);
  fill(0, 0, W - 1, 0, T.WALL);
  fill(0, H - 1, W - 1, H - 1, T.WALL);
  fill(0, 0, 0, H - 1, T.WALL);
  fill(W - 1, 0, W - 1, H - 1, T.WALL);
  fill(1, yPath, W - 2, yPath + PATH_H - 1, CT.PATH);
  fill(1, yDeck, W - 2, yDeck + TERRACE_H - 1, CT.DECK, ZONE.DREAMSCAPE);

  const signs: NonNullable<Layout["signs"]> = [];
  const lights: NonNullable<Layout["lights"]> = [];
  const out: RoomBox[] = [];
  const props: Prop[] = [];
  const amenities: { dept: Dept; x0: number; y0: number; x1: number; y1: number }[] = [];
  // Decoration spots: a decorative prop that's already here, which shows until you choose something
  // else. Out of the layout's key: decorating never moves anything.
  const decor: DecorSpot[] = [];
  const spot = (id: SpotId, p: Prop | null) => {
    const info = spotInfo(id)!;
    if (p) decor.push({ id, name: info.name, x: p.x, y: p.y, w: p.w, h: p.h, default: info.default });
  };

  /** A department building at x0, y0, its front door on the side facing the path. */
  const building = (d: Dept, x0: number, y0: number, door: "top" | "bottom") => {
    const { pieces, w } = plans.get(d)!;
    const x1 = x0 + w - 1;
    const y1 = y0 + BH - 1;
    const z = ZONE[d];
    // The corridor floor everywhere, then the rooms over it: what's left is the corridor and the
    // entrance hall from the front door.
    box(x0, y0, x1, y1, CT.CORRIDOR, z);
    for (const p of pieces) {
      // The upper row's doors are in its bottom wall, the lower row's in its top wall.
      const upper = p.front === (door === "top");
      const rx0 = x0 + p.x!;
      const rx1 = rx0 + p.w - 1;
      const ry0 = upper ? y0 : y1 - ROOM_H + 1;
      const ry1 = ry0 + ROOM_H - 1;
      const dy = upper ? ry1 : ry0;
      box(rx0, ry0, rx1, ry1, FLOOR[d], z);
      const at: Place = (kind, x, y, w = 1, h = 1, blocks = true) => props.push({ kind, x: rx0 + x, y: ry0 + y, w, h, blocks });
      if (p.kind === "amenity") {
        fill(rx0 + 1, dy, rx0 + 2, dy, T.DOOR, z);
        FURNISH[d](at, p.w);
        amenities.push({ dept: d, x0: rx0, y0: ry0, x1: rx1, y1: ry1 });
        // Its name on a plate over the doorway (C4), drawn by the world.
        signs.push({ x: rx0 + 2, y: dy, text: AMENITY[d].name, align: "center" });
        continue;
      }
      // A studio's door opens between its first two desks.
      fill(rx0 + 4, dy, rx0 + 5, dy, T.DOOR, z);
      if (p.kind === "vacant") {
        const room: Room = { id: vacantId(d), name: "+ New studio", original: "+ New studio", path: "", kind: "folder", color: null, areas: [] };
        out.push({ room, side: upper ? "top" : "bottom", vacant: true, x0: rx0, x1: rx1, y0: ry0, y1: ry1, slots: [], rug: 0, sign: { x: (rx0 + rx1 + 1) / 2, y: (ry0 + ry1) / 2 - 0.1, align: "center" } });
        props.push({ kind: "plot", x: rx0 + 1, y: ry0 + 1, w: rx1 - rx0 - 1, h: ry1 - ry0 - 1 });
        continue;
      }
      const slots = [];
      for (let k = 0; k < Math.max(COLS, p.desks); k++) slots.push({ x: rx0 + 2 + k * PITCH, y: ry0 + 2 });
      // Its name on a plate over the doorway (C4), where you walk in.
      out.push({ room: p.room!, side: upper ? "top" : "bottom", x0: rx0, x1: rx1, y0: ry0, y1: ry1, slots, rug: out.length % 8, sign: { x: rx0 + 5, y: dy, align: "center" } });
      const look = STUDIO[d];
      at(look.wall, 8, 0, 2, 1, false);
      at(look.top, p.w - 2, 1);
      at(look.bottom, p.w - 2, ROOM_H - 2);
    }
    // The front door, into the entrance hall, and the building's name over the front.
    const fy = door === "top" ? y0 : y1;
    fill(x0 + 1, fy, x0 + 2, fy, T.DOOR, z);
    signs.push({ x: (x0 + x1 + 1) / 2, y: fy + (door === "bottom" ? -0.15 : 0.1), text: deptDef(d).name.toUpperCase() });
  };

  // Top row: the department buildings stand on the main path, doors down, spread out evenly when
  // the row below is the longer one.
  {
    const spare = inner - (topW - (top.length - 1));
    const gap = Math.min(6, Math.max(1, Math.floor(spare / (top.length + 1))));
    let x = 1 + Math.floor((spare - gap * (top.length - 1)) / 2);
    for (const d of top) {
      building(d, x, yTop, "bottom");
      x += width(d) + gap;
    }
  }

  // Middle row: the café, the lobby and the Artist Lounge hang below the main path, doors up, and
  // back onto the terrace.
  const cx0 = 1 + Math.floor((inner - midW) / 2);
  box(cx0, yMid, cx0 + CAFE_W - 1, yMid + CAFE_H - 1, CT.CAFE, ZONE.CAFE);
  fill(cx0 + CAFE_W - 5, yMid, cx0 + CAFE_W - 4, yMid, T.DOOR, ZONE.CAFE);
  // Its side door, facing the lobby's.
  fill(cx0 + CAFE_W - 1, yMid + SIDE_DOOR, cx0 + CAFE_W - 1, yMid + SIDE_DOOR + 1, T.DOOR, ZONE.CAFE);
  signs.push({ x: cx0 + CAFE_W / 2, y: yMid + 0.1, text: "COMEBACK CAFÉ" });
  const standees: NonNullable<Layout["standees"]> = [];
  {
    const at = (kind: string, x: number, y: number, w = 1, h = 1, blocks = true) => {
      const p: Prop = { kind, x: cx0 + x, y: yMid + y, w, h, blocks };
      props.push(p);
      return p;
    };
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
    spot("cafe-fan-left", at("standee", 11, 12));
    spot("cafe-fan-right", at("standee", 13, 12));
    spot("cafe-fan-plush", at("plush", 12, 12));
    spot("cafe-fan-lightstick", at("lightstick", 10, 12));
    standees.push({ x: cx0 + 11, y: yMid + 12, who: "you" }, { x: cx0 + 13, y: yMid + 12, who: "cos" });
  }

  const lx0 = cx0 + CAFE_W + STUB;
  const lx1 = lx0 + LOBBY_W - 1;
  const ly0 = yMid;
  const ly1 = yMid + LOBBY_H - 1;
  box(lx0, ly0, lx1, ly1, CT.LOBBY, ZONE.LOBBY);
  const cx = lx0 + Math.floor(LOBBY_W / 2);
  // Four ways in: from the main path, the terrace, the café and the lounge.
  fill(cx - 1, ly0, cx, ly0, T.DOOR, ZONE.LOBBY);
  fill(cx - 1, ly1, cx, ly1, T.DOOR, ZONE.LOBBY);
  fill(lx0, ly0 + SIDE_DOOR, lx0, ly0 + SIDE_DOOR + 1, T.DOOR, ZONE.LOBBY);
  fill(lx1, ly0 + SIDE_DOOR, lx1, ly0 + SIDE_DOOR + 1, T.DOOR, ZONE.LOBBY);
  // Paths to the side doors.
  fill(cx0 + CAFE_W, ly0 + SIDE_DOOR, lx0 - 1, ly0 + SIDE_DOOR + 1, CT.PATH);
  fill(lx1 + 1, ly0 + SIDE_DOOR, lx1 + STUB, ly0 + SIDE_DOOR + 1, CT.PATH);
  // Your office, in the lobby's top left corner, its door onto the hall.
  const ex1 = lx0 + 8;
  const ey1 = ly0 + 5;
  box(lx0, ly0, ex1, ey1, CT.LOBBY, ZONE.LOBBY);
  fill(lx0 + 4, ey1, lx0 + 5, ey1, T.DOOR, ZONE.LOBBY);
  signs.push({ x: lx0 + 4.5, y: ly0 + 0.25, text: "EXECUTIVE OFFICE" });
  signs.push({ x: cx, y: ly0 + 0.1, text: "STARSHIP LOBBY" });

  // Reception, with the chief of staff behind it, in the middle of the hall.
  const cy = ly0 + 7;
  const at = (kind: string, x: number, y: number, w = 1, h = 1, blocks = true): Prop => ({ kind, x: lx0 + x, y: ly0 + y, w, h, blocks });
  const lobby = {
    receptionLeft: { kind: "plant-big", x: cx - 4, y: cy + 1, w: 1, h: 1, blocks: true },
    receptionRight: { kind: "plant-big", x: cx + 3, y: cy + 1, w: 1, h: 1, blocks: true },
    exec: at("plant-big", 1, 1),
    waiting: at("plant-big", 1, 12),
    fame: at("lightstick", 22, 11),
  };
  spot("exec-plant", lobby.exec);
  spot("lobby-reception-left", lobby.receptionLeft);
  spot("lobby-reception-right", lobby.receptionRight);
  spot("lobby-waiting", lobby.waiting);
  spot("lobby-fame", lobby.fame);
  props.push(
    // The agency's logo in the marble, in front of reception: drawn first, under everything.
    at("logo-floor", cx - lx0 - 3, 9, 7, 4, false),
    { kind: "reception", x: cx - 2, y: cy + 1, w: 4, h: 1, blocks: true },
    lobby.receptionLeft,
    lobby.receptionRight,
    // Your office: the executive desk, with you in front of it, a bookcase and plants.
    at("desk-chair", 3, 1, 1, 1, false),
    at("exec-desk", 2, 2, 3),
    at("bookcase", 7, 1),
    lobby.exec,
    at("lamp", 1, 4),
    at("plant-small", 7, 4),
    // The management workspace, under the activity wall.
    at("activity-wall", 16, 1, 7),
    at("mgmt-desk", 15, 3, 2),
    at("mgmt-desk", 20, 3, 2),
    at("desk-chair", 15.5, 4, 1, 1, false),
    at("desk-chair", 20.5, 4, 1, 1, false),
    at("plant-big", 14, 1),
    at("cooler", 23, 1),
    // The visitors' waiting area, on the café's side.
    at("sofa", 2, 10, 3),
    at("coffee-table", 2, 11, 3),
    at("armchair", 6, 10),
    at("armchair", 6, 11),
    lobby.waiting,
    // The hall of fame, on the lounge's side.
    at("trophy-case", 16, 11, 2),
    at("trophy-case", 19, 11, 2),
    lobby.fame,
    at("plant-big", 23, 12),
  );

  const nx0 = lx1 + 1 + STUB;
  building("lounge", nx0, yMid, "top");
  // The lounge's side door, onto its corridor, facing the lobby's.
  fill(nx0, yMid + SIDE_DOOR, nx0, yMid + SIDE_DOOR + 1, T.DOOR, ZONE.lounge);

  {
    // The Dreamscape, out of the lobby's back door: the stage straight ahead, a photo zone either
    // side, tables under parasols, flower beds at each end, and lamp posts strung with lights along
    // the hedge.
    const tc = cx;
    const [tx0, tx1] = [1, W - 2];
    const y = yDeck;
    const terrace: Prop[] = [];
    const at = (kind: string, x: number, dy: number, w = 1, h = 1, blocks = true): Prop | null => {
      if (x < tx0 || x + w - 1 > tx1) return null;
      if (terrace.some((p) => x < p.x + p.w && p.x < x + w && y + dy < p.y + p.h && p.y < y + dy + h)) return null;
      const p: Prop = { kind, x, y: y + dy, w, h, blocks };
      terrace.push(p);
      return p;
    };
    at("flower-bed", tx0 + 1, 1, 5, 2);
    at("flower-bed", tx0 + 1, 3, 5, 2);
    at("flower-bed", tx1 - 5, 1, 5, 2);
    at("flower-bed", tx1 - 5, 3, 5, 2);
    at("stage", tc - 4, 1, 8, 3, false);
    at("spotlight", tc - 6, 1);
    at("spotlight", tc + 5, 1);
    at("speaker", tc - 6, 3);
    at("speaker", tc + 5, 3);
    // A crescent-moon bench at the left end of the front row, the rest plain benches.
    at("moon-bench", tc - 5, 4, 2, 1);
    for (const x of [tc - 2, tc + 1, tc + 4]) at("bench", x, 4, 2);
    // Pose under the arch (walk right through it) or inside the frame.
    if (at("photo-arch", tc - 13, 2, 3, 1, false)) {
      at("standee", tc - 13, 2);
      at("standee", tc - 11, 2);
    }
    if (at("photo-frame", tc + 10, 2, 2)) {
      spot("deck-flower-left", at("flower-box", tc + 9, 2));
      spot("deck-flower-right", at("flower-box", tc + 12, 2));
    }
    for (const m of [-1, 1]) {
      for (const d of [16, 20, 24]) at("parasol-table", tc + m * d, 1);
      for (const d of [18, 22]) at("parasol-table", tc + m * d, 3);
    }
    const back = TERRACE_H - 1;
    const posts = [-31, -24, -16, -8, 8, 16, 24, 31].map((d) => tc + d).filter((x) => at("lamp-post", x, back));
    for (let k = 1; k < posts.length; k++) lights.push({ x0: posts[k - 1], x1: posts[k], y: y + back });
    signs.push({ x: tc, y: y + TERRACE_H - 0.85, text: "DREAMSCAPE" });
    // Floor drawings first, under everything else.
    props.push(...terrace.filter((p) => !p.blocks), ...terrace.filter((p) => p.blocks));
  }

  props.push(...outdoorsProps(tiles, W, H, [yPath]));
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
    decor,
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

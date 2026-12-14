// IDOLVERSE dresses the office as an entertainment campus. Like the dream house, it changes only
// what stands around the rooms: every room, desk, door and path stays where layoutOffice put it,
// and layout.test.ts checks that for every size of office.
//
// - The atrium is the STARSHIP LOBBY: the chief of staff at reception, a star rug, lightsticks.
// - Each room is furnished as its department (Performance Centre, Sound Lab, Styling Room or
//   Artist Lounge), with that department's pieces in the spots the office's furniture had.
// - The COMEBACK CAFÉ sits in the campus's bottom left corner (or, without room there, the
//   atrium's lower left), and DREAMSCAPE, a garden stage, takes the atrium's lower right.

import { type Layout, type Prop, type RoomBox, T } from "../office/layout";
import type { Dept } from "./departments";

/** What each department puts in place of the office's furniture, footprint for footprint. */
const SWAP: Record<Dept, Record<string, string>> = {
  performance: { bookcase: "speaker", whiteboard: "mirror-wall" },
  sound: { bookcase: "rack", plant: "mic", whiteboard: "acoustic" },
  styling: { bookcase: "dress-form", plant: "vanity", whiteboard: "moodboard" },
  lounge: { bookcase: "gacha", plant: "plush", whiteboard: "polaroids" },
};

/** A counter and two tables, with the café's floor and sign, from (x0, y0) and no lower than
 * `yMax`. Says whether there was room for it. */
function cafe(props: Prop[], signs: NonNullable<Layout["signs"]>, x0: number, x1: number, y0: number, yMax: number): boolean {
  if (x1 - x0 < 3 || yMax - y0 < 1) return false;
  props.push({ kind: "cafe-floor", x: x0, y: y0, w: x1 - x0 + 1, h: Math.min(yMax, y0 + 2) - y0 + 1 });
  props.push({ kind: "cafe-counter", x: x0, y: y0, w: 3, h: 1, blocks: true });
  if (y0 + 2 <= yMax) {
    props.push({ kind: "cafe-table", x: x0 + 1, y: y0 + 2, w: 1, h: 1, blocks: true });
    if (x0 + 4 <= x1) props.push({ kind: "cafe-table", x: x0 + 4, y: y0 + 2, w: 1, h: 1, blocks: true });
  }
  // Above the counter, clear of the espresso machine.
  signs.push({ x: x0 + 1.5, y: y0 - 1.45, text: "COMEBACK CAFÉ" });
  return true;
}

/** The open floor in the campus's bottom left corner, left of the bottom row of rooms and level
 * with them, if there's a clear patch at least six tiles wide and four deep. */
function bottomLeft(l: Layout, props: Prop[]) {
  const bottom = l.rooms.filter((r) => r.side === "bottom");
  if (!bottom.length) return null;
  const x0 = 1;
  const x1 = Math.min(...bottom.map((r) => r.x0)) - 1;
  const y0 = Math.min(...bottom.map((r) => r.y0));
  const y1 = l.h - 2;
  if (x1 - x0 + 1 < 6 || y1 - y0 + 1 < 4) return null;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (l.tiles[y * l.w + x] !== T.STONE) return null;
  const overlaps = (p: Prop) => p.x <= x1 && p.x + p.w - 1 >= x0 && p.y <= y1 && p.y + p.h - 1 >= y0;
  if (props.some(overlaps) || l.props.some(overlaps)) return null;
  return { x0, x1, y0, y1 };
}

const inside = (p: Prop, rb: RoomBox) => p.x >= rb.x0 && p.x <= rb.x1 && p.y >= rb.y0 && p.y <= rb.y1;

export function campus(l: Layout, depts: Map<string, Dept>): Layout {
  const { x0: ax0, x1: ax1, y1: ay1 } = l.atrium;
  const cx = Math.floor(l.reception.x);
  const cy = Math.floor(l.reception.y);
  const props: Prop[] = [];
  const signs: NonNullable<Layout["signs"]> = [];
  let lobby = { x: cx - 4, y: cy - 2.5 };
  let hall: Prop | null = null;

  for (const p of l.props) {
    if (p.kind === "rug-hall") {
      // Shaped once the café and the garden stage below it have found their places.
      hall = p;
      lobby = { x: p.x, y: p.y };
      continue;
    }
    // The big plants either side of reception become lightsticks.
    if (p.kind === "plant-big") {
      props.push({ ...p, kind: "lightstick" });
      continue;
    }
    const rb = l.rooms.find((r) => !r.vacant && inside(p, r));
    const dept = rb && depts.get(rb.room.id);
    const kind = dept ? SWAP[dept][p.kind] : undefined;
    props.push(kind ? { ...p, kind } : p);
  }
  // On the rug's top left corner, clear of the chief of staff's speech bubbles.
  signs.push({ x: lobby.x + 0.6, y: lobby.y + 0.35, text: "STARSHIP LOBBY", align: "left" });

  // The Comeback Café: a counter and two tables, in the campus's bottom left corner, beside the
  // bottom row of rooms. A campus whose bottom row reaches the corner has the café in the lobby's
  // lower left instead, clear of the side doors and below where you start.
  const corner = bottomLeft(l, props);
  const placed = corner
    ? cafe(props, signs, corner.x0 + 1, Math.min(corner.x1 - 1, corner.x0 + 8), corner.y0 + 1, corner.y1)
    : false;
  if (!placed) cafe(props, signs, ax0 + 2, Math.min(cx - 2, ax0 + 9), cy + 3, ay1);
  const below = cy + 3;

  // Dreamscape: a little stage you can walk onto, among flower boxes, in the lower right, clear of
  // the entrance and the side doors.
  const free = (x: number) => x <= ax1 - 2;
  const sy = Math.min(cy + 4, ay1 - 1);
  if (free(cx + 7)) {
    props.push({ kind: "garden", x: cx + 5, y: sy - 1, w: Math.min(ax1 - 1, cx + 9) - (cx + 5) + 1, h: ay1 - (sy - 1) + 1 });
    props.push({ kind: "stage", x: cx + 5, y: sy - 1, w: 3, h: 2 });
    props.push({ kind: "flower-box", x: cx + 5, y: sy + 1, w: 1, h: 1, blocks: true });
    props.push({ kind: "flower-box", x: cx + 7, y: sy + 1, w: 1, h: 1, blocks: true });
    // The spotlight stands at the stage's front corner, aimed back at it, below the sign.
    if (free(cx + 8)) props.push({ kind: "spotlight", x: cx + 8, y: sy + 1, w: 1, h: 1, blocks: true });
    signs.push({ x: cx + 6.5, y: sy - 1.85, text: "DREAMSCAPE" });
  }
  const stage = props.some((p) => p.kind === "garden");

  // The lobby rug runs its full depth on the left once the café has moved to the corner, and stops
  // short of anything below it on each side: the café in the lobby, or the garden stage, whose
  // corner it leaves bare a tile clear of the garden.
  if (hall) {
    const short = { ...hall, kind: "rug-star", h: Math.max(2, Math.min(hall.h, below - hall.y)) };
    if (!placed) props.unshift(short);
    else if (!stage) props.unshift({ ...hall, kind: "rug-star" });
    else props.unshift({ ...hall, kind: "rug-star", cut: { x: cx + 4, y: below } });
  }

  return { ...l, props, signs, depts: Object.fromEntries(depts) };
}

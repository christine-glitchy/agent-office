// IDOLVERSE dresses the office as an entertainment campus. Like the dream house, it changes only
// what stands around the rooms: every room, desk, door and path stays where layoutOffice put it,
// and layout.test.ts checks that for every size of office.
//
// - The atrium is the STARSHIP LOBBY: the chief of staff at reception, a star rug, lightsticks.
// - Each room is furnished as its department (Performance Centre, Sound Lab, Styling Room or
//   Artist Lounge), with that department's pieces in the spots the office's furniture had.
// - The COMEBACK CAFÉ takes the atrium's lower left, and DREAMSCAPE, a garden stage, its lower right.

import type { Layout, Prop, RoomBox } from "../office/layout";
import type { Dept } from "./departments";

/** What each department puts in place of the office's furniture, footprint for footprint. */
const SWAP: Record<Dept, Record<string, string>> = {
  performance: { bookcase: "speaker", whiteboard: "mirror-wall" },
  sound: { bookcase: "rack", plant: "mic", whiteboard: "acoustic" },
  styling: { bookcase: "dress-form", plant: "vanity", whiteboard: "moodboard" },
  lounge: { bookcase: "gacha", plant: "plush", whiteboard: "polaroids" },
};

const inside = (p: Prop, rb: RoomBox) => p.x >= rb.x0 && p.x <= rb.x1 && p.y >= rb.y0 && p.y <= rb.y1;

export function campus(l: Layout, depts: Map<string, Dept>): Layout {
  const { x0: ax0, x1: ax1, y1: ay1 } = l.atrium;
  const cx = Math.floor(l.reception.x);
  const cy = Math.floor(l.reception.y);
  const props: Prop[] = [];
  const signs: NonNullable<Layout["signs"]> = [];
  let lobby = { x: cx - 4, y: cy - 2.5 };

  for (const p of l.props) {
    if (p.kind === "rug-hall") {
      // The lobby rug stops short of the café and the garden stage below it.
      props.push({ ...p, kind: "rug-star", h: Math.max(2, Math.min(p.h, cy + 3 - p.y)) });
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

  // The Comeback Café: a counter and two tables in the lower left, clear of the side doors (two
  // columns in from the walls) and below where you start. Too small an atrium gets no café.
  const fx0 = ax0 + 2;
  const fx1 = Math.min(cx - 2, fx0 + 7);
  const fy0 = cy + 3;
  if (fx1 - fx0 >= 3 && ay1 - fy0 >= 1) {
    props.push({ kind: "cafe-floor", x: fx0, y: fy0, w: fx1 - fx0 + 1, h: Math.min(ay1, fy0 + 2) - fy0 + 1 });
    props.push({ kind: "cafe-counter", x: fx0, y: fy0, w: 3, h: 1, blocks: true });
    if (fy0 + 2 <= ay1) {
      props.push({ kind: "cafe-table", x: fx0 + 1, y: fy0 + 2, w: 1, h: 1, blocks: true });
      if (fx0 + 4 <= fx1) props.push({ kind: "cafe-table", x: fx0 + 4, y: fy0 + 2, w: 1, h: 1, blocks: true });
    }
    // Above the counter, clear of the espresso machine.
    signs.push({ x: fx0 + 1.5, y: fy0 - 1.45, text: "COMEBACK CAFÉ" });
  }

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

  return { ...l, props, signs, depts: Object.fromEntries(depts) };
}

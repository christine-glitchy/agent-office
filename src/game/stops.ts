// Where the agency game happens on the campus: the Concert Tour's five venues and a spot in front of
// each to perform from, the lobby's two trophy cases, and which area of the campus a point is in.
// Pure (no canvas), so the tests can check every stop can be reached on every campus.

import type { Layout, Prop } from "../office/layout";
import type { NavGrid } from "../office/nav";
import { ZONE } from "../campus/layout";
import { type AreaId, STOPS, STOP_INFO, type StopId } from "./achievements";

export interface PerformSpot {
  stop: StopId;
  /** Where you stand to perform, in tiles. */
  x: number;
  y: number;
}

/** The area a zone number belongs to, for Open house. Outside (lawn and paths) is none. */
const AREA_OF_ZONE: Record<number, AreaId> = {
  [ZONE.LOBBY]: "lobby",
  [ZONE.performance]: "performance",
  [ZONE.sound]: "sound",
  [ZONE.styling]: "styling",
  [ZONE.lounge]: "lounge",
  [ZONE.CAFE]: "cafe",
  [ZONE.DREAMSCAPE]: "dreamscape",
};

const zoneAt = (l: Layout, x: number, y: number) => {
  const i = Math.floor(x - l.ox);
  const j = Math.floor(y);
  if (!l.zones || i < 0 || j < 0 || i >= l.w || j >= l.h) return ZONE.OUTSIDE;
  return l.zones[j * l.w + i];
};

/** The campus area at a point, or null outside the buildings (and off the campus). */
export function areaAt(l: Layout, x: number, y: number): AreaId | null {
  if (!l.campus) return null;
  return AREA_OF_ZONE[zoneAt(l, x, y)] ?? null;
}

/** Each stop's venue props. The fan corner's standees are one venue, played from between them. */
function venues(l: Layout, look: Layout): { stop: StopId; box: { x0: number; y0: number; x1: number; y1: number } }[] {
  const out: { stop: StopId; box: { x0: number; y0: number; x1: number; y1: number } }[] = [];
  const boxOf = (p: Prop) => ({ x0: p.x, y0: p.y, x1: p.x + p.w, y1: p.y + p.h });
  for (const stop of STOPS) {
    const kind = STOP_INFO[stop].venue;
    let found = look.props.filter((p) => p.kind === kind);
    if (stop === "showcase") {
      // Only the café's standees: the Dreamscape's photo zone has some too.
      found = found.filter((p) => zoneAt(l, p.x + 0.5, p.y + 0.5) === ZONE.CAFE);
      if (found.length) {
        const bs = found.map(boxOf);
        out.push({ stop, box: { x0: Math.min(...bs.map((b) => b.x0)), y0: Math.min(...bs.map((b) => b.y0)), x1: Math.max(...bs.map((b) => b.x1)), y1: Math.max(...bs.map((b) => b.y1)) } });
      }
      continue;
    }
    for (const p of found) out.push({ stop, box: boxOf(p) });
  }
  return out;
}

/**
 * A spot to perform from at each venue: on the stage itself, otherwise in front of the venue, then
 * beside it, then behind it; the first one you can stand on and walk to from where you start.
 */
export function performSpots(l: Layout, look: Layout, nav: NavGrid): PerformSpot[] {
  if (!l.campus) return [];
  const reachable = (x: number, y: number) => {
    if (!nav.walkable(x, y)) return false;
    const path = nav.path(l.spawn.x, l.spawn.y, x, y);
    const end = path?.[path.length - 1];
    return !!end && Math.hypot(end.x - x, end.y - y) < 0.3 && path!.every((p, i) => i === path!.length - 1 || nav.walkable(p.x, p.y));
  };
  const out: PerformSpot[] = [];
  for (const { stop, box } of venues(l, look)) {
    const cx = (box.x0 + box.x1) / 2;
    const cy = (box.y0 + box.y1) / 2;
    const cands =
      stop === "showcase"
        ? [
            // The fan corner stands against the café's back wall: perform just in front of the
            // standees' heads, so you're seen above them rather than hidden behind.
            { x: cx, y: box.y0 - 1.4 },
            { x: cx, y: box.y0 - 0.6 },
          ]
        : stop === "finale"
        ? [
            { x: cx, y: cy + 0.2 },
            { x: cx, y: box.y1 + 0.5 },
          ]
        : [
            { x: cx, y: box.y1 + 0.5 },
            { x: cx, y: box.y1 + 1 },
            // Beside it, at its depth; against a back wall, a little further from the wall.
            { x: box.x0 - 0.6, y: box.y1 - 0.5 },
            { x: box.x1 + 0.6, y: box.y1 - 0.5 },
            { x: box.x0 - 0.6, y: box.y1 - 0.75 },
            { x: box.x1 + 0.6, y: box.y1 - 0.75 },
            { x: cx, y: box.y0 - 0.6 },
          ];
    const spot = cands.find((c) => reachable(c.x, c.y));
    if (spot) out.push({ stop, x: spot.x, y: spot.y });
  }
  return out;
}

/** The lobby's trophy cases, in layout order: the first holds the Firsts, the second the Tour. */
export function trophyCases(look: Layout): Prop[] {
  if (!look.campus) return [];
  return look.props.filter((p) => p.kind === "trophy-case").slice(0, 2);
}

/** Where to stand to look in a trophy case: in front of its middle. */
export const caseSpot = (p: Prop) => ({ x: p.x + p.w / 2, y: p.y + p.h + 0.35 });

/** Whether every department building has a studio in it, for Full line-up. */
export function fullLineUp(depts: Iterable<string>): boolean {
  const have = new Set(depts);
  return ["performance", "sound", "styling", "lounge"].every((d) => have.has(d));
}

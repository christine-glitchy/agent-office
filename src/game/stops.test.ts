// Every Concert Tour stop and both trophy cases can be reached on every campus, and you can stand
// on each perform spot; and each campus area can be told apart.

import { describe, expect, it } from "vitest";
import type { Room } from "../api";
import { DEPTS } from "../campus/departments";
import { campusLayout } from "../campus/layout";
import { THEMES } from "../themes";
import { navFor } from "../office/nav";
import { AREAS, STOPS } from "./achievements";
import { areaAt, caseSpot, fullLineUp, performSpots, trophyCases } from "./stops";

const room = (i: number): Room => ({ id: `r${i}`, name: `room ${i}`, original: `room ${i}`, path: `/r${i}`, kind: "repo", color: null, areas: [] });

function campuses() {
  const out: { name: string; rooms: number; agents: number }[] = [];
  for (const rooms of [0, 1, 4, 9]) for (const agents of [0, 3, 8]) out.push({ name: `${rooms} rooms, ${agents} agents each`, rooms, agents });
  return out;
}

describe.each(THEMES.filter((t) => t.campus).map((t) => ({ name: t.name, t })))("$name", ({ t }) => {
  it.each(campuses())("$name: every stop can be reached and performed at", ({ rooms: n, agents }) => {
    const rooms = Array.from({ length: n }, (_, i) => room(i));
    const counts = new Map(rooms.map((r) => [r.id, agents]));
    const depts = new Map(rooms.map((r, i) => [r.id, DEPTS[i % DEPTS.length].id]));
    const l = campusLayout(rooms, counts, depts);
    const look = t.dress(l, depts);
    const nav = navFor(l, look);
    const spots = performSpots(l, look, nav);
    for (const s of STOPS) expect(spots.some((p) => p.stop === s), `${s} has a perform spot`).toBe(true);
    for (const p of spots) {
      expect(nav.walkable(p.x, p.y)).toBe(true);
      const path = nav.path(l.spawn.x, l.spawn.y, p.x, p.y);
      expect(path, `${p.stop} reachable`).not.toBeNull();
    }
    // Each stop is in its building.
    const where = { rehearsal: "performance", recording: "sound", "fan-meeting": "lounge", showcase: "cafe", finale: "dreamscape" } as const;
    for (const p of spots) expect(areaAt(l, p.x, p.y)).toBe(where[p.stop]);
    // Both trophy cases, and somewhere to stand in front of them.
    const cases = trophyCases(look);
    expect(cases.length).toBe(2);
    for (const c of cases) {
      const s = caseSpot(c);
      expect(nav.walkable(s.x, s.y)).toBe(true);
      expect(nav.path(l.spawn.x, l.spawn.y, s.x, s.y)).not.toBeNull();
    }
  });
});

describe("campus areas", () => {
  it("finds all seven areas on the campus, and none in the office", () => {
    const rooms = [room(0), room(1), room(2), room(3)];
    const depts = new Map(rooms.map((r, i) => [r.id, DEPTS[i].id]));
    const l = campusLayout(rooms, new Map(), depts);
    const found = new Set<string>();
    for (let j = 0; j < l.h; j++) for (let i = 0; i < l.w; i++) {
      const a = areaAt(l, i + 0.5, j + 0.5);
      if (a) found.add(a);
    }
    expect([...found].sort()).toEqual([...AREAS].sort());
    expect(areaAt(l, l.spawn.x, l.spawn.y)).toBe("lobby");
    expect(areaAt({ ...l, campus: false }, l.spawn.x, l.spawn.y)).toBeNull();
  });
  it("knows a full line-up", () => {
    expect(fullLineUp(["performance", "sound", "styling"])).toBe(false);
    expect(fullLineUp(["performance", "sound", "styling", "lounge", "sound"])).toBe(true);
  });
});

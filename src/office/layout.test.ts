// The office's ground rules, for every size of office and every way a theme dresses it: you can
// walk to every door, every desk and the chief of staff, and dressing an office never moves a
// room, a desk or a wall.

import { describe, expect, it } from "vitest";
import type { Room } from "../api";
import { THEMES } from "../themes";
import { DEPTS, deptsFor } from "../campus/departments";
import { AMENITY, CT, type CampusLayout, ZONE, campusLayout } from "../campus/layout";
import { DECORATIONS, type DecorSpot, applyDecor, hiddenKind } from "../campus/decor";
import { caseSpot, performSpots, trophyCases } from "../game/stops";
import { staffSpots } from "../game/staff";
import { FIT, Layout, T, ZOOM_LEVELS, fitScale, fitView, layoutOffice, zoomScale, zoomStep } from "./layout";
import { NavGrid, navFor } from "./nav";

const room = (i: number): Room => ({ id: `r${i}`, name: `room ${i}`, original: `room ${i}`, path: `/r${i}`, kind: "repo", color: null, areas: [] });

/** Offices from empty to large, with rooms from empty to full. */
function offices(): { name: string; l: Layout }[] {
  const out: { name: string; l: Layout }[] = [];
  for (const n of [0, 1, 2, 3, 4, 5, 7, 9, 12])
    for (const pattern of [[0], [1], [3, 0, 1], [7, 2], [11, 0, 4, 1]]) {
      const rooms = Array.from({ length: n }, (_, i) => room(i));
      const counts = new Map(rooms.map((r, i) => [r.id, pattern[i % pattern.length]]));
      out.push({ name: `${n} rooms, agents ${pattern.join("/")}`, l: layoutOffice(rooms, counts) });
    }
  return out;
}

/** Every way a theme can dress an office: the bare office, and each theme's own furniture. */
const DRESSINGS: { name: string; dress: (l: Layout) => Layout }[] = [
  { name: "bare office", dress: (l) => l },
  // Every room is checked as every department.
  ...THEMES.flatMap((t) =>
    DEPTS.map((d, k) => ({
      name: `${t.name}, first room ${d.name}`,
      dress: (l: Layout) => t.dress(l, deptsFor(l.rooms.map((r) => r.room.id).slice(k).concat(l.rooms.map((r) => r.room.id).slice(0, k)), {})),
    })),
  ),
];

/** Whether you can walk to somewhere within `r` tiles of `to`: the range at which the office lets
 * you talk to someone (1.6) or hire into a desk (1.1). */
function reach(nav: NavGrid, from: { x: number; y: number }, to: { x: number; y: number }, r = 0) {
  for (let dy = -r; dy <= r; dy += 0.25)
    for (let dx = -r; dx <= r; dx += 0.25) {
      const p = { x: to.x + dx, y: to.y + dy };
      if (Math.hypot(dx, dy) > r || !nav.walkable(p.x, p.y)) continue;
      const path = nav.path(from.x, from.y, p.x, p.y);
      const end = path?.[path.length - 1];
      if (end && Math.hypot(end.x - to.x, end.y - to.y) <= r + 0.3) return true;
    }
  return false;
}

/** The middle of every door tile. Doors are two tiles wide, and the walls either side pad into them. */
function doorSpots(l: Layout) {
  const spots: { x: number; y: number }[] = [];
  for (let j = 0; j < l.h; j++)
    for (let i = 0; i < l.w; i++) if (l.tiles[j * l.w + i] === T.DOOR) spots.push({ x: i + 0.5, y: j + 0.5 });
  return spots;
}

describe.each(DRESSINGS)("$name", ({ dress }) => {
  it.each(offices())("$name: everywhere you need to go is reachable", ({ l }) => {
    const look = dress(l);
    const nav = navFor(l, look);
    expect(nav.walkable(l.spawn.x, l.spawn.y)).toBe(true);
    const fail: string[] = [];
    const check = (what: string, p: { x: number; y: number }, r = 0) => {
      if (!reach(nav, l.spawn, p, r)) fail.push(`${what} at ${p.x.toFixed(2)},${p.y.toFixed(2)}`);
    };
    // Close enough to hand the chief of staff a task.
    check("reception", l.cos, 2.1);
    for (const d of doorSpots(l)) check("door", d, 0.5);
    for (const rb of l.rooms) {
      if (rb.vacant) check("the add-a-room plot", { x: (rb.x0 + rb.x1 + 1) / 2, y: (rb.y0 + rb.y1 + 1) / 2 });
      rb.slots.forEach((s, i) => {
        // Close enough to talk to whoever sits here, and to hire into it while it's free.
        check(`${rb.room.id} desk ${i}, seated`, { x: s.x + 1, y: s.y + 1.75 }, 1.6);
        check(`${rb.room.id} desk ${i}, hiring`, { x: s.x + 1, y: s.y + 2.2 }, 1.1);
        // Close enough to someone standing beside it to wave you over.
        check(`${rb.room.id} desk ${i}, waving`, { x: s.x + 2.5, y: s.y + 1.7 }, 1.6);
      });
    }
    expect(fail).toEqual([]);
  });

  it.each(offices())("$name: dressing keeps every room, desk and wall", ({ l }) => {
    const look = dress(l);
    expect(look.tiles).toEqual(l.tiles);
    expect(look.rooms).toEqual(l.rooms);
    expect([look.cos, look.reception, look.spawn, look.entrance]).toEqual([l.cos, l.reception, l.spawn, l.entrance]);
  });
});

/** Campuses from empty to large, with the rooms spread over the departments every which way. */
function campuses(): { name: string; l: Layout }[] {
  const out: { name: string; l: Layout }[] = [];
  for (const n of [0, 1, 2, 3, 5, 7, 9, 12])
    for (const pattern of [[0], [1], [3, 0, 1], [7, 2], [11, 0, 4, 1]])
      for (let k = 0; k < DEPTS.length; k++) {
        const rooms = Array.from({ length: n }, (_, i) => room(i));
        const counts = new Map(rooms.map((r, i) => [r.id, pattern[i % pattern.length]]));
        // Rotated, and every third room piled into the first department, so buildings differ in size.
        const ids = rooms.map((r) => r.id);
        const depts = deptsFor(ids.slice(k).concat(ids.slice(0, k)), {});
        rooms.forEach((r, i) => i % 3 === 0 && depts.set(r.id, DEPTS[k].id));
        out.push({ name: `${n} rooms, agents ${pattern.join("/")}, rotation ${k}`, l: campusLayout(rooms, counts, depts) });
      }
  return out;
}

// Each campus check walks the whole map (1.5–2 s idle); a busy machine pushes some past vitest's
// 5 s default, which was the occasional flaky run.
describe("the campus", { timeout: 30_000 }, () => {
  it.each(campuses())("$name: everywhere you need to go is reachable", ({ l }) => {
    const nav = navFor(l);
    expect(nav.walkable(l.spawn.x, l.spawn.y)).toBe(true);
    const fail: string[] = [];
    const check = (what: string, p: { x: number; y: number }, r = 0) => {
      if (!reach(nav, l.spawn, p, r)) fail.push(`${what} at ${p.x.toFixed(2)},${p.y.toFixed(2)}`);
    };
    check("reception", l.cos, 2.1);
    for (const d of doorSpots(l)) check("door", d, 0.5);
    for (const a of l.amenities ?? []) check(`${a.dept} amenity`, { x: (a.x0 + a.x1 + 1) / 2, y: (a.y0 + a.y1 + 1) / 2 }, 1);
    for (const rb of l.rooms) {
      if (rb.vacant) check(`${rb.room.id} plot`, { x: (rb.x0 + rb.x1 + 1) / 2, y: (rb.y0 + rb.y1 + 1) / 2 });
      rb.slots.forEach((s, i) => {
        check(`${rb.room.id} desk ${i}, seated`, { x: s.x + 1, y: s.y + 1.75 }, 1.6);
        check(`${rb.room.id} desk ${i}, hiring`, { x: s.x + 1, y: s.y + 2.2 }, 1.1);
        check(`${rb.room.id} desk ${i}, waving`, { x: s.x + 2.5, y: s.y + 1.7 }, 1.6);
      });
    }
    expect(fail).toEqual([]);
  });

  it.each(campuses())("$name: every building joins the paths, without cutting across the lawn", ({ l }) => {
    // Flood from the lobby over every tile but walls and grass: paths, doorways and floors.
    const at = (i: number, j: number) => l.tiles[j * l.w + i];
    const seen = new Uint8Array(l.w * l.h);
    const start = [Math.floor(l.cos.x), Math.floor(l.cos.y) - 1];
    const stack = [start];
    seen[start[1] * l.w + start[0]] = 1;
    while (stack.length) {
      const [i, j] = stack.pop()!;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const [ni, nj] = [i + di, j + dj];
        const t = at(ni, nj);
        if (ni < 0 || nj < 0 || ni >= l.w || nj >= l.h || seen[nj * l.w + ni] || t === T.WALL || t === T.VOID || t === CT.GRASS) continue;
        seen[nj * l.w + ni] = 1;
        stack.push([ni, nj]);
      }
    }
    const missed: string[] = [];
    for (let j = 0; j < l.h; j++)
      for (let i = 0; i < l.w; i++) {
        const t = at(i, j);
        if (t !== T.WALL && t !== T.VOID && t !== CT.GRASS && !seen[j * l.w + i]) missed.push(`${i},${j} (tile ${t})`);
      }
    expect(missed).toEqual([]);
  });

  it.each(campuses())("$name: every path between two buildings ends at a door both ways", ({ l }) => {
    const at = (i: number, j: number) => (i < 0 || j < 0 || i >= l.w || j >= l.h ? T.WALL : l.tiles[j * l.w + i]);
    const ends: string[] = [];
    // A stub is a path two tiles wide that runs one way only; the plaza and main path are wider.
    for (const [di, dj, si, sj] of [[1, 0, 0, 1], [0, 1, 1, 0]] as const)
      for (let j = 0; j < l.h; j++)
        for (let i = 0; i < l.w; i++) {
          // How thick the path is here, across the way it runs: a stub is exactly two tiles thick.
          const thick = (x: number, y: number) => {
            let n = 0;
            for (let d = -3; d <= 3; d++) if (at(x + si * d, y + sj * d) === CT.PATH) n++;
            return n;
          };
          const stub = (x: number, y: number) =>
            at(x, y) === CT.PATH && thick(x, y) === 2 && (at(x + si, y + sj) === CT.PATH || at(x - si, y - sj) === CT.PATH);
          if (!stub(i, j) || stub(i - di, j - dj)) continue;
          // From its first tile to its last: what's beyond each end?
          let k = 0;
          while (stub(i + di * (k + 1), j + dj * (k + 1))) k++;
          const before = at(i - di, j - dj);
          const after = at(i + di * (k + 1), j + dj * (k + 1));
          for (const [t, x, y] of [[before, i - di, j - dj], [after, i + di * (k + 1), j + dj * (k + 1)]])
            if (t !== T.DOOR && t !== CT.PATH) ends.push(`${x},${y} (tile ${t})`);
        }
    expect(ends).toEqual([]);
  });

  it.each(campuses().filter((_, i) => i % 8 === 0))("$name: you can walk up to every piece of furniture", ({ l }) => {
    // Everywhere you can stand, on a quarter-tile grid, flooding out from where you start.
    const nav = navFor(l);
    const S = 4;
    const [gw, gh] = [l.w * S, l.h * S];
    const seen = new Uint8Array(gw * gh);
    const ok = (i: number, j: number) => i >= 0 && j >= 0 && i < gw && j < gh && !seen[j * gw + i] && nav.walkable((i + 0.5) / S, (j + 0.5) / S);
    const start = [Math.floor(l.spawn.x * S), Math.floor(l.spawn.y * S)];
    const stack = [start];
    seen[start[1] * gw + start[0]] = 1;
    while (stack.length) {
      const [i, j] = stack.pop()!;
      for (const [ni, nj] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]])
        if (ok(ni, nj)) {
          seen[nj * gw + ni] = 1;
          stack.push([ni, nj]);
        }
    }
    const near = (x0: number, y0: number, x1: number, y1: number, r: number) => {
      for (let j = Math.max(0, Math.floor((y0 - r) * S)); j < Math.min(gh, Math.ceil((y1 + r) * S)); j++)
        for (let i = Math.max(0, Math.floor((x0 - r) * S)); i < Math.min(gw, Math.ceil((x1 + r) * S)); i++) {
          if (!seen[j * gw + i]) continue;
          const [px, py] = [(i + 0.5) / S, (j + 0.5) / S];
          if (Math.hypot(Math.max(x0 - px, 0, px - x1), Math.max(y0 - py, 0, py - y1)) <= r) return true;
        }
      return false;
    };
    const onWall = (p: { x: number; y: number }) => l.tiles[Math.floor(p.y) * l.w + Math.floor(p.x)] === T.WALL;
    const missed = l.props.filter((p) => !onWall(p) && !near(p.x, p.y, p.x + p.w, p.y + p.h, 1)).map((p) => `${p.kind} at ${p.x},${p.y}`);
    expect(missed).toEqual([]);
  });

  it.each(campuses())("$name: a crescent-moon bench on the Dreamscape, solid like the other benches", ({ l }) => {
    const moon = l.props.filter((p) => p.kind === "moon-bench");
    expect(moon).toHaveLength(1);
    expect(moon[0]).toMatchObject({ w: 2, h: 1, blocks: true });
    expect(l.props.filter((p) => p.kind === "bench").length).toBeGreaterThan(0);
  });

  it.each(campuses())("$name: every studio's and amenity's plate hangs over its own doorway", ({ l }) => {
    const at = (x: number, y: number) => l.tiles[Math.floor(y) * l.w + Math.floor(x)];
    const off: string[] = [];
    // A plate is centred on a door two tiles wide: the tiles either side of its x are doors.
    const check = (what: string, x: number, y: number) => {
      if (at(x - 0.5, y) !== T.DOOR || at(x + 0.5, y) !== T.DOOR) off.push(`${what} at ${x},${y}`);
    };
    for (const rb of l.rooms) if (!rb.vacant) check(rb.room.name, rb.sign.x, rb.sign.y);
    for (const sg of l.signs ?? []) if (Object.values(AMENITY).some((a) => a.name === sg.text)) check(sg.text, sg.x, sg.y);
    expect(off).toEqual([]);
  });

  it("puts every room in its department's building, with a free desk", () => {
    const rooms = [room(0), room(1), room(2)];
    const depts = new Map([["r0", "sound" as const], ["r1", "sound" as const], ["r2", "lounge" as const]]);
    const l = campusLayout(rooms, new Map([["r0", 4], ["r1", 0], ["r2", 2]]), depts);
    const box = (id: string) => l.rooms.find((r) => r.room.id === id)!;
    expect(box("r0").slots.length).toBeGreaterThanOrEqual(5);
    expect(box("r1").slots.length).toBeGreaterThanOrEqual(1);
    // Same building: the same zone.
    const zone = (id: string) => l.zones![box(id).y0 * l.w + box(id).x0];
    expect(zone("r0")).toBe(ZONE.sound);
    expect(zone("r1")).toBe(ZONE.sound);
    expect(zone("r2")).toBe(ZONE.lounge);
    // A plot for a new studio in every building.
    expect(l.rooms.filter((r) => r.vacant)).toHaveLength(4);
  });
});

describe("layout", () => {
  it("gives every room a desk per agent plus a free one", () => {
    const rooms = [room(0), room(1), room(2)];
    const l = layoutOffice(rooms, new Map([["r0", 0], ["r1", 3], ["r2", 9]]));
    const slots = (id: string) => l.rooms.find((r) => r.room.id === id)!.slots.length;
    expect(slots("r0")).toBeGreaterThanOrEqual(1);
    expect(slots("r1")).toBeGreaterThanOrEqual(4);
    expect(slots("r2")).toBeGreaterThanOrEqual(10);
  });
});

/** A campus with `per` studios in each department, `agents` agents in each studio. */
function campusOf(per: number, agents = 0) {
  const rooms = Array.from({ length: per * DEPTS.length }, (_, i) => room(i));
  const depts = new Map(rooms.map((r, i) => [r.id, DEPTS[i % DEPTS.length].id]));
  return campusLayout(rooms, new Map(rooms.map((r) => [r.id, agents])), depts);
}

/** CSS px per art px, fitted to the Product Owner's screen: 1512 × 800 pt clear of the bars, at dpr 2. */
const fitted = (l: Layout) => fitScale(l.w, l.h, 1512, 800, 2) / 2;

describe("a campus that fits the screen", () => {
  it("is at most 76 × 40 tiles with one studio in each department, or just one studio", () => {
    for (const l of [campusOf(1), campusOf(1, 1), campusLayout([room(0)], new Map([["r0", 2]]), new Map([["r0", "performance"]]))]) {
      expect(l.w).toBeLessThanOrEqual(76);
      expect(l.h).toBeLessThanOrEqual(40);
      // So people are about 50 pt tall.
      expect(fitted(l)).toBeGreaterThanOrEqual(1.25);
    }
  });

  it("grows sideways: the same height from none to three studios in each department, however busy", () => {
    const h = campusOf(0).h;
    for (const per of [0, 1, 2, 3]) for (const agents of [0, 1, 3, 8]) expect(campusOf(per, agents).h).toBe(h);
    expect(campusOf(3).w).toBeGreaterThan(campusOf(1).w);
  });

  it("still fits at 1 CSS px per art px or more with eight studios", () => {
    for (const agents of [0, 1, 2]) expect(fitted(campusOf(2, agents))).toBeGreaterThanOrEqual(1);
  });

  it("keeps every other studio where it is when one studio grows", () => {
    const rooms = Array.from({ length: 12 }, (_, i) => room(i));
    const depts = new Map(rooms.map((r, i) => [r.id, DEPTS[i % DEPTS.length].id]));
    for (const base of [0, 2])
      for (const grow of rooms) {
        const before = campusLayout(rooms, new Map(rooms.map((r) => [r.id, base])), depts);
        const after = campusLayout(rooms, new Map(rooms.map((r) => [r.id, r === grow ? base + 6 : base])), depts);
        const box = (l: Layout, id: string) => l.rooms.find((r) => r.room.id === id)!;
        for (const r of rooms) {
          if (r === grow) continue;
          // The same building, and the same row in it (the rows are at fixed heights).
          expect(after.zones![box(after, r.id).y0 * after.w + box(after, r.id).x0], r.id).toBe(before.zones![box(before, r.id).y0 * before.w + box(before, r.id).x0]);
          expect(box(after, r.id).y0, r.id).toBe(box(before, r.id).y0);
        }
      }
  });

  it("keeps the landscape shape", () => {
    for (const per of [0, 1, 2]) {
      const l = campusOf(per);
      expect(l.w / l.h).toBeGreaterThan(1.5);
      expect(l.w / l.h).toBeLessThan(2.4);
    }
  });
});

describe("fitting the map to the window", () => {
  it("fits in quarter steps, the whole map with a margin, never above 2 CSS px per art px", () => {
    const s = fitScale(73, 38, 1512, 800, 2);
    expect(s * 4).toBe(Math.floor(s * 4));
    expect((73 + 2) * 16 * s).toBeLessThanOrEqual(1512 * 2);
    expect((38 + 2) * 16 * s).toBeLessThanOrEqual(800 * 2);
    expect(fitScale(10, 8, 3000, 2000, 2)).toBe(4);
    expect(fitScale(10, 8, 3000, 2000, 1)).toBe(2);
    expect(fitScale(500, 300, 400, 300, 2)).toBe(0.5);
  });

  it("with no panels, fits as it always has: the whole area", () => {
    for (const [w, h, aw, ah, dpr] of [[73, 38, 1512, 800, 2], [76, 40, 1280, 696, 2], [76, 40, 1728, 1013, 2], [30, 20, 900, 600, 1]])
      expect(fitView(w, h, aw, ah, dpr)).toEqual({ scale: fitScale(w, h, aw, ah, dpr), rect: { x: 0, y: 0, w: aw, h: ah } });
    expect(fitScale(73, 38, 1512, 800, 2, [])).toBe(fitScale(73, 38, 1512, 800, 2));
  });

  it("makes room for a tall panel at the side by taking width", () => {
    // The Team list down the left: the map fits in what's beside it, and centres there.
    const team = { x: 0, y: 12, w: 304, h: 760 };
    const v = fitView(76, 40, 1512, 796, 2, [team]);
    expect(v.rect).toEqual({ x: 304, y: 0, w: 1512 - 304, h: 796 });
    expect(v.scale).toBeLessThanOrEqual(fitScale(76, 40, 1512, 796, 2));
    expect((76 + 2) * 16 * v.scale).toBeLessThanOrEqual(v.rect.w * 2);
  });

  it("makes room for a short panel at the top by taking height", () => {
    // The slim inbox, top right: the map fits under it, the full width of the window.
    const inbox = { x: 1512 - 304, y: 0, w: 304, h: 110 };
    const v = fitView(76, 40, 1512, 796, 2, [inbox]);
    expect(v.rect).toEqual({ x: 0, y: 110, w: 1512, h: 796 - 110 });
    expect((40 + 2) * 16 * v.scale).toBeLessThanOrEqual(v.rect.h * 2);
  });

  it("makes room for two panels at once, overlapping neither", () => {
    const team = { x: 0, y: 12, w: 304, h: 760 };
    const inbox = { x: 1512 - 304, y: 0, w: 304, h: 360 };
    const v = fitView(76, 40, 1512, 796, 2, [team, inbox]);
    const clear = (p: { x: number; y: number; w: number; h: number }) =>
      v.rect.x >= p.x + p.w || v.rect.x + v.rect.w <= p.x || v.rect.y >= p.y + p.h || v.rect.y + v.rect.h <= p.y;
    expect(clear(team) && clear(inbox)).toBe(true);
    expect(v.rect.x).toBe(304);
    // The map, at that scale and centred in the free space, stays inside it.
    expect((76 + 2) * 16 * v.scale).toBeLessThanOrEqual(v.rect.w * 2);
    expect((40 + 2) * 16 * v.scale).toBeLessThanOrEqual(v.rect.h * 2);
  });

  it("keeps the smallest scale in the largest free space when none can hold the map", () => {
    // Panels leave only slivers: even the smallest scale overflows them. The map stays at that scale,
    // centred in the biggest sliver (by area), instead of growing to the whole window's fit under the panels.
    const panels = [
      { x: 0, y: 0, w: 560, h: 380 },
      { x: 600, y: 0, w: 600, h: 400 },
      { x: 0, y: 420, w: 1200, h: 380 },
    ];
    const v = fitView(500, 300, 1200, 800, 2, panels);
    expect(v.scale).toBe(0.5);
    expect(v.rect).toEqual({ x: 0, y: 380, w: 600, h: 40 });
    // Panels covering everything: the whole area.
    expect(fitView(76, 40, 1200, 800, 2, [{ x: 0, y: 0, w: 1200, h: 800 }])).toEqual(fitView(76, 40, 1200, 800, 2));
  });

  it("opens fitted, and refits when the window or the map changes size while fitted", () => {
    // How the world opens: fitted, so its scale is the fit, whatever that is now.
    let zoom = FIT;
    expect(zoomScale(zoom, fitScale(73, 38, 1512, 800, 2))).toBe(2.5);
    // A smaller window, or a bigger map: still fitted, at the new fit.
    expect(zoomScale(zoom, fitScale(73, 38, 1200, 700, 2))).toBe(fitScale(73, 38, 1200, 700, 2));
    expect(zoomScale(zoom, fitScale(110, 38, 1512, 800, 2))).toBe(fitScale(110, 38, 1512, 800, 2));
    // Zooming out while fitted, with no level smaller than the fit, stays fitted.
    expect(zoomStep(zoom, -1, 1.75)).toBe(FIT);
  });

  it("leaves fit mode on zooming in, and comes back on zooming out past the fit or on Fit", () => {
    // In: the smallest level bigger than the fit, which then stays put when the window changes.
    let zoom = zoomStep(FIT, 1, 2.5);
    expect(ZOOM_LEVELS[zoom]).toBe(3);
    expect(zoomScale(zoom, 1.75)).toBe(3);
    zoom = zoomStep(zoom, 1, 2.5);
    expect(ZOOM_LEVELS[zoom]).toBe(4);
    // Out: back to 3, then past it (2 is no bigger than the fit) to fitted.
    zoom = zoomStep(zoom, -1, 2.5);
    expect(ZOOM_LEVELS[zoom]).toBe(3);
    expect(zoomStep(zoom, -1, 2.5)).toBe(FIT);
    // A small map fits big: zooming out from the smallest level fits it again.
    expect(zoomStep(0, -1, 0.75)).toBe(FIT);
    expect(zoomStep(1, -1, 0.75)).toBe(0);
    // The Fit button, from anywhere.
    expect(zoomStep(4, 0, 2.5)).toBe(FIT);
    // Each step goes one way only: out from fitted at 2.5 goes to 2, and in from there to 3.
    expect(ZOOM_LEVELS[zoomStep(FIT, -1, 2.5)]).toBe(2);
    expect(ZOOM_LEVELS[zoomStep(0, 1, 2.5)]).toBe(3);
    expect(zoomStep(0, -1, 2.5)).toBe(0);
    for (const fit of [0.75, 1.5, 2, 2.5, 3.25, 4])
      for (const z of [FIT, 0, 1, 2, 3, 4, 5]) {
        const now = zoomScale(z, fit);
        expect(zoomScale(zoomStep(z, 1, fit), fit)).toBeGreaterThanOrEqual(now);
        expect(zoomScale(zoomStep(z, -1, fit), fit)).toBeLessThanOrEqual(now);
      }
    // Zoomed in as far as it goes, in does nothing.
    expect(zoomStep(ZOOM_LEVELS.length - 1, 1, 2.5)).toBe(ZOOM_LEVELS.length - 1);
  });
});

// QA (Agent 06), Phase 3 batch 3A (D42): decoration spots as the World uses them. The World puts
// decorations on the theme-dressed layout (`look`), not the bare one, so every check here goes
// through each campus theme's dressing; and walking, rooms, stops, trophy cases and staff spots are
// worked out from the undecorated look, which applying decorations must never disturb.
describe("decoration spots on every campus mix, through every campus theme's dressing", { timeout: 60_000 }, () => {
  const CAMPUS_THEMES = THEMES.filter((t) => t.campus);
  const blockedCells = (nav: NavGrid) => Array.from((nav as unknown as { blocked: Uint8Array }).blocked).join("");
  /** Every kind of value, in every spot at once: each starter, one item of each other way of getting
   * one (an achievement, an event), the whole catalogue mixed one per spot, people, characters, junk. */
  const sample = [
    ...DECORATIONS.filter((d) => d.unlock === "starter"),
    DECORATIONS.find((d) => d.unlock.startsWith("achievement:"))!,
    DECORATIONS.find((d) => d.unlock.startsWith("season:"))!,
  ];
  const fills = (spots: DecorSpot[]): Record<string, string>[] => [
    ...sample.map((d) => Object.fromEntries(spots.map((s) => [s.id, `item:${d.id}`]))),
    Object.fromEntries(spots.map((s, i) => [s.id, `item:${DECORATIONS[i % DECORATIONS.length].id}`])),
    Object.fromEntries(spots.map((s) => [s.id, "person:@cos"])),
    Object.fromEntries(spots.map((s) => [s.id, "standee:crew:s01"])),
    Object.fromEntries(spots.map((s) => [s.id, "poster:nope:zz"])),
    Object.fromEntries(spots.map((s) => [s.id, "plush:office-originals:o03"])),
    Object.fromEntries(spots.map((s) => [s.id, "item:no-such-thing"])),
  ];

  it("Summer (not a campus) has no spots, dressed or not", () => {
    const summer = THEMES.find((t) => !t.campus)!;
    for (const { l } of offices().filter((_, i) => i % 5 === 0)) {
      expect((l as Partial<CampusLayout>).decor).toBeUndefined();
      expect((summer.dress(l, new Map()) as Partial<CampusLayout>).decor).toBeUndefined();
    }
  });

  it.each(campuses())("$name: every spot is a blocking prop's footprint in every dressing", ({ l }) => {
    const c = l as CampusLayout;
    expect(c.decor.length).toBeGreaterThanOrEqual(9);
    const fail: string[] = [];
    for (const t of CAMPUS_THEMES) {
      const look = t.dress(l, deptsFor(l.rooms.map((r) => r.room.id), {}));
      for (const d of c.decor) {
        const at = look.props.filter((p) => p.x === d.x && p.y === d.y && p.w === d.w && p.h === d.h && p.blocks);
        if (at.length !== 1) fail.push(`${t.id} ${d.id}: ${at.length} blocking props on its footprint`);
        // Nothing else blocking overlaps the footprint (so a decoration can't hide half of something).
        const overlap = look.props.filter((p) => p.blocks && !at.includes(p) && p.x < d.x + d.w && d.x < p.x + p.w && p.y < d.y + d.h && d.y < p.y + p.h);
        if (overlap.length) fail.push(`${t.id} ${d.id}: overlaps ${overlap.map((p) => p.kind).join(", ")}`);
        // Not a door tile.
        if (l.tiles[d.y * l.w + d.x] === T.DOOR) fail.push(`${t.id} ${d.id}: on a door`);
      }
    }
    expect(fail).toEqual([]);
  });

  it.each(campuses().filter((_, i) => i % 4 === 0))("$name: any decoration leaves tiles, rooms, walking, stops, cases and staff identical", ({ l }) => {
    const c = l as CampusLayout;
    for (const t of CAMPUS_THEMES) {
      const look = t.dress(l, deptsFor(l.rooms.map((r) => r.room.id), {}));
      const tiles = look.tiles.join(",");
      const rooms = JSON.stringify(look.rooms);
      const propsBefore = JSON.stringify(look.props);
      const nav = navFor(l, look);
      const cells = blockedCells(nav);
      // As the World computes them, from the undecorated look.
      const spots = performSpots(l, look, nav);
      const cases = trophyCases(look).map(caseSpot);
      const staff = staffSpots(l, look, nav, spots);
      for (const decor of fills(c.decor)) {
        const { props, placed } = applyDecor(look.props, c.decor, decor);
        const decorated = { ...look, props };
        const nav2 = navFor(l, decorated);
        expect(blockedCells(nav2), t.id).toBe(cells);
        expect(decorated.tiles.join(","), t.id).toBe(tiles);
        expect(JSON.stringify(decorated.rooms), t.id).toBe(rooms);
        // Trophy cases are never a spot, so they keep their place (and identity, for the World's indexOf).
        expect(trophyCases(decorated), t.id).toEqual(trophyCases(look));
        expect(trophyCases(decorated).every((p, i) => p === trophyCases(look)[i]), t.id).toBe(true);
        // Stops and staff found with the decorated nav are where they were (the World keeps the undecorated look).
        expect(performSpots(l, look, nav2), t.id).toEqual(spots);
        expect(staffSpots(l, look, nav2, spots), t.id).toEqual(staff);
        // No decoration is drawn where its prop wasn't hidden: every placed spot hid exactly one prop.
        for (const pl of placed) expect(props.filter((p) => p.kind === hiddenKind(pl.spot.id)), `${t.id} ${pl.spot.id}`).toHaveLength(1);
      }
      expect(JSON.stringify(look.props), "applyDecor changed the look in place").toBe(propsBefore);
      expect(trophyCases(look).map(caseSpot)).toEqual(cases);
    }
  });

  it.each(campuses().filter((_, i) => i % 10 === 0))("$name: no spot sits on a perform stop, a trophy case's viewing spot or a staff spot", ({ l }) => {
    const c = l as CampusLayout;
    const look = THEMES.find((t) => t.campus)!.dress(l, deptsFor(l.rooms.map((r) => r.room.id), {}));
    const nav = navFor(l, look);
    const spots = performSpots(l, look, nav);
    const standing = [...spots, ...trophyCases(look).map(caseSpot), ...staffSpots(l, look, nav, spots)];
    const inside = (d: DecorSpot, p: { x: number; y: number }) => p.x >= d.x && p.x <= d.x + d.w && p.y >= d.y && p.y <= d.y + d.h;
    const fail = c.decor.flatMap((d) => standing.filter((p) => inside(d, p)).map((p) => `${d.id} at ${p.x},${p.y}`));
    expect(fail).toEqual([]);
    // The showcase stop (played from between the fan-corner standees) is there.
    expect(spots.some((s) => s.stop === "showcase")).toBe(true);
  });
});

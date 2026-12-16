// QA (Agent 06): edge cases for the agency game and the agency staff that the feature tests don't
// cover: campuses whose studios are all in one building, Summer's dream house (no game, no staff),
// E-focus clashes (staff standing where you'd press E for something else), helper limits, toasts in
// off mode and on ties, and the catalogue's helpers.

import { describe, expect, it } from "vitest";
import type { GameView, Room } from "../api";
import { DEPTS } from "../campus/departments";
import { campusLayout } from "../campus/layout";
import { handOut } from "../characters/looks";
import { dreamHouse, layoutOffice } from "../office/layout";
import { navFor } from "../office/nav";
import { THEMES } from "../themes";
import { CITIES, FIRSTS, STOPS, TOUR, achievement, earnedCount, isCity, stopsDone } from "./achievements";
import { STAFF, kindLabel, staffAtDesks, staffKey, staffSpots } from "./staff";
import { caseSpot, performSpots, trophyCases } from "./stops";
import { nextToasts } from "./toasts";

const room = (i: number): Room => ({ id: `r${i}`, name: `room ${i}`, original: `room ${i}`, path: `/r${i}`, kind: "repo", color: null, areas: [] });
const campusThemes = THEMES.filter((t) => t.campus);

function build(t: (typeof THEMES)[number], n: number, agents: number, dept: (i: number) => string) {
  const rooms = Array.from({ length: n }, (_, i) => room(i));
  const counts = new Map(rooms.map((r) => [r.id, agents]));
  const depts = new Map(rooms.map((r, i) => [r.id, dept(i) as (typeof DEPTS)[number]["id"]]));
  const l = campusLayout(rooms, counts, depts);
  const look = t.dress(l, depts);
  const nav = navFor(l, look);
  return { l, look, nav };
}

describe.each(campusThemes.map((t) => ({ name: t.name, t })))("$name, every studio in one building", ({ t }) => {
  for (const d of DEPTS)
    for (const n of [1, 6])
      it(`${n} rooms all in ${d.id}: every stop, case and staff member is still placed and reachable`, () => {
        const { l, look, nav } = build(t, n, 3, () => d.id);
        const spots = performSpots(l, look, nav);
        expect(new Set(spots.map((s) => s.stop))).toEqual(new Set(STOPS));
        const staff = staffSpots(l, look, nav, spots);
        expect(staff.map((s) => s.id).sort()).toEqual(STAFF.map((s) => s.id).sort());
        for (const s of staff) expect(nav.path(l.spawn.x, l.spawn.y, s.x, s.y), s.id).not.toBeNull();
        expect(trophyCases(look)).toHaveLength(2);
      });
});

describe.each(campusThemes.map((t) => ({ name: t.name, t })))("$name, nobody stands where E means something else", ({ t }) => {
  for (const n of [0, 4, 9])
    it(`${n} rooms: staff stand clear of the trophy cases, the chief of staff, reception and every desk chair`, () => {
      const { l, look, nav } = build(t, n, 3, (i) => DEPTS[i % DEPTS.length].id);
      const staff = staffSpots(l, look, nav, performSpots(l, look, nav));
      const cases = trophyCases(look).map(caseSpot);
      const chairs = l.rooms.flatMap((b) => b.slots.map((s) => ({ x: s.x + 1, y: s.y + 1.5 })));
      for (const s of staff) {
        for (const c of cases) expect(Math.hypot(c.x - s.x, c.y - s.y), `${s.id} vs trophy case`).toBeGreaterThanOrEqual(1.2);
        expect(Math.hypot(l.cos.x - s.x, l.cos.y - s.y), `${s.id} vs chief of staff`).toBeGreaterThanOrEqual(1.2);
        expect(Math.hypot(l.reception.x - s.x, l.reception.y - s.y), `${s.id} vs reception`).toBeGreaterThanOrEqual(1.2);
        expect(Math.hypot(l.spawn.x - s.x, l.spawn.y - s.y), `${s.id} vs where you start`).toBeGreaterThanOrEqual(1);
        for (const c of chairs) expect(Math.hypot(c.x - s.x, c.y - s.y), `${s.id} vs a desk chair`).toBeGreaterThanOrEqual(1);
      }
    });
});

describe("Summer's dream house", () => {
  it("has no tour stops, trophy cases or staff", () => {
    const summer = THEMES.find((t) => t.id === "summer")!;
    expect(summer.campus).toBe(false);
    const rooms = [room(0), room(1)];
    const l = layoutOffice(rooms, new Map([["r0", 2], ["r1", 1]]));
    const look = dreamHouse(l);
    const nav = navFor(l, look);
    expect(performSpots(l, look, nav)).toEqual([]);
    expect(trophyCases(look)).toEqual([]);
    expect(staffSpots(l, look, nav)).toEqual([]);
    expect(isCity("summer")).toBe(false);
  });
});

describe("staff at desks, limits", () => {
  const h = (kind: string, running = true) => ({ id: kind, task: "", kind, running, startedAt: 0, updatedAt: 0 });
  it("only counts the helpers drawn beside a desk", () => {
    const a = { id: "a", name: "A", role: "worker" as const, helpers: [h("Explore"), h("Explore"), h("Explore"), h("qa-engineer")] };
    expect(staffAtDesks([a]).size).toBe(0);
    expect(staffAtDesks([a], 4).get("qa-engineer")).toEqual({ agentId: "a", agentName: "A", helper: 3 });
  });
  it("copes with agents that have no helpers list", () => {
    expect(staffAtDesks([{ id: "a", name: "A", role: "worker", helpers: undefined as never }]).size).toBe(0);
  });
  it("names odd helper kinds in words", () => {
    expect(kindLabel("")).toBe("Helper");
    expect(kindLabel("---")).toBe("Helper");
    expect(kindLabel("code_reviewer")).toBe("Code reviewer");
    for (const s of STAFF) expect(kindLabel(s.id)).toBe(s.role);
  });
});

describe("staff looks", () => {
  it("dresses the staff from what you and your agents aren't wearing", () => {
    const ids = Array.from({ length: 12 }, (_, i) => `c${i}`);
    const people = handOut(["@you", "@cos", "Otto", "Wren"], {}, ids);
    const staff = handOut(STAFF.map((s) => staffKey(s.id)), people, ids);
    expect(Object.keys(staff)).toHaveLength(7);
    const all = [...Object.values(people), ...Object.values(staff)];
    expect(new Set(all).size).toBe(all.length);
    expect(staffKey("qa-engineer")).toBe("@staff:qa-engineer");
  });
});

const game = (milestones: Record<string, number>, mode: GameView["mode"] = "on"): GameView => ({ mode, milestones, tour: {}, visited: [], welcomed: true, unlocked: {}, openAll: false });

describe("toasts, more cases", () => {
  it("passes over what's earned while the game is off, and doesn't announce it once it's back on", () => {
    const off = nextToasts([], game({ debut: 1 }, "off"), false);
    expect(off).toEqual({ show: [], seen: ["debut"] });
    expect(nextToasts(off.seen, game({ debut: 1 }, "on"), false).show).toEqual([]);
  });
  it("orders ties by id, and keeps what it has seen when a snapshot lacks the game", () => {
    expect(nextToasts([], game({ makeover: 5, debut: 5 }), false).show).toEqual(["debut", "makeover"]);
    expect(nextToasts(["debut"], undefined, false)).toEqual({ show: [], seen: ["debut"] });
  });
  it("announces held-back ones in quiet mode as seen, not later", () => {
    const held = nextToasts([], game({ debut: 1 }), true);
    const quiet = nextToasts(held.seen, game({ debut: 1 }, "quiet"), true);
    expect(quiet.seen).toEqual(["debut"]);
    expect(nextToasts(quiet.seen, game({ debut: 1 }), false).show).toEqual([]);
  });
});

describe("catalogue helpers", () => {
  it("has as many achievements as each trophy case has slots (8 Firsts, 7 Tour)", () => {
    expect(FIRSTS).toHaveLength(8);
    expect(TOUR).toHaveLength(7);
  });
  it("counts what's earned, per set", () => {
    const g = game({ debut: 1, "tour-finale": 2, "sold-out": 3, nonsense: 4 });
    expect(earnedCount(g, FIRSTS)).toBe(1);
    expect(earnedCount(g, TOUR)).toBe(2);
    expect(earnedCount(null, FIRSTS)).toBe(0);
    expect(earnedCount(undefined, TOUR)).toBe(0);
  });
  it("knows the cities and each city's stops", () => {
    for (const c of CITIES) expect(isCity(c.id)).toBe(true);
    expect(isCity("")).toBe(false);
    const g = { ...game({}), tour: { dream: ["finale"] } };
    expect(stopsDone(g, "dream")).toEqual(["finale"]);
    expect(stopsDone(g, "midnight")).toEqual([]);
    expect(stopsDone(null, "dream")).toEqual([]);
  });
  it("looks achievements up by id", () => {
    expect(achievement("debut")?.name).toBe("Debut");
    expect(achievement("tour-showcase")?.name).toBe("Pop-up showcase");
    expect(achievement("nope")).toBeUndefined();
  });
});

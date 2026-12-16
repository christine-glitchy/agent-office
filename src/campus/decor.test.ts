// Decoration spots (D42): each is an existing blocking prop's footprint on every campus, and
// whatever stands there, the tiles, the rooms and where you can walk stay exactly as they were.

import { describe, expect, it } from "vitest";
import type { Room } from "../api";
import { DEPTS, deptsFor } from "./departments";
import { type CampusLayout, campusLayout } from "./layout";
import { DECORATIONS, EXTRAS, SPOTS, type Shown, applyDecor, available, decorKey, decorNear, hiddenKind, howToGet, listed, resolve, seasonal, unlockLine, unlockedBy, whereIs } from "./decor";
import { EVENTS } from "./season";
import { navFor } from "../office/nav";
import { caseSpot, performSpots, trophyCases } from "../game/stops";
import { FIRSTS, TOUR } from "../game/achievements";

const room = (i: number): Room => ({ id: `r${i}`, name: `room ${i}`, original: `room ${i}`, path: `/r${i}`, kind: "repo", color: null, areas: [] });

/** Campuses from empty to large, buildings of different sizes (as layout.test.ts builds them). */
function campuses(): { name: string; l: CampusLayout }[] {
  const out: { name: string; l: CampusLayout }[] = [];
  for (const n of [0, 1, 3, 7, 12])
    for (const pattern of [[0], [3, 0, 1], [11, 0, 4, 1]])
      for (let k = 0; k < DEPTS.length; k++) {
        const rooms = Array.from({ length: n }, (_, i) => room(i));
        const counts = new Map(rooms.map((r, i) => [r.id, pattern[i % pattern.length]]));
        const ids = rooms.map((r) => r.id);
        const depts = deptsFor(ids.slice(k).concat(ids.slice(0, k)), {});
        rooms.forEach((r, i) => i % 3 === 0 && depts.set(r.id, DEPTS[k].id));
        out.push({ name: `${n} rooms, agents ${pattern.join("/")}, rotation ${k}`, l: campusLayout(rooms, counts, depts) });
      }
  return out;
}

const blocked = (nav: ReturnType<typeof navFor>) => Array.from((nav as unknown as { blocked: Uint8Array }).blocked).join("");

/** Every kind of value, valid or not, in every spot. */
const VALUES = [
  ...DECORATIONS.map((d) => `item:${d.id}`),
  "standee:crew:s01",
  "poster:s02",
  "plush:office-originals:o01",
  "person:@you",
  "person:@cos",
  "item:no-such-thing",
  "person:@nobody",
  "garbage",
  "",
];

describe("decoration spots", { timeout: 30_000 }, () => {
  it("are listed once each, with ids the backend accepts", () => {
    const ids = SPOTS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]{1,32}$/);
    expect(ids.length).toBeLessThanOrEqual(32);
  });

  it.each(campuses())("$name: every spot is a blocking prop's footprint, showing that prop by default", ({ l }) => {
    expect(l.decor.length).toBeGreaterThanOrEqual(9);
    expect(new Set(l.decor.map((d) => d.id)).size).toBe(l.decor.length);
    for (const d of l.decor) {
      const p = l.props.find((q) => q.x === d.x && q.y === d.y && q.w === d.w && q.h === d.h && q.blocks);
      expect(p, d.id).toBeDefined();
      expect([d.w, d.h]).toEqual([1, 1]);
      if (d.default.startsWith("prop:")) expect(`prop:${p!.kind}`).toBe(d.default);
      else expect(p!.kind).toBe("standee");
      // A spot is never a door, a desk or a studio plot.
      for (const rb of l.rooms) {
        for (const s of rb.slots) expect(d.x >= s.x && d.x <= s.x + 1 && d.y >= s.y && d.y <= s.y + 1, `${d.id} on a desk`).toBe(false);
        if (rb.vacant) expect(d.x > rb.x0 && d.x < rb.x1 && d.y > rb.y0 && d.y < rb.y1, `${d.id} on a plot`).toBe(false);
      }
    }
    // The fan corner's standees default to you and the chief of staff, as drawn today.
    const byId = new Map(l.decor.map((d) => [d.id, d]));
    expect(byId.get("cafe-fan-left")?.default).toBe("person:@you");
    expect(byId.get("cafe-fan-right")?.default).toBe("person:@cos");
    for (const st of l.standees ?? []) expect(l.decor.some((d) => d.x === st.x && d.y === st.y)).toBe(true);
    // Out of the layout's key: decorating never rebuilds the map.
    expect(l.key).not.toContain("decor");
  });

  it.each(campuses())("$name: whatever stands in the spots, tiles, rooms and walking are identical", ({ l }) => {
    const tiles = l.tiles.join(",");
    const rooms = JSON.stringify(l.rooms);
    const props = JSON.stringify(l.props);
    const before = blocked(navFor(l));
    for (const v of VALUES) {
      const decor = Object.fromEntries(l.decor.map((d) => [d.id, v]));
      const out = applyDecor(l.props, l.decor, decor);
      expect(out.props.length).toBe(l.props.length);
      expect(blocked(navFor(l, { ...l, props: out.props }))).toBe(before);
      out.props.forEach((p, i) => {
        const q = l.props[i];
        expect([p.x, p.y, p.w, p.h, !!p.blocks]).toEqual([q.x, q.y, q.w, q.h, !!q.blocks]);
      });
    }
    // Nothing was changed in place.
    expect(l.tiles.join(",")).toBe(tiles);
    expect(JSON.stringify(l.rooms)).toBe(rooms);
    expect(JSON.stringify(l.props)).toBe(props);
  });
});

describe("applyDecor", () => {
  const l = campusLayout([room(0)], new Map([["r0", 1]]), new Map());

  it("changes nothing with no decorations, defaults, or values it can't read", () => {
    expect(applyDecor(l.props, l.decor, {}).placed).toEqual([]);
    expect(applyDecor(l.props, l.decor, undefined).props).toBe(l.props);
    expect(applyDecor(l.props, l.decor, { "cafe-fan-left": "person:@you", "cafe-fan-right": "person:@cos" }).placed).toEqual([]);
    expect(applyDecor(l.props, l.decor, { "exec-plant": "item:nope", "lobby-fame": "what", "lobby-waiting": "prop:lamp" }).placed).toEqual([]);
    // Ids it doesn't know are ignored (and kept by the backend).
    expect(applyDecor(l.props, l.decor, { "future-spot": "item:star-lantern" }).placed).toEqual([]);
  });

  it("hides the spot's own prop and says what stands there instead", () => {
    const { props, placed } = applyDecor(l.props, l.decor, { "exec-plant": "item:star-lantern", "cafe-fan-left": "person:@cos" });
    expect(Object.fromEntries(placed.map((p) => [p.spot.id, p.shown]))).toEqual({
      "exec-plant": { kind: "item", id: "star-lantern" },
      "cafe-fan-left": { kind: "person", who: "cos" },
    });
    const spot = l.decor.find((d) => d.id === "exec-plant")!;
    expect(props.filter((p) => p.kind === hiddenKind("exec-plant"))).toEqual([{ kind: hiddenKind("exec-plant"), x: spot.x, y: spot.y, w: 1, h: 1, blocks: true }]);
  });

  it("keeps an original item in one spot at a time", () => {
    const { placed } = applyDecor(l.props, l.decor, { "lobby-fame": "item:cloud-lamp", "exec-plant": "item:cloud-lamp" });
    expect(placed.map((p) => p.spot.id)).toEqual(["exec-plant"]);
  });

  it("lets the world turn down what it can't draw, which then shows the default", () => {
    const ok = (s: Shown) => s.kind !== "standee";
    expect(applyDecor(l.props, l.decor, { "exec-plant": "standee:gone" }, ok).placed).toEqual([]);
  });
});

describe("decoration values", () => {
  it("resolves each kind, and nothing else", () => {
    expect(resolve("item:fountain")).toEqual({ kind: "item", id: "fountain" });
    expect(resolve("standee:crew:s05")).toEqual({ kind: "standee", char: "crew:s05" });
    expect(resolve("poster:s05")).toEqual({ kind: "poster", char: "s05" });
    expect(resolve("plush:o01")).toEqual({ kind: "plush", char: "o01" });
    expect(resolve("person:@you")).toEqual({ kind: "person", who: "you" });
    for (const bad of ["", "item:", "item:../x", "standee:", "standee:a b", "person:you", "hat:x", ":x", null, undefined]) expect(resolve(bad as string)).toBeNull();
  });

  it("knows where an original item stands", () => {
    expect(whereIs({ "lobby-fame": "item:mirror-ball" }, "item:mirror-ball")).toBe("lobby-fame");
    expect(whereIs({ "lobby-fame": "item:mirror-ball" }, "item:fountain")).toBeNull();
    // Characters can stand anywhere, as often as you like.
    expect(whereIs({ "lobby-fame": "standee:s01" }, "standee:s01")).toBeNull();
  });

  it("has a stable key", () => {
    expect(decorKey({ b: "1", a: "2" })).toBe(decorKey({ a: "2", b: "1" }));
    expect(decorKey({})).toBe(decorKey(undefined));
  });
});

describe("the catalogue", () => {
  it("has six starters and four earned through campus play, each from an achievement that exists", () => {
    expect(DECORATIONS.filter((d) => d.unlock === "starter")).toHaveLength(6);
    const earned = DECORATIONS.filter((d) => d.unlock.startsWith("achievement:"));
    expect(earned).toHaveLength(4);
    const ids = new Set([...FIRSTS, ...TOUR].map((a) => a.id));
    for (const d of earned) {
      expect(d.unlock).toMatch(/^achievement:/);
      expect(ids.has(d.unlock.slice(12)), d.unlock).toBe(true);
      expect(d.earn).toBeTruthy();
    }
    expect(new Set(EXTRAS.map((e) => e.id)).size).toBe(EXTRAS.length);
  });

  it("makes starters, earned items and everything (once opened) available", () => {
    const ball = DECORATIONS.find((d) => d.id === "mirror-ball")!;
    const lantern = DECORATIONS.find((d) => d.id === "star-lantern")!;
    expect(available(lantern, null)).toBe(true);
    expect(available(ball, { mode: "on", unlocked: {} })).toBe(false);
    expect(available(ball, { mode: "off", unlocked: { "mirror-ball": 1 } })).toBe(true);
    expect(available(ball, { mode: "on", openAll: true })).toBe(true);
  });

  it("lists unearned items in On and Quiet, and only what's available when the game is Off", () => {
    expect(listed({ mode: "on" })).toHaveLength(DECORATIONS.length);
    expect(listed({ mode: "quiet" })).toHaveLength(DECORATIONS.length);
    expect(listed({ mode: "off", unlocked: { fountain: 1 } }).map((d) => d.id)).toEqual([...DECORATIONS.filter((d) => d.unlock === "starter").map((d) => d.id), "fountain"]);
  });

  it("names what an achievement unlocked, once it's unlocked", () => {
    expect(unlockedBy("tour-fan-meeting", { unlocked: { "mirror-ball": 5 } }).map((e) => e.id)).toEqual(["mirror-ball"]);
    expect(unlockedBy("tour-fan-meeting", { unlocked: {} })).toEqual([]);
    expect(unlockedBy("debut", { unlocked: { "mirror-ball": 5 } })).toEqual([]);
  });

  it("has eight items that arrive with the four events, two each, saying when", () => {
    const events = new Set<string>(EVENTS.map((e) => e.id));
    const items = DECORATIONS.filter(seasonal);
    expect(items).toHaveLength(8);
    expect(DECORATIONS.filter((d) => d.unlock !== "starter" && !d.unlock.startsWith("achievement:") && !seasonal(d))).toEqual([]);
    for (const d of items) {
      expect(events.has(d.unlock.slice(7)), d.unlock).toBe(true);
      expect(d.earn).toMatch(/^Arrives with /);
      expect(howToGet(d)).toBe(d.earn);
    }
    expect(howToGet(DECORATIONS.find((d) => d.id === "mirror-ball")!)).toBe("Earn it: Play a show at the lounge karaoke");
  });

  it("makes an event's items available only once they've arrived, or everything's open", () => {
    const globe = DECORATIONS.find((d) => d.unlock === "season:year-end-awards")!;
    expect(available(globe, null)).toBe(false);
    expect(available(globe, { mode: "on", unlocked: {} })).toBe(false);
    expect(available(globe, { mode: "off", unlocked: { [globe.id]: 1 } })).toBe(true);
    expect(available(globe, { mode: "quiet", openAll: true })).toBe(true);
    expect(listed({ mode: "off", unlocked: {} }).some(seasonal)).toBe(false);
    expect(listed({ mode: "on" }).filter(seasonal)).toHaveLength(8);
  });

  it("never toasts an event's items", () => {
    const g = { unlocked: Object.fromEntries(DECORATIONS.filter(seasonal).map((d) => [d.id, 1])) };
    for (const e of EVENTS) {
      expect(unlockedBy(e.id, g)).toEqual([]);
      expect(unlockLine(e.id, g)).toBeUndefined();
    }
  });

  it("adds a line to the achievement's toast for what it unlocked, unless everything's open", () => {
    expect(unlockLine("tour-fan-meeting", { unlocked: { "mirror-ball": 5 } })).toMatch(/^New decoration: Mirror ball\./);
    expect(unlockLine("tour-fan-meeting", { unlocked: { "mirror-ball": 5 }, openAll: true })).toBeUndefined();
    expect(unlockLine("debut", { unlocked: { "mirror-ball": 5 } })).toBeUndefined();
  });
});

describe("reaching a spot with E", { timeout: 30_000 }, () => {
  // As the world decides, without people: a tour stop within 1.1 or a trophy case within 1.4 is in
  // reach first, and a decoration takes over only right up against it (decorNear).
  const focus = (l: CampusLayout, stops: { x: number; y: number }[], cases: { x: number; y: number }[], x: number, y: number) => {
    const contested = stops.some((s) => Math.hypot(s.x - x, s.y - y) < 1.1) || cases.some((c) => Math.hypot(c.x - x, c.y - y) < 1.4);
    return { contested, spot: decorNear(l.decor, x, y, contested)?.id ?? null };
  };

  it.each(campuses().filter((_, i) => i % 7 === 0))("$name: every spot can be decorated from somewhere you can walk to, and stops keep their own ground", ({ l }) => {
    const nav = navFor(l);
    const stops = performSpots(l, l, nav);
    const cases = trophyCases(l).map(caseSpot);
    for (const d of l.decor) {
      // Somewhere walkable and reachable, a fair patch of it (at least 0.15 tile²), where E decorates this spot.
      let area = 0;
      let at: { x: number; y: number } | null = null;
      for (let y = d.y - 1.2; y <= d.y + d.h + 1.2; y += 0.05)
        for (let x = d.x - 1.2; x <= d.x + d.w + 1.2; x += 0.05)
          if (nav.walkable(x, y) && focus(l, stops, cases, x, y).spot === d.id) {
            area += 0.0025;
            at ??= { x, y };
          }
      expect(area, d.id).toBeGreaterThanOrEqual(0.15);
      const path = nav.path(l.spawn.x, l.spawn.y, at!.x, at!.y);
      expect(path && Math.hypot(path[path.length - 1].x - at!.x, path[path.length - 1].y - at!.y) < 0.3, d.id).toBe(true);
    }
    // A stop keeps everything within 0.9 of where you perform (its reach is 1.1).
    for (const s of stops)
      for (let y = s.y - 0.9; y <= s.y + 0.9; y += 0.05)
        for (let x = s.x - 0.9; x <= s.x + 0.9; x += 0.05) if (Math.hypot(x - s.x, y - s.y) < 0.9) expect(decorNear(l.decor, x, y, true), `${s.stop} at ${x},${y}`).toBeNull();
  });
});

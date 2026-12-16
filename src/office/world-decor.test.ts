// QA regression tests for Phase 3 batch 3A (D42): decorations as the World draws them, driven through
// setData()/setDecor() exactly as Office.tsx drives them, with no real canvas (the same stubs as
// world-emotes.test.ts: every 2D call is a no-op). The World's furniture, standees, stops, cases, staff
// and focus are private, so they're read through `as any` (a test-only peek).
//
// No character collection is loaded here, so any `standee:`, `poster:` or `plush:` value can't be
// resolved: exactly the "unresolvable value shows the spot's default" case.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Agent, GameView, Room } from "../api";
import type { CampusLayout } from "../campus/layout";

vi.mock("../api", async (orig) => ({
  ...(await orig<typeof import("../api")>()),
  api: { characterPacks: async () => [], setCharacterName: vi.fn() },
}));

function fakeCtx(): CanvasRenderingContext2D {
  const store: Record<string | symbol, unknown> = {};
  const noop = () => undefined;
  return new Proxy(store, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === "getImageData" || k === "createImageData")
        return (...a: number[]) => {
          const [w, h] = a.length >= 4 ? [a[2], a[3]] : [a[0], a[1]];
          return { data: new Uint8ClampedArray(Math.max(0, w * h * 4)), width: w, height: h };
        };
      if (k === "measureText") return (s: string) => ({ width: String(s).length * 6, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 });
      if (k === "createLinearGradient" || k === "createRadialGradient" || k === "createPattern") return () => ({ addColorStop: noop });
      if (k === "getTransform") return () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
      return noop;
    },
    set(t, k, v) {
      t[k] = v;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}

function fakeCanvas() {
  const ctx = fakeCtx();
  return {
    width: 0,
    height: 0,
    style: {} as Record<string, string>,
    getContext: () => ctx,
    toDataURL: () => "data:fake",
    remove: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1200, height: 800, right: 1200, bottom: 800, x: 0, y: 0 }),
  };
}

type WorldT = import("./world").World;
let World: typeof import("./world").World;
let setTheme: typeof import("./art").setTheme;
let SPOTS: typeof import("../campus/decor").SPOTS;
let DECORATIONS: typeof import("../campus/decor").DECORATIONS;
let clock = 1_000_000;

beforeAll(async () => {
  vi.stubGlobal("document", { createElement: () => fakeCanvas(), fonts: undefined });
  vi.stubGlobal("window", { addEventListener: () => undefined, removeEventListener: () => undefined });
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("devicePixelRatio", 2);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("requestAnimationFrame", () => 1);
  vi.stubGlobal("cancelAnimationFrame", () => undefined);
  vi.spyOn(performance, "now").mockImplementation(() => clock);
  ({ World } = await import("./world"));
  ({ setTheme } = await import("./art"));
  ({ SPOTS, DECORATIONS } = await import("../campus/decor"));
});
afterAll(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const ROOMS: Room[] = [
  { id: "r1", name: "Sync", original: "sync", path: "/x/sync", kind: "repo", color: null, areas: [] },
  { id: "r2", name: "Site", original: "site", path: "/x/site", kind: "repo", color: null, areas: [] },
];

const COS: Agent = {
  id: "cos",
  name: "Mina",
  roomId: "",
  role: "cos",
  managed: false,
  title: "",
  task: "",
  state: "idle",
  brief: null,
  activity: null,
  prompt: null,
  updatedAt: 0,
  unread: false,
  area: null,
  helpers: [],
  ask: null,
  desk: null,
  work: 0,
  blocked: false,
  screens: [],
};

const GAME = (mode: GameView["mode"] = "on", over: Partial<GameView> = {}): GameView => ({
  mode,
  milestones: {},
  tour: {},
  visited: [],
  welcomed: true,
  unlocked: {},
  openAll: false,
  ...over,
});

function makeWorld(theme = "dream", events: Record<string, unknown> = {}) {
  setTheme(theme as Parameters<typeof setTheme>[0]);
  const host = { appendChild: () => undefined, clientWidth: 1200, clientHeight: 800 } as unknown as HTMLElement;
  const ev = { onArea: vi.fn(), onFocus: vi.fn(), onDecor: vi.fn(), onBook: vi.fn(), onStaff: vi.fn(), onPerform: vi.fn(), ...events };
  const w = new World(host, ev as never);
  w.setData(ROOMS, [COS], "Mina", null, "idle");
  return { w, ev };
}

const peek = (w: WorldT) => w as any;
const spotsOf = (w: WorldT) => ((peek(w).layout as Partial<CampusLayout>).decor ?? []) as CampusLayout["decor"];
/** The standees drawn: "you"/"cos" for live ones, "img" for a frame, at their tile. */
const cutouts = (w: WorldT) => (peek(w).cutouts as { x: number; y: number; who?: string; img?: unknown }[]).map((c) => `${c.who ?? "img"}@${c.x},${c.y}`).sort();
/** The furniture as drawn: position and picture, in order. */
const furniture = (w: WorldT) => (peek(w).props as { x: number; y: number; img: unknown; trophy: string | null }[]).map((p) => ({ ...p }));
const allSpots = (w: WorldT, v: (i: number) => string) => Object.fromEntries(spotsOf(w).map((s, i) => [s.id, v(i)]));

describe("World decorations (QA, D42 / 3A)", () => {
  beforeEach(() => {
    clock = 1_000_000;
  });

  it("has every spot on a campus theme, and the fan corner shows you and the chief of staff by default", () => {
    const { w } = makeWorld("dream");
    expect(spotsOf(w).map((s) => s.id).sort()).toEqual(SPOTS.map((s) => s.id).sort());
    const l = peek(w).layout as CampusLayout;
    const fan = (id: string) => l.decor.find((d) => d.id === id)!;
    const def = [`you@${fan("cafe-fan-left").x},${fan("cafe-fan-left").y}`, `cos@${fan("cafe-fan-right").x},${fan("cafe-fan-right").y}`].sort();
    expect(cutouts(w)).toEqual(def);
    // No decorations, or each spot's own default saved, changes nothing.
    const before = furniture(w);
    w.setDecor({});
    w.setDecor({ "cafe-fan-left": "person:@you", "cafe-fan-right": "person:@cos" });
    expect(cutouts(w)).toEqual(def);
    expect(furniture(w)).toEqual(before);
    w.dispose();
  });

  it("an unresolvable standee:, poster: or plush: value shows the spot's default", () => {
    const { w } = makeWorld("dream");
    const before = furniture(w);
    const people = cutouts(w);
    for (const kind of ["standee", "poster", "plush"]) {
      w.setDecor(allSpots(w, () => `${kind}:nobody:zz`));
      expect(furniture(w), kind).toEqual(before);
      expect(cutouts(w), kind).toEqual(people);
      // Junk and unknown items as well.
      w.setDecor(allSpots(w, (i) => (i % 2 ? "item:no-such-thing" : "not a value")));
      expect(furniture(w)).toEqual(before);
      expect(cutouts(w)).toEqual(people);
    }
    w.dispose();
  });

  it("swaps a spot's prop for an item, and swapping the fan corner's standee takes its cutout away", () => {
    const { w } = makeWorld("dream");
    const before = furniture(w);
    w.setDecor({ "cafe-fan-left": "item:star-lantern", "exec-plant": "item:cloud-lamp" });
    expect(cutouts(w).filter((c) => c.startsWith("you@"))).toEqual([]);
    expect(cutouts(w).filter((c) => c.startsWith("cos@"))).toHaveLength(1);
    // Same number of drawn things, less the plant, plus two items (the standee prop has no art).
    expect(furniture(w).length).toBe(before.length - 1 + 2);
    // A person can stand in any spot, as often as you like.
    w.setDecor(allSpots(w, () => "person:@cos"));
    expect(cutouts(w).filter((c) => c.startsWith("cos@"))).toHaveLength(spotsOf(w).length);
    // "As it was": no entry brings back the defaults.
    w.setDecor({});
    expect(furniture(w)).toEqual(before);
    w.dispose();
  });

  it("keeps an item that's placed shown whatever the game mode, even if it isn't available any more", async () => {
    const { w } = makeWorld("dream");
    const before = furniture(w).length;
    w.setGame(GAME("off"));
    w.setDecor({ "lobby-fame": "item:fountain" });
    expect(furniture(w).length).toBe(before);
    const { decorSprite } = await import("../campus/decor-art");
    expect(furniture(w).some((p) => p.img === decorSprite("fountain")?.img)).toBe(true);
    const lf = spotsOf(w).find((s) => s.id === "lobby-fame")!;
    // Something stands with its bottom on the spot's bottom row.
    expect(furniture(w).some((p) => p.y === lf.y + lf.h)).toBe(true);
    w.dispose();
  });

  it("with every spot decorated, the showcase stop, trophy cases, staff spots and walking are unchanged", () => {
    const { w } = makeWorld("dream");
    w.setGame(GAME("on"));
    const nav = peek(w).nav;
    const stops = JSON.stringify(peek(w).spots);
    const cases = JSON.stringify(peek(w).cases);
    const staff = JSON.stringify((peek(w).staff as { id: string; w: { x: number; y: number } }[]).map((s) => [s.id, s.w.x, s.w.y]));
    expect((peek(w).spots as { stop: string }[]).some((s) => s.stop === "showcase")).toBe(true);
    const variants: ((i: number) => string)[] = [
      (i) => `item:${DECORATIONS[i % DECORATIONS.length].id}`,
      () => "person:@you",
      () => "standee:nobody:zz",
    ];
    for (const v of variants) {
      w.setDecor(allSpots(w, v));
      expect(peek(w).nav).toBe(nav);
      expect(JSON.stringify(peek(w).spots)).toBe(stops);
      expect(JSON.stringify(peek(w).cases)).toBe(cases);
      expect(JSON.stringify((peek(w).staff as { id: string; w: { x: number; y: number } }[]).map((s) => [s.id, s.w.x, s.w.y]))).toBe(staff);
      // Both trophy cases still drawn as the trophy cases.
      expect(furniture(w).filter((p) => p.trophy).map((p) => p.trophy).sort()).toEqual(["firsts", "tour"]);
    }
    w.dispose();
  });

  it("only a change refurnishes: the same decorations again leave the quiet tick alone", () => {
    const { w } = makeWorld("dream");
    const decor = { "exec-plant": "item:cloud-lamp", "lobby-fame": "person:@you" };
    w.setDecor(decor);
    const furnish = vi.spyOn(peek(w), "furnish");
    peek(w).dirty = false;
    for (let i = 0; i < 20; i++) w.setDecor({ ...decor });
    // In a different key order, too.
    w.setDecor({ "lobby-fame": "person:@you", "exec-plant": "item:cloud-lamp" });
    expect(furnish).not.toHaveBeenCalled();
    expect(peek(w).dirty).toBe(false);
    // A real change refurnishes once.
    w.setDecor({ ...decor, "exec-plant": "item:star-lantern" });
    expect(furnish).toHaveBeenCalledTimes(1);
    expect(peek(w).dirty).toBe(true);
    w.dispose();
  });

  it("decorations don't raise the redraw rate: an idle campus still draws at the quiet 4/s", () => {
    const { w } = makeWorld("dream");
    w.setDecor(allSpots(w, (i) => (i % 2 ? `item:${DECORATIONS[i % DECORATIONS.length].id}` : "person:@cos")));
    const tick = peek(w).tick as (now: number) => void;
    // Let the camera settle and the dirty flag clear.
    let t = 10_000;
    for (let i = 0; i < 400; i++) tick((t += 16));
    const drawn: number[] = [];
    const draw = vi.spyOn(peek(w), "draw");
    for (let i = 0; i < 125; i++) {
      tick((t += 16));
      if (draw.mock.calls.length > drawn.length) drawn.push(t);
    }
    // Two seconds of frames: about 8 draws at the quiet rate, far fewer than 12/s (24) or every frame (125).
    expect(draw.mock.calls.length).toBeGreaterThanOrEqual(6);
    expect(draw.mock.calls.length).toBeLessThanOrEqual(10);
    w.dispose();
  });

  it("E at a spot opens its picker; people, stops and open cards win", () => {
    const { w, ev } = makeWorld("dream");
    const spot = spotsOf(w).find((s) => s.id === "exec-plant")!;
    const p = peek(w).player;
    p.x = spot.x + 0.5;
    p.y = spot.y + spot.h + 0.4;
    peek(w).updateFocus();
    expect(peek(w).focus).toEqual({ kind: "decor", spot: "exec-plant", name: spot.name });
    peek(w).interact();
    expect(ev.onDecor).toHaveBeenCalledWith("exec-plant");
    // Under a card, E does nothing.
    (ev.onDecor as ReturnType<typeof vi.fn>).mockClear();
    w.setDialogOpen(true);
    peek(w).interact();
    expect(ev.onDecor).not.toHaveBeenCalled();
    w.setDialogOpen(false);
    // Standing on the showcase stop (between the fan-corner standees): the stop wins.
    w.setGame(GAME("on"));
    const show = (peek(w).spots as { stop: string; x: number; y: number }[]).find((s) => s.stop === "showcase")!;
    p.x = show.x;
    p.y = show.y;
    peek(w).updateFocus();
    expect(peek(w).focus?.kind).toBe("perform");
    w.dispose();
  });

  it("decoration spots work with the game Off too (placing doesn't need the game)", () => {
    const { w } = makeWorld("dream");
    w.setGame(GAME("off"));
    const spot = spotsOf(w).find((s) => s.id === "deck-flower-left")!;
    const p = peek(w).player;
    p.x = spot.x + 0.5;
    p.y = spot.y + spot.h + 0.4;
    peek(w).updateFocus();
    expect(peek(w).focus?.kind).toBe("decor");
    w.dispose();
  });

  it("Summer's dream house has no spots: nothing is drawn or offered, whatever is saved", () => {
    const { w } = makeWorld("summer");
    expect(peek(w).layout.campus).toBeFalsy();
    expect(spotsOf(w)).toEqual([]);
    const before = furniture(w);
    w.setDecor(Object.fromEntries(SPOTS.map((s) => [s.id, "item:star-lantern"])));
    expect(furniture(w)).toEqual(before);
    expect(cutouts(w)).toEqual([]);
    // Nowhere on the map offers "Decorate this spot".
    const l = peek(w).layout;
    const p = peek(w).player;
    for (let y = 0.5; y < l.h; y += 1)
      for (let x = 0.5; x < l.w; x += 1) {
        p.x = x + l.ox;
        p.y = y;
        peek(w).updateFocus();
        expect(peek(w).focus?.kind).not.toBe("decor");
      }
    w.dispose();
  });
});

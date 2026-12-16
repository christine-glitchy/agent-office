// QA regression tests for Phase 3 batch 2 part A (D39): the World's emote rules, driven through
// setData() exactly as Office.tsx drives it, with no real canvas. Canvas, DOM and animation frames
// are stubbed: every 2D call is a no-op, so nothing is drawn; only the World's state is checked.
// The World's emote state is private, so it's read through `as any` (a test-only peek).
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Agent, AgentState, Room } from "../api";

vi.mock("../api", async (orig) => ({
  ...(await orig<typeof import("../api")>()),
  api: { characterPacks: async () => [], setCharacterName: vi.fn() },
}));

// --- A do-nothing 2D context and canvas ---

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
let EMOTE_MS: number;
let ZZZ_AFTER_MS: number;

/** performance.now(), under the test's control. */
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
  // No frames run on their own: the tests call the World's own steps.
  vi.stubGlobal("requestAnimationFrame", () => 1);
  vi.stubGlobal("cancelAnimationFrame", () => undefined);
  vi.spyOn(performance, "now").mockImplementation(() => clock);
  ({ World } = await import("./world"));
  ({ setTheme } = await import("./art"));
  ({ EMOTE_MS, ZZZ_AFTER_MS } = await import("../characters/expressions"));
});
afterAll(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// --- Snapshots ---

const ROOMS: Room[] = [
  { id: "r1", name: "Sync", original: "sync", path: "/x/sync", kind: "repo", color: null, areas: [] },
  { id: "r2", name: "Site", original: "site", path: "/x/site", kind: "repo", color: null, areas: [] },
];

function agent(id: string, state: AgentState, over: Partial<Agent> = {}): Agent {
  return {
    id,
    name: id.toUpperCase(),
    roomId: "r1",
    role: "worker",
    managed: false,
    title: "",
    task: "",
    state,
    brief: null,
    activity: null,
    prompt: null,
    updatedAt: 0,
    unread: state === "done",
    area: null,
    helpers: [],
    ask: null,
    desk: null,
    work: 0,
    blocked: false,
    screens: [],
    ...over,
  };
}

function makeWorld(): WorldT {
  const host = { appendChild: () => undefined, clientWidth: 1200, clientHeight: 800 } as unknown as HTMLElement;
  return new World(host, { onArea: () => undefined } as never);
}

/** The emote map, as { id: emote }. */
const emotes = (w: WorldT) => Object.fromEntries([...(w as any).emotes].map(([id, e]: [string, { emote: string }]) => [id, e.emote]));
const send = (w: WorldT, agents: Agent[], cosState: "idle" | "busy" | "asking" | "brief" = "idle") => w.setData(ROOMS, agents, "Mina", null, cosState);
const sleepy = (w: WorldT) => (w as any).sleepy(clock);

describe("World emotes (QA, D39 part A)", () => {
  beforeEach(() => {
    setTheme("dream");
    clock = 1_000_000;
  });

  it("builds a World under stubs (the harness itself works)", () => {
    const w = makeWorld();
    send(w, [agent("a", "idle")]);
    expect((w as any).residents.has("a")).toBe(true);
    w.dispose();
  });

  it("fires nothing on the first snapshot, whatever states it holds", () => {
    const w = makeWorld();
    send(w, [agent("a", "working"), agent("b", "done"), agent("c", "needs_you"), agent("d", "idle"), agent("e", "starting")]);
    expect(emotes(w)).toEqual({});
  });

  it("fires nothing when the same snapshot arrives again", () => {
    const w = makeWorld();
    const snap = [agent("a", "working"), agent("b", "done"), agent("c", "idle")];
    send(w, snap);
    for (let i = 0; i < 5; i++) send(w, snap.map((a) => ({ ...a })));
    expect(emotes(w)).toEqual({});
  });

  it("fires nothing for an empty first snapshot followed by the real one (Office mounting before data)", () => {
    const w = makeWorld();
    send(w, []);
    send(w, [agent("a", "working"), agent("b", "done")]);
    expect(emotes(w)).toEqual({});
  });

  it("plays a note on idle → working and starting → working, beside the dots badge", () => {
    const w = makeWorld();
    send(w, [agent("a", "idle"), agent("b", "starting")]);
    send(w, [agent("a", "working"), agent("b", "working")]);
    expect(emotes(w)).toEqual({ a: "note", b: "note" });
  });

  it("sparkles on working → done", () => {
    const w = makeWorld();
    send(w, [agent("a", "working")]);
    send(w, [agent("a", "done")]);
    expect(emotes(w)).toEqual({ a: "sparkle" });
  });

  it("never fires for needs_you or waiting, nor on needs_you/waiting → working", () => {
    const w = makeWorld();
    send(w, [agent("a", "working"), agent("b", "idle"), agent("c", "working")]);
    send(w, [agent("a", "needs_you"), agent("b", "waiting"), agent("c", "waiting")]);
    expect(emotes(w)).toEqual({});
    send(w, [agent("a", "working"), agent("b", "working"), agent("c", "working")]);
    expect(emotes(w)).toEqual({});
  });

  it("a newer emote replaces the older (one per person)", () => {
    const w = makeWorld();
    send(w, [agent("a", "idle")]);
    send(w, [agent("a", "working")]);
    clock += 100;
    send(w, [agent("a", "done")]);
    expect(emotes(w)).toEqual({ a: "sparkle" });
    expect((w as any).emotes.get("a").start).toBe(clock);
  });

  it("someone who appears mid-session fires nothing on first sighting", () => {
    const w = makeWorld();
    send(w, [agent("a", "idle")]);
    send(w, [agent("a", "idle"), agent("new", "working")]);
    expect(emotes(w)).toEqual({});
  });

  it("prunes departed agents: their emote, last state and idle stretch go", () => {
    const w = makeWorld();
    send(w, [agent("a", "idle"), agent("b", "idle")]);
    send(w, [agent("a", "working"), agent("b", "idle")]);
    expect(emotes(w)).toEqual({ a: "note" });
    send(w, [agent("b", "idle")]);
    expect(emotes(w)).toEqual({});
    expect((w as any).prevState.has("a")).toBe(false);
    expect((w as any).idleSince.has("a")).toBe(false);
    // Coming back is a first sighting again: no note.
    send(w, [agent("a", "working"), agent("b", "idle")]);
    expect(emotes(w)).toEqual({});
  });

  it("an agent moved to a room that isn't shown counts as departed", () => {
    const w = makeWorld();
    send(w, [agent("a", "idle")]);
    send(w, [agent("a", "working", { roomId: "elsewhere" })]);
    expect(emotes(w)).toEqual({});
    expect((w as any).prevState.has("a")).toBe(false);
  });

  it("zzz: once per idle stretch, only after ZZZ_AFTER_MS, rearmed after leaving idle", () => {
    const w = makeWorld();
    send(w, [agent("a", "idle")]);
    clock += ZZZ_AFTER_MS - 1;
    sleepy(w);
    expect(emotes(w)).toEqual({});
    clock += 1;
    sleepy(w);
    expect(emotes(w)).toEqual({ a: "zzz" });
    (w as any).emotes.clear();
    clock += ZZZ_AFTER_MS * 3;
    send(w, [agent("a", "idle")]);
    sleepy(w);
    expect(emotes(w)).toEqual({}); // same stretch: no second zzz
    // Leaves idle and comes back: a new stretch, timed from its start.
    send(w, [agent("a", "working")]);
    (w as any).emotes.clear();
    send(w, [agent("a", "idle")]);
    clock += ZZZ_AFTER_MS - 1;
    sleepy(w);
    expect(emotes(w)).toEqual({});
    clock += 1;
    sleepy(w);
    expect(emotes(w)).toEqual({ a: "zzz" });
  });

  it("zzz: an idle → needs_you → idle stretch rearms too", () => {
    const w = makeWorld();
    send(w, [agent("a", "idle")]);
    clock += ZZZ_AFTER_MS;
    sleepy(w);
    expect(emotes(w)).toEqual({ a: "zzz" });
    (w as any).emotes.clear();
    send(w, [agent("a", "needs_you")]);
    send(w, [agent("a", "idle")]);
    clock += ZZZ_AFTER_MS;
    sleepy(w);
    expect(emotes(w)).toEqual({ a: "zzz" });
  });

  it("zzz: held off while the chief of staff's badge shows, then fires once it clears", () => {
    const w = makeWorld();
    const cos = agent("real-cos", "idle", { role: "cos", roomId: "hq" });
    send(w, [agent("a", "idle"), cos], "busy");
    clock += ZZZ_AFTER_MS;
    sleepy(w);
    // The worker (no badge) dozes; the chief of staff, under a "…" badge, doesn't yet.
    expect(emotes(w)).toEqual({ a: "zzz" });
    send(w, [agent("a", "idle"), cos], "idle");
    sleepy(w);
    expect(emotes(w)).toEqual({ a: "zzz", cos: "zzz" });
  });

  it("a real chief of staff reacts like anyone else, under the id 'cos'", () => {
    const w = makeWorld();
    send(w, [agent("real-cos", "idle", { role: "cos", roomId: "hq" })]);
    send(w, [agent("real-cos", "working", { role: "cos", roomId: "hq" })]);
    expect(emotes(w)).toEqual({ cos: "note" });
  });

  it("the stand-in chief of staff (no cos in the snapshot) never emotes, not even a zzz", () => {
    const w = makeWorld();
    send(w, [agent("a", "working")]);
    send(w, [agent("a", "working")]);
    expect((w as any).residents.has("cos")).toBe(true);
    expect((w as any).prevState.has("cos")).toBe(false);
    expect((w as any).idleSince.has("cos")).toBe(false);
    clock += ZZZ_AFTER_MS * 2;
    sleepy(w);
    expect(emotes(w)).toEqual({});
  });

  it("a chief of staff who goes away (stand-in takes over) loses their emote and stretch", () => {
    const w = makeWorld();
    const cos = (s: AgentState) => agent("real-cos", s, { role: "cos", roomId: "hq" });
    send(w, [cos("idle")]);
    send(w, [cos("working")]);
    expect(emotes(w)).toEqual({ cos: "note" });
    send(w, []);
    expect(emotes(w)).toEqual({});
    // Back again: a first sighting.
    send(w, [cos("idle")]);
    send(w, [cos("idle")]);
    expect(emotes(w)).toEqual({});
  });

  it("the heart: only for a show completed on its own timer, never one cut short", () => {
    const w = makeWorld();
    send(w, [agent("a", "idle")]);
    const show = () => ((w as any).show = { stop: "showcase", x: 0, y: 0, start: clock });
    show();
    (w as any).endShow(); // walked off or Esc
    expect(emotes(w)).toEqual({});
    show();
    (w as any).endShow(true);
    expect(emotes(w)).toEqual({ you: "heart" });
    // Ending a show that isn't running does nothing.
    (w as any).emotes.clear();
    (w as any).endShow(true);
    expect(emotes(w)).toEqual({});
  });

  it("the heart survives snapshots (it isn't an agent, so it's never pruned)", () => {
    const w = makeWorld();
    send(w, [agent("a", "idle")]);
    (w as any).show = { stop: "showcase", x: 0, y: 0, start: clock };
    (w as any).endShow(true);
    send(w, [agent("b", "idle")]);
    send(w, []);
    expect(emotes(w)).toEqual({ you: "heart" });
  });

  it("the tick ends a show on its timer with a heart, and walking off without one", () => {
    const w = makeWorld();
    send(w, [agent("a", "idle")]);
    const W = w as any;
    W.draw = () => undefined; // nothing to paint under stubs
    const p = W.player;
    // The rAF time and performance.now() move together, as they do in the app.
    const at = (t: number) => {
      clock = t;
      W.tick(t);
    };
    const t0 = clock;
    W.show = { stop: "showcase", x: p.x, y: p.y, start: t0 };
    W.last = t0;
    at(t0 + 1000);
    expect(W.show).not.toBeNull();
    at(t0 + 5000);
    expect(W.show).not.toBeNull(); // SHOW_MS is 5 s: still on at exactly 5 s
    at(t0 + 5001);
    expect(W.show).toBeNull();
    expect(emotes(w)).toEqual({ you: "heart" });
    W.emotes.clear();
    W.show = { stop: "showcase", x: p.x + 1, y: p.y, start: clock - 10_000 }; // stepped away, and past its time
    at(clock + 16);
    expect(W.show).toBeNull();
    expect(emotes(w)).toEqual({});
  });

  it("the tick drops an emote after EMOTE_MS", () => {
    const w = makeWorld();
    const W = w as any;
    W.draw = () => undefined;
    send(w, [agent("a", "idle")]);
    send(w, [agent("a", "working")]);
    W.last = clock;
    W.tick(clock + EMOTE_MS - 1);
    expect(emotes(w)).toEqual({ a: "note" });
    W.tick(clock + EMOTE_MS);
    expect(emotes(w)).toEqual({});
  });

  it("reloading characters (a theme change between snapshots) fires nothing", () => {
    const w = makeWorld();
    send(w, [agent("a", "working"), agent("b", "done")]);
    setTheme("midnight");
    send(w, [agent("a", "working"), agent("b", "done")]);
    expect(emotes(w)).toEqual({});
  });

  it("a fresh World (app reopened) fires nothing, whatever the last one saw", () => {
    const w1 = makeWorld();
    send(w1, [agent("a", "idle")]);
    w1.dispose();
    const w2 = makeWorld();
    send(w2, [agent("a", "working")]);
    expect(emotes(w2)).toEqual({});
  });

  it("the residents' breathing seeds come from their ids (stable across Worlds)", () => {
    const w1 = makeWorld();
    const w2 = makeWorld();
    send(w1, [agent("a", "idle"), agent("b", "idle")]);
    send(w2, [agent("a", "idle"), agent("b", "idle")]);
    const seed = (w: WorldT, id: string) => (w as any).residents.get(id).w.seed;
    expect(seed(w1, "a")).toBe(seed(w2, "a"));
    expect(seed(w1, "a")).not.toBe(seed(w1, "b"));
  });
});

describe("standing life and the emote pass, through the World (QA, D39 part A)", () => {
  beforeEach(() => {
    setTheme("dream");
    clock = 1_000_000;
  });

  it("Walker.image: still with no time, idle/blink frames on their beat, sitting untouched, missing frames fall back", async () => {
    const { idleFrame } = await import("../characters/expressions");
    const w = makeWorld();
    send(w, [agent("a", "idle")]);
    const wk = (w as any).residents.get("a").w;
    wk.home.pose = "stand";
    wk.dir = "down";
    const f = wk.frames;
    expect(wk.image(false)).toBe(f["down-0"]);
    expect(wk.image(false, null)).toBe(f["down-0"]);
    const find = (want: string) => {
      for (let t = 0; t < 30_000; t += 10) if (idleFrame(t, wk.seed) === want) return t;
      throw new Error(`no ${want}`);
    };
    for (const dir of ["down", "up", "left", "right"]) {
      wk.dir = dir;
      expect(wk.image(false, find("idle"))).toBe(f[`${dir}-idle`]);
      expect(wk.image(false, find("blink"))).toBe(f[`${dir}-blink`] ?? f[`${dir}-0`]);
      expect(wk.image(false, find("0"))).toBe(f[`${dir}-0`]);
      // Walking ignores the beat.
      expect(["1", "0", "2"].map((k) => f[`${dir}-${k}`])).toContain(wk.image(true, find("idle")));
    }
    // A frame set without idle/blink frames (an older or partial set) shows the still frame.
    wk.dir = "down";
    wk.frames = { ...f, "down-idle": undefined, "down-blink": undefined };
    expect(wk.image(false, find("idle"))).toBe(f["down-0"]);
    expect(wk.image(false, find("blink"))).toBe(f["down-0"]);
    wk.frames = f;
    // Sitting and waving keep their own two-frame loops.
    wk.home.pose = "sit";
    expect([f["sit-0"], f["sit-1"]]).toContain(wk.image(false, find("idle")));
    wk.home.pose = "wave";
    expect([f["wave-0"], f["wave-1"]]).toContain(wk.image(false, find("idle")));
  });

  for (const theme of ["pink-venom", "dream", "euphoria", "midnight", "summer"] as const)
    for (const calm of [false, true])
      it(`draws emotes last, popping or still, on ${theme}${calm ? " (Reduce Motion)" : ""}`, async () => {
        setTheme(theme);
        const { emoteSprite } = await import("../campus/art");
        const w = makeWorld();
        const W = w as any;
        W.calm = calm;
        send(w, [agent("a", "idle"), agent("b", "working"), agent("real-cos", "idle", { role: "cos", roomId: "hq" })]);
        send(w, [agent("a", "working"), agent("b", "done"), agent("real-cos", "working", { role: "cos", roomId: "hq" })]);
        W.show = { stop: "showcase", x: W.player.x, y: W.player.y, start: clock };
        W.endShow(true);
        expect(emotes(w)).toEqual({ a: "note", b: "sparkle", cos: "note", you: "heart" });
        // Record what the main canvas is asked to draw, with the alpha at the time.
        const calls: { img: unknown; w: number; h: number; alpha: number }[] = [];
        const real = W.g;
        let alpha = 1;
        W.g = new Proxy(real, {
          get(t, k) {
            if (k === "drawImage") return (img: unknown, ...a: number[]) => calls.push({ img, w: a[2] ?? -1, h: a[3] ?? -1, alpha });
            if (k === "globalAlpha") return alpha;
            const v = t[k];
            return typeof v === "function" ? v.bind(t) : v;
          },
          set(t, k, v) {
            if (k === "globalAlpha") alpha = v;
            t[k] = v;
            return true;
          },
        });
        const sprites = new Map((["note", "sparkle", "heart", "zzz"] as const).map((e) => [emoteSprite(e), e]));
        const drawn = () => calls.filter((c) => sprites.has(c.img as HTMLCanvasElement));
        // At the pop's start: half size unless calm; full alpha.
        W.draw(clock, false);
        let e = drawn();
        expect(e.map((c) => sprites.get(c.img as HTMLCanvasElement)).sort()).toEqual(["heart", "note", "note", "sparkle"]);
        // The emote pass is the very last thing drawn.
        expect(calls.slice(-e.length)).toEqual(e);
        for (const c of e) {
          const img = c.img as HTMLCanvasElement;
          expect(c.alpha).toBe(1);
          const m = c.w / img.width;
          expect(Number.isInteger(m)).toBe(true);
          expect(c.h / img.height).toBe(m);
          // dpr 2: full is 4 to 6 device px per sprite px; half is half that, rounded.
          if (calm) expect([4, 5, 6]).toContain(m);
          else expect([2, 3]).toContain(m);
        }
        // Fading: in the last half-second, full size, alpha below 1.
        calls.length = 0;
        W.draw(clock + 1750, false);
        e = drawn();
        expect(e.length).toBe(4);
        for (const c of e) {
          expect(c.alpha).toBeCloseTo(0.5);
          expect([4, 5, 6]).toContain(c.w / (c.img as HTMLCanvasElement).width);
        }
        // Afterwards, nothing.
        calls.length = 0;
        W.draw(clock + EMOTE_MS, false);
        expect(drawn()).toEqual([]);
        expect(emotes(w)).toEqual({});
        W.g = real;
      });
});

describe("D40: done → working, resting stretches and the one emote clock (QA)", () => {
  beforeEach(() => {
    setTheme("dream");
    clock = 1_000_000;
  });
  const done = (id: string, unread: boolean) => agent(id, "done", { unread });

  it("done → working plays a note, read or not", () => {
    const w = makeWorld();
    send(w, [done("a", true), done("b", false)]);
    send(w, [agent("a", "working"), agent("b", "working")]);
    expect(emotes(w)).toEqual({ a: "note", b: "note" });
  });

  it("needs_you/waiting → working still plays nothing", () => {
    const w = makeWorld();
    send(w, [agent("a", "needs_you"), agent("b", "waiting")]);
    send(w, [agent("a", "working"), agent("b", "working")]);
    expect(emotes(w)).toEqual({});
  });

  it("an unread done (✓ showing) never dozes, however long", () => {
    const w = makeWorld();
    send(w, [agent("a", "working")]);
    send(w, [done("a", true)]);
    (w as any).emotes.clear(); // the sparkle
    expect((w as any).idleSince.has("a")).toBe(false);
    for (let i = 0; i < 6; i++) {
      clock += ZZZ_AFTER_MS;
      send(w, [done("a", true)]);
      sleepy(w);
    }
    expect(emotes(w)).toEqual({});
  });

  it("once read, the zzz comes ten minutes later, not at once (an old result starts the clock when read)", () => {
    const w = makeWorld();
    send(w, [done("a", true)]); // an hour-old result, unread, at app start
    clock += 60 * 60 * 1000;
    send(w, [done("a", false)]); // read now
    sleepy(w);
    expect(emotes(w)).toEqual({});
    clock += ZZZ_AFTER_MS - 1;
    send(w, [done("a", false)]);
    sleepy(w);
    expect(emotes(w)).toEqual({});
    clock += 1;
    sleepy(w);
    expect(emotes(w)).toEqual({ a: "zzz" });
  });

  it("a read done seen on the first snapshot starts its stretch then", () => {
    const w = makeWorld();
    send(w, [done("a", false)]);
    clock += ZZZ_AFTER_MS - 1;
    sleepy(w);
    expect(emotes(w)).toEqual({});
    clock += 1;
    sleepy(w);
    expect(emotes(w)).toEqual({ a: "zzz" });
  });

  it("zzz once per resting stretch, for read done as for idle", () => {
    const w = makeWorld();
    send(w, [done("a", false), agent("b", "idle")]);
    clock += ZZZ_AFTER_MS;
    sleepy(w);
    expect(emotes(w)).toEqual({ a: "zzz", b: "zzz" });
    (w as any).emotes.clear();
    for (let i = 0; i < 4; i++) {
      clock += ZZZ_AFTER_MS;
      send(w, [done("a", false), agent("b", "idle")]);
      sleepy(w);
    }
    expect(emotes(w)).toEqual({});
  });

  it("done+read → idle starts a new stretch (with its own zzz, timed from the change)", () => {
    const w = makeWorld();
    send(w, [done("a", false)]);
    clock += ZZZ_AFTER_MS;
    sleepy(w);
    expect(emotes(w)).toEqual({ a: "zzz" });
    (w as any).emotes.clear();
    clock += 5000;
    send(w, [agent("a", "idle")]);
    sleepy(w);
    expect(emotes(w)).toEqual({});
    clock += ZZZ_AFTER_MS - 1;
    sleepy(w);
    expect(emotes(w)).toEqual({});
    clock += 1;
    sleepy(w);
    expect(emotes(w)).toEqual({ a: "zzz" });
  });

  it("idle → done+read also starts a new stretch, and a new unread reply ends one", () => {
    const w = makeWorld();
    send(w, [agent("a", "idle")]);
    clock += ZZZ_AFTER_MS - 1000;
    send(w, [done("a", false)]);
    clock += 1000;
    sleepy(w);
    expect(emotes(w)).toEqual({}); // the clock restarted at the change
    send(w, [done("a", true)]); // a new reply, unread
    expect((w as any).idleSince.has("a")).toBe(false);
  });

  /** Runs the tick at frame time `frame`, with performance.now() at `perf`. */
  const tickAt = (w: WorldT, frame: number, perf: number) => {
    clock = perf;
    (w as any).tick(frame);
  };
  const ticking = (w: WorldT) => {
    const W = w as any;
    W.draw = () => undefined;
    W.zzzChecked = 0;
    W.last = clock;
  };

  for (const [name, offset] of [
    ["lags performance.now() by a minute (headless preview)", -60_000],
    ["lags it by a frame", -16],
    ["matches it", 0],
    ["leads it by a frame", 16],
  ] as const)
    it(`the tick's zzz check works when rAF time ${name}`, () => {
      const w = makeWorld();
      send(w, [agent("a", "idle"), done("b", false)]);
      ticking(w);
      const t0 = clock;
      // A tick a second for ten minutes less a second: no zzz yet.
      for (let p = t0 + 1000; p < t0 + ZZZ_AFTER_MS; p += 1000) tickAt(w, p + offset, p);
      expect(emotes(w)).toEqual({});
      // At ten minutes (within a second's check) both doze, and the zzz shows for its 2 s.
      tickAt(w, t0 + ZZZ_AFTER_MS + 1000 + offset, t0 + ZZZ_AFTER_MS + 1000);
      expect(emotes(w)).toEqual({ a: "zzz", b: "zzz" });
      tickAt(w, t0 + ZZZ_AFTER_MS + 2500 + offset, t0 + ZZZ_AFTER_MS + 2500);
      expect(emotes(w)).toEqual({ a: "zzz", b: "zzz" });
      tickAt(w, t0 + ZZZ_AFTER_MS + 3200 + offset, t0 + ZZZ_AFTER_MS + 3200);
      expect(emotes(w)).toEqual({});
      // ... and only once.
      for (let p = t0 + ZZZ_AFTER_MS + 4000; p < t0 + 3 * ZZZ_AFTER_MS; p += 5000) tickAt(w, p + offset, p);
      expect(emotes(w)).toEqual({});
    });

  it("the tick's zzz check works when rAF time is stuck under a second (frozen virtual time)", () => {
    const w = makeWorld();
    send(w, [agent("a", "idle")]);
    ticking(w);
    const t0 = clock;
    for (let p = t0 + 1000; p <= t0 + ZZZ_AFTER_MS + 1000; p += 1000) tickAt(w, 500, p);
    expect(emotes(w)).toEqual({ a: "zzz" });
  });

  it("a note survives its full 2 s on the tick when rAF time lags performance.now()", () => {
    const w = makeWorld();
    send(w, [agent("a", "idle")]);
    ticking(w);
    send(w, [agent("a", "working")]);
    const t0 = clock;
    tickAt(w, t0 - 60_000 + 1900, t0 + 1900);
    expect(emotes(w)).toEqual({ a: "note" });
    tickAt(w, t0 - 60_000 + 2000, t0 + 2000);
    expect(emotes(w)).toEqual({});
  });

  // Was a bug (QA, D40): the show timer compared the frame time with a start from performance.now(),
  // so while rAF time lagged (the headless preview) a show never ended and no heart came. Fixed by
  // timing the show on the World's clock.
  it("a show ends with a heart after 5 s even when rAF time lags performance.now()", () => {
    const w = makeWorld();
    send(w, [agent("a", "idle")]);
    ticking(w);
    const W = w as any;
    const t0 = clock;
    W.show = { stop: "showcase", x: W.player.x, y: W.player.y, start: t0 };
    tickAt(w, t0 - 60_000 + 5100, t0 + 5100);
    expect(W.show).toBeNull();
    expect(emotes(w)).toEqual({ you: "heart" });
  });
});

describe("resize repaints at once (QA, blank-canvas race)", () => {
  beforeEach(() => {
    setTheme("dream");
    clock = 1_000_000;
  });

  /** Spies on draw(), noting the canvas size at each call. */
  const spyDraw = (w: WorldT) => {
    const W = w as any;
    const calls: { w: number; h: number; now: number }[] = [];
    W.draw = (now: number) => calls.push({ w: W.cv.width, h: W.cv.height, now });
    return calls;
  };

  it("with a layout, a size change repaints synchronously at the new size, before any tick", () => {
    const w = makeWorld();
    const W = w as any;
    send(w, [agent("a", "idle")]);
    expect(W.layout).not.toBeNull();
    const calls = spyDraw(w);
    W.host.clientWidth = 900;
    W.host.clientHeight = 500;
    W.resize();
    expect(calls).toHaveLength(1);
    // dpr is 2 under the stubs.
    expect(calls[0]).toMatchObject({ w: 1800, h: 1000, now: clock });
    // It also still asks the next tick for a redraw.
    expect(W.dirty).toBe(true);
    // Every size change repaints, including a shrink back.
    W.host.clientWidth = 1200;
    W.host.clientHeight = 800;
    W.resize();
    expect(calls).toHaveLength(2);
    expect(calls[1]).toMatchObject({ w: 2400, h: 1600 });
  });

  it("with no layout yet (before the first snapshot), resize doesn't draw", () => {
    const w = makeWorld();
    const W = w as any;
    expect(W.layout).toBeNull();
    const calls = spyDraw(w);
    W.host.clientWidth = 700;
    W.resize();
    expect(calls).toHaveLength(0);
    expect(W.cv.width).toBe(1400);
    expect(W.dirty).toBe(true);
  });

  it("the real draw() runs from resize under the stubs without throwing, on every theme", () => {
    for (const theme of ["pink-venom", "dream", "euphoria", "midnight", "summer"] as const) {
      setTheme(theme);
      const w = makeWorld();
      const W = w as any;
      send(w, [agent("a", "idle"), agent("b", "working")]);
      W.host.clientWidth = 640;
      W.host.clientHeight = 480;
      expect(() => W.resize(), theme).not.toThrow();
      w.dispose();
    }
  });
});

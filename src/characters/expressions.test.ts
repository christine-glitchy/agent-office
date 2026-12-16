import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { AgentState } from "../api";
import { EMOTE_MS, ZZZ_AFTER_MS, emoteFor, emotePhase, idleFrame, resting, seedOf } from "./expressions";

// The backend, faked for the pack frames below: one original test collection, never the real pack.
const characterPacks = vi.fn();
vi.mock("../api", () => ({ api: { characterPacks: (...a: unknown[]) => characterPacks(...a), setCharacterName: vi.fn() } }));

/** Samples idleFrame for one seed from t0 for `ms`, every `step` ms. */
function sample(seed: number, ms: number, step = 50, t0 = 0) {
  const out: { t: number; f: ReturnType<typeof idleFrame> }[] = [];
  for (let t = t0; t < t0 + ms; t += step) out.push({ t, f: idleFrame(t, seed) });
  return out;
}

/** The [start, end) runs of frame `f` in a sample. */
function runs(s: ReturnType<typeof sample>, f: "idle" | "blink") {
  const out: [number, number][] = [];
  let start: number | null = null;
  for (const p of s) {
    if (p.f === f && start === null) start = p.t;
    if (p.f !== f && start !== null) {
      out.push([start, p.t]);
      start = null;
    }
  }
  return out;
}

const SEEDS = [0, 1, 2, 7, 42, 1234, -5, 987654321, 2 ** 31 - 1];

describe("breathing and blinking (idleFrame)", () => {
  it("is still most of the time", () => {
    for (const seed of SEEDS) {
      const s = sample(seed, 120_000);
      const still = s.filter((p) => p.f === "0").length / s.length;
      expect(still).toBeGreaterThan(0.7);
    }
  });

  it("breathes for about 0.8 s every 4 to 6 s", () => {
    for (const seed of SEEDS) {
      const r = runs(sample(seed, 120_000), "idle").slice(1, -1); // whole runs only
      expect(r.length).toBeGreaterThan(18);
      for (const [a, b] of r) expect(b - a).toBe(800);
      for (let i = 1; i < r.length; i++) {
        const gap = r[i][0] - r[i - 1][0];
        expect(gap).toBeGreaterThanOrEqual(4000);
        expect(gap).toBeLessThanOrEqual(6000);
      }
    }
  });

  it("blinks for about 300 ms every 3 to 7 s, never during a breath", () => {
    for (const seed of SEEDS) {
      const s = sample(seed, 120_000);
      const r = runs(s, "blink").slice(1, -1);
      expect(r.length).toBeGreaterThan(18);
      for (const [a, b] of r) expect(b - a).toBe(300);
      for (let i = 1; i < r.length; i++) {
        const gap = r[i][0] - r[i - 1][0];
        expect(gap).toBeGreaterThanOrEqual(3000);
        expect(gap).toBeLessThanOrEqual(7000);
      }
      // A blink is always next to still frames, never straight out of or into a breath.
      s.forEach((p, i) => {
        if (p.f !== "blink") return;
        expect(s[i - 1]?.f ?? "0").not.toBe("idle");
        expect(s[i + 1]?.f ?? "0").not.toBe("idle");
      });
    }
  });

  it("is seen by the quiet redraw: every breath for 3 or 4 ticks, every blink for 1 or 2, never 0", () => {
    // Quiet redraws come every 250 ms, or every 16 frames (about 266.7 ms) on a 60 Hz display.
    for (const tick of [250, 16000 / 60])
      for (const seed of SEEDS)
        for (const offset of [0, 60, 125, 249]) {
          const ticks: { t: number; f: ReturnType<typeof idleFrame> }[] = [];
          for (let i = 0; i * tick < 60_000; i++) ticks.push({ t: offset + i * tick, f: idleFrame(offset + i * tick, seed) });
          const count = (f: "idle" | "blink") => {
            const out: number[] = [];
            let n = 0;
            for (const p of ticks) {
              if (p.f === f) n++;
              else if (n) {
                out.push(n);
                n = 0;
              }
            }
            return out.slice(1); // the first run may have started before the sample
          };
          const idle = count("idle");
          const blinks = count("blink");
          expect(idle.length).toBeGreaterThanOrEqual(7);
          for (const n of idle) expect([3, 4]).toContain(n);
          for (const n of blinks) expect([1, 2]).toContain(n);
          // Never 0: as many blinks are seen as there are cycles (one blink per cycle).
          const fine = runs(sample(seed, 60_000, 10, offset), "blink").filter(([a, b]) => b <= offset + 60_000 - tick && a >= offset + tick);
          const seen = fine.filter(([a, b]) => ticks.some((p) => p.t >= a && p.t < b));
          expect(fine.length).toBeGreaterThanOrEqual(8);
          expect(seen.length).toBe(fine.length);
        }
  });

  it("gives each id a stable seed (seedOf)", () => {
    expect(seedOf("ana")).toBe(seedOf("ana"));
    expect(Number.isInteger(seedOf("ana"))).toBe(true);
    expect(seedOf("ana")).not.toBe(seedOf("bo"));
    expect(Number.isInteger(seedOf(""))).toBe(true);
    const seeds = new Set(["@you", "@cos", "ana", "bo", "dee", "helper-1", "helper-2"].map(seedOf));
    expect(seeds.size).toBe(7);
    // People with different ids are out of step.
    const a = sample(seedOf("ana"), 30_000).map((p) => p.f).join();
    const b = sample(seedOf("bo"), 30_000).map((p) => p.f).join();
    expect(a).not.toBe(b);
  });

  it("is the same every time for the same seed and time", () => {
    for (const seed of SEEDS) for (let t = 0; t < 20_000; t += 137) expect(idleFrame(t, seed)).toBe(idleFrame(t, seed));
  });

  it("puts different people out of step", () => {
    const frames = SEEDS.map((seed) => sample(seed, 60_000).map((p) => p.f).join(","));
    expect(new Set(frames).size).toBe(SEEDS.length);
    // At no moment is the whole room breathing at once.
    for (let t = 0; t < 60_000; t += 50) {
      const n = SEEDS.filter((seed) => idleFrame(t, seed) === "idle").length;
      expect(n).toBeLessThan(SEEDS.length);
    }
  });

  it("copes with real clock times, negative times and odd input", () => {
    const now = 1_765_000_000_000;
    for (const seed of SEEDS) {
      const r = runs(sample(seed, 30_000, 50, now), "idle").slice(1, -1);
      expect(r.length).toBeGreaterThanOrEqual(3);
      expect(["0", "idle", "blink"]).toContain(idleFrame(-12_345, seed));
    }
    expect(idleFrame(NaN, 3)).toBe("0");
    expect(idleFrame(Infinity, 3)).toBe("0");
  });
});

describe("which emote fires (emoteFor)", () => {
  const STATES: AgentState[] = ["starting", "working", "waiting", "needs_you", "done", "idle"];

  it("fires nothing on a first sighting (app start, reload)", () => {
    for (const next of STATES) {
      expect(emoteFor(undefined, next, 0)).toBeNull();
      expect(emoteFor(undefined, next, ZZZ_AFTER_MS * 2)).toBeNull();
    }
  });

  it("plays a note when an agent starts working", () => {
    expect(emoteFor("starting", "working", 0)).toBe("note");
    expect(emoteFor("idle", "working", 0)).toBe("note");
    expect(emoteFor("idle", "working", ZZZ_AFTER_MS)).toBe("note");
    // D40: an agent that has replied stays `done` until it works again.
    expect(emoteFor("done", "working", 0)).toBe("note");
    expect(emoteFor("done", "working", ZZZ_AFTER_MS)).toBe("note");
  });

  it("sparkles when an agent finishes", () => {
    expect(emoteFor("working", "done", 0)).toBe("sparkle");
  });

  it("sleeps after ten minutes idle, not before", () => {
    expect(emoteFor("idle", "idle", ZZZ_AFTER_MS - 1)).toBeNull();
    expect(emoteFor("idle", "idle", ZZZ_AFTER_MS)).toBe("zzz");
    expect(emoteFor("idle", "idle", ZZZ_AFTER_MS * 3)).toBe("zzz");
    // Only a stretch that was already idle: becoming idle isn't sleeping.
    expect(emoteFor("working", "idle", ZZZ_AFTER_MS)).toBeNull();
    expect(emoteFor("done", "idle", ZZZ_AFTER_MS)).toBeNull();
    expect(emoteFor("idle", "done", ZZZ_AFTER_MS)).toBeNull();
    expect(emoteFor("working", "done", ZZZ_AFTER_MS)).toBe("sparkle");
  });

  it("sleeps after ten minutes resting in a read done (D40)", () => {
    expect(emoteFor("done", "done", ZZZ_AFTER_MS - 1)).toBeNull();
    expect(emoteFor("done", "done", ZZZ_AFTER_MS)).toBe("zzz");
    expect(emoteFor("done", "done", 0)).toBeNull();
  });

  it("never fires for needs you or waiting", () => {
    for (const prev of [undefined, ...STATES])
      for (const next of ["needs_you", "waiting"] as const)
        for (const idle of [0, ZZZ_AFTER_MS, ZZZ_AFTER_MS * 5]) expect(emoteFor(prev, next, idle)).toBeNull();
  });

  it("stays quiet for everything else", () => {
    const fires = new Set(["starting>working", "idle>working", "done>working", "working>done", "idle>idle", "done>done"]);
    for (const prev of STATES)
      for (const next of STATES) {
        if (fires.has(`${prev}>${next}`)) continue;
        expect(emoteFor(prev, next, ZZZ_AFTER_MS * 2), `${prev} → ${next}`).toBeNull();
      }
    // Working → working, or a short rest: no repeat.
    expect(emoteFor("working", "working", ZZZ_AFTER_MS)).toBeNull();
    expect(emoteFor("done", "done", 0)).toBeNull();
    expect(emoteFor("idle", "idle", 0)).toBeNull();
    // Waiting or needs you → working is a return to work, not a start.
    expect(emoteFor("needs_you", "working", 0)).toBeNull();
    expect(emoteFor("waiting", "working", 0)).toBeNull();
  });
});

describe("who is resting (resting)", () => {
  it("is idle, or done and read", () => {
    expect(resting({ state: "idle", unread: false })).toBe(true);
    expect(resting({ state: "idle", unread: true })).toBe(true);
    expect(resting({ state: "done", unread: false })).toBe(true);
    expect(resting({ state: "done", unread: true })).toBe(false);
    for (const state of ["starting", "working", "waiting", "needs_you"] as const)
      for (const unread of [false, true]) expect(resting({ state, unread })).toBe(false);
  });
});

describe("the pop (emotePhase)", () => {
  it("grows, holds, then fades, and is gone after 2 s", () => {
    expect(EMOTE_MS).toBe(2000);
    expect(emotePhase(0, false)).toEqual({ scale: 0.5, alpha: 1 });
    expect(emotePhase(249, false)).toEqual({ scale: 0.5, alpha: 1 });
    expect(emotePhase(250, false)).toEqual({ scale: 1, alpha: 1 });
    expect(emotePhase(1499, false)).toEqual({ scale: 1, alpha: 1 });
    const fading = [1500, 1600, 1750, 1900, 1999].map((a) => emotePhase(a, false)!);
    for (const p of fading) expect(p.scale).toBe(1);
    for (let i = 1; i < fading.length; i++) expect(fading[i].alpha).toBeLessThan(fading[i - 1].alpha);
    expect(fading[2].alpha).toBeCloseTo(0.5);
    expect(fading[4].alpha).toBeGreaterThan(0);
    expect(emotePhase(EMOTE_MS, false)).toBeNull();
    expect(emotePhase(EMOTE_MS + 5000, false)).toBeNull();
  });

  it("shows only whole or half size, and an alpha between 0 and 1", () => {
    for (const calm of [false, true])
      for (let a = -100; a < EMOTE_MS; a += 10) {
        const p = emotePhase(a, calm)!;
        expect([0.5, 1]).toContain(p.scale);
        expect(p.alpha).toBeGreaterThanOrEqual(0);
        expect(p.alpha).toBeLessThanOrEqual(1);
      }
    expect(emotePhase(NaN, false)).toBeNull();
  });

  it("under Reduce Motion, stays full size and only fades", () => {
    for (let a = 0; a < EMOTE_MS; a += 10) expect(emotePhase(a, true)!.scale).toBe(1);
    expect(emotePhase(0, true)).toEqual({ scale: 1, alpha: 1 });
    expect(emotePhase(1499, true)!.alpha).toBe(1);
    expect(emotePhase(1750, true)!.alpha).toBeCloseTo(0.5);
    expect(emotePhase(EMOTE_MS, true)).toBeNull();
  });
});

// --- The frames themselves, on a tiny fake canvas (no canvas in the test runner) ---

type Px = (string | null)[];
interface FakeCanvas {
  width: number;
  height: number;
  px: Px;
  getContext(): FakeCtx;
  toDataURL(): string;
}

class FakeCtx {
  fillStyle = "";
  imageSmoothingEnabled = true;
  private tx = 0;
  private sx = 1;
  constructor(private c: FakeCanvas) {}
  translate(x: number) {
    this.tx += x;
  }
  scale(x: number) {
    this.sx *= x;
  }
  private put(x: number, y: number, v: string | null) {
    const X = this.sx === 1 ? this.tx + x : this.tx - x - 1;
    if (v === null || X < 0 || y < 0 || X >= this.c.width || y >= this.c.height) return;
    this.c.px[y * this.c.width + X] = v;
  }
  fillRect(x: number, y: number, w: number, h: number) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.put(i, j, this.fillStyle);
  }
  drawImage(src: FakeCanvas, ...a: number[]) {
    const [sx, sy, sw, sh, dx, dy] = a.length === 2 ? [0, 0, src.width, src.height, a[0], a[1]] : a;
    for (let j = 0; j < sh; j++)
      for (let i = 0; i < sw; i++) {
        const x = sx + i;
        const y = sy + j;
        if (x < 0 || y < 0 || x >= src.width || y >= src.height) continue;
        this.put(dx + i, dy + j, src.px[y * src.width + x]);
      }
  }
  getImageData(x: number, y: number, w: number, h: number) {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) data[(j * w + i) * 4 + 3] = this.c.px[(y + j) * this.c.width + x + i] ? 255 : 0;
    return { data };
  }
}

class Canvas implements FakeCanvas {
  private w = 0;
  private h = 0;
  private ctx: FakeCtx | undefined;
  px: Px = [];
  get width() {
    return this.w;
  }
  set width(v: number) {
    this.w = v;
    this.px = new Array(v * this.h).fill(null);
  }
  get height() {
    return this.h;
  }
  set height(v: number) {
    this.h = v;
    this.px = new Array(this.w * v).fill(null);
  }
  getContext() {
    return (this.ctx ??= new FakeCtx(this));
  }
  toDataURL() {
    return "data:fake";
  }
}

const fakeCanvas = (): FakeCanvas => new Canvas();

/** A sheet "image": a 20 × 40 figure, each row its own colour, so a moved row is easy to find. */
class FakeImage {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  naturalWidth = 20;
  naturalHeight = 40;
  width = 20;
  height = 40;
  px: Px = Array.from({ length: 20 * 40 }, (_, k) => `#row${Math.floor(k / 20)}`);
  set src(_: string) {
    queueMicrotask(() => this.onload?.());
  }
}

const rowsOf = (c: FakeCanvas) => Array.from({ length: c.height }, (_, y) => c.px.slice(y * c.width, (y + 1) * c.width).join("|"));
const topRow = (c: FakeCanvas) => c.px.findIndex((v) => v !== null) / c.width | 0;

describe("standing frames", () => {
  beforeAll(() => {
    vi.stubGlobal("document", { createElement: () => fakeCanvas() });
    vi.stubGlobal("Image", FakeImage);
  });
  afterAll(() => vi.unstubAllGlobals());

  it("drawn people and dogs breathe with their feet still, and blink", async () => {
    const art = await import("../office/art");
    for (const theme of ["pink-venom", "summer"] as const) {
      art.setTheme(theme);
      for (const name of ["ana", "bo", "chief", "dee"]) {
        const f = art.figureFrames(art.lookFor(name)) as unknown as Record<string, FakeCanvas>;
        for (const dir of ["down", "up", "left", "right"]) {
          const still = f[`${dir}-0`];
          const idle = f[`${dir}-idle`];
          const blink = f[`${dir}-blink`];
          expect(idle, `${theme} ${dir}-idle`).toBeDefined();
          expect(blink, `${theme} ${dir}-blink`).toBeDefined();
          expect([idle.width, idle.height]).toEqual([still.width, still.height]);
          expect([blink.width, blink.height]).toEqual([still.width, still.height]);
          // The head is a pixel higher; the legs and feet (rows below the breath) haven't moved.
          expect(topRow(idle)).toBe(topRow(still) - 1);
          const a = rowsOf(still);
          const b = rowsOf(idle);
          expect(b.slice(17)).toEqual(a.slice(17));
          // ... and everything above is the standing figure lifted by one.
          expect(b.slice(topRow(idle), 14)).toEqual(a.slice(topRow(still), 15));
          if (dir === "up") expect(blink).toBe(still);
          else {
            expect(rowsOf(blink)).not.toEqual(a);
            // Only the eyes' row (and its outline) changes.
            const changed = rowsOf(blink).flatMap((r, y) => (r === a[y] ? [] : [y]));
            expect(changed.length).toBeLessThanOrEqual(1);
          }
        }
      }
    }
  });

  it("pack figures breathe with their feet still, their top a pixel higher, and get no blink", async () => {
    vi.resetModules();
    const reg = await import("./registry");
    characterPacks.mockResolvedValueOnce([
      {
        manifest: { format: 2, id: "fixture", provenance: "original", sheet: "sheet.png", characters: [{ id: "01", name: "Fixture", body: [0, 0, 20, 40], portrait: [0, 0, 20, 20] }] },
        sheets: { "sheet.png": "data:image/png;base64,AAAA" },
      },
    ]);
    await reg.charactersReady();
    const c = reg.character("fixture:01");
    expect(c).toBeDefined();
    const f = reg.spriteFrames(c!) as unknown as Record<string, FakeCanvas>;
    expect(f).not.toBeNull();
    for (const dir of ["down", "up", "left", "right"]) {
      const still = f[`${dir}-0`];
      const idle = f[`${dir}-idle`];
      expect(idle).toBeDefined();
      expect(f[`${dir}-blink`]).toBeUndefined();
      // Down, up and right are the same front view: one canvas each for still, steps and breath.
      if (dir !== "left") for (const k of ["0", "1", "2", "idle"]) expect(f[`${dir}-${k}`]).toBe(f[`down-${k}`]);
      else expect(idle).not.toBe(f["down-idle"]);
      expect([idle.width, idle.height]).toEqual([still.width, still.height]);
      const top = reg.frameTop(still as unknown as HTMLCanvasElement);
      expect(reg.frameTop(idle as unknown as HTMLCanvasElement)).toBe(top - 1);
      expect(reg.frameTop(idle as unknown as HTMLCanvasElement)).toBe(reg.frameTop(f[`${dir}-1`] as unknown as HTMLCanvasElement));
      expect(topRow(idle)).toBe(topRow(still) - 1);
      const a = rowsOf(still);
      const b = rowsOf(idle);
      // Feet and legs where they were: the bottom third of the figure is unchanged.
      expect(b.slice(-14)).toEqual(a.slice(-14));
      // The figure's first row (under its outline) is the sheet's top row, one pixel higher.
      expect(b[topRow(idle) + 1]).toContain("#row0");
      expect(a[topRow(still) + 1]).toContain("#row0");
    }
  });
});

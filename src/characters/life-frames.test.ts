// QA regression tests for Phase 3 batch 2 part A (D39): the standing frames on every theme, and the
// pure helpers' edges. Frames are drawn on a tiny fake pixel canvas (no canvas in the test runner).
// Pack figures come from one original generated fixture, never the real pack.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { EMOTE_MS, ZZZ_AFTER_MS, emoteFor, emotePhase, idleFrame, resting, seedOf } from "./expressions";
import type { AgentState } from "../api";

const characterPacks = vi.fn();
vi.mock("../api", () => ({ api: { characterPacks: (...a: unknown[]) => characterPacks(...a), setCharacterName: vi.fn() } }));

const THEMES = ["pink-venom", "dream", "euphoria", "midnight", "summer"] as const;
const DIRS = ["down", "up", "left", "right"] as const;

// --- A pixel-exact fake canvas (colours as strings, null for clear) ---

type Px = (string | null)[];
class FakeCtx {
  fillStyle = "";
  globalAlpha = 1;
  globalCompositeOperation = "source-over";
  imageSmoothingEnabled = true;
  private tx = 0;
  private sx = 1;
  constructor(private c: Canvas) {}
  translate(x: number) {
    this.tx += x;
  }
  scale(x: number) {
    this.sx *= x;
  }
  save() {}
  restore() {}
  private put(x: number, y: number, v: string | null) {
    const X = this.sx === 1 ? this.tx + x : this.tx - x - 1;
    if (v === null || X < 0 || y < 0 || X >= this.c.width || y >= this.c.height) return;
    this.c.px[y * this.c.width + X] = v;
  }
  fillRect(x: number, y: number, w: number, h: number) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.put(i, j, this.fillStyle);
  }
  drawImage(src: Canvas, ...a: number[]) {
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
class Canvas {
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
/** A sheet image: 20 × 40, each row its own colour. */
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

const rowsOf = (c: Canvas) => Array.from({ length: c.height }, (_, y) => c.px.slice(y * c.width, (y + 1) * c.width).join("|"));
const topRow = (c: Canvas) => (c.px.findIndex((v) => v !== null) / c.width) | 0;
const bottomRow = (c: Canvas) => {
  for (let y = c.height - 1; y >= 0; y--) if (c.px.slice(y * c.width, (y + 1) * c.width).some((v) => v !== null)) return y;
  return -1;
};
/** The canvas flipped left to right. */
const mirrored = (c: Canvas) => rowsOf(c).map((r) => r.split("|").reverse().join("|"));

describe("standing frames on every theme (QA)", () => {
  beforeAll(() => {
    vi.stubGlobal("document", { createElement: () => new Canvas() });
    vi.stubGlobal("Image", FakeImage);
  });
  afterAll(() => vi.unstubAllGlobals());

  it("drawn figures: idle and blink match -0's size, feet unchanged, head one up, nothing clipped, every theme and style", async () => {
    const art = await import("../office/art");
    const looks = [
      ...[0, 1, 2, 3].flatMap((style) => ["ana", "bo", "kai", "zed", "mo"].map((n) => art.lookFor(n, { style }))),
      ...Array.from({ length: 24 }, (_, i) => art.lookFor(`agent-${i}`)),
      art.YOU(),
      art.lookForAgent({ name: "Mina", role: "cos" }),
    ];
    for (const theme of THEMES) {
      art.setTheme(theme);
      for (const [li, L] of looks.entries()) {
        const f = art.figureFrames(L) as unknown as Record<string, Canvas>;
        for (const dir of DIRS) {
          const tag = `${theme} look ${li} ${dir}`;
          const still = f[`${dir}-0`];
          const idle = f[`${dir}-idle`];
          const blink = f[`${dir}-blink`];
          expect(idle, tag).toBeDefined();
          expect(blink, tag).toBeDefined();
          expect([idle.width, idle.height], tag).toEqual([still.width, still.height]);
          expect([blink.width, blink.height], tag).toEqual([still.width, still.height]);
          // Nothing reaches the top edge of the still frame, so the breath's lift loses nothing.
          expect(topRow(still), tag).toBeGreaterThanOrEqual(1);
          expect(topRow(idle), tag).toBe(topRow(still) - 1);
          expect(bottomRow(idle), tag).toBe(bottomRow(still));
          expect(bottomRow(blink), tag).toBe(bottomRow(still));
          // Feet and legs: the bottom 8 rows are pixel-identical.
          expect(rowsOf(idle).slice(-8), tag).toEqual(rowsOf(still).slice(-8));
          // It really moved (not just a copy of -0).
          expect(rowsOf(idle), tag).not.toEqual(rowsOf(still));
          if (dir === "up") expect(blink, tag).toBe(still);
          else {
            const a = rowsOf(still);
            const changed = rowsOf(blink).flatMap((r, y) => (r === a[y] ? [] : [y]));
            // The eyes really close on every look (hair never hides the lid), and only on one row.
            expect(changed.length, tag).toBe(1);
            // ... in the face's top half, well above the shoulders.
            expect(changed[0], tag).toBeLessThan(10);
          }
        }
        // Left is right mirrored, for the breath and the blink alike.
        expect(rowsOf(f["left-idle"]), `${theme} ${li}`).toEqual(mirrored(f["right-idle"]));
        expect(rowsOf(f["left-blink"]), `${theme} ${li}`).toEqual(mirrored(f["right-blink"]));
      }
    }
  });

  it("drawn figures: each theme repaints its own frames (outline colour), with the same shape", async () => {
    const art = await import("../office/art");
    const shapes = new Set<string>();
    for (const theme of THEMES.filter((t) => t !== "summer")) {
      art.setTheme(theme);
      const f = art.figureFrames(art.lookFor("ana")) as unknown as Record<string, Canvas>;
      shapes.add(f["down-idle"].px.map((v) => (v ? 1 : 0)).join(""));
    }
    expect(shapes.size).toBe(1);
  });

  it("pack figures, every theme: idle same size, feet unchanged, frameTop one higher; down/up/right share canvases", async () => {
    vi.resetModules();
    const reg = await import("./registry");
    const art = await import("../office/art");
    characterPacks.mockResolvedValue([
      {
        manifest: {
          format: 2,
          id: "fixture",
          provenance: "original",
          sheet: "sheet.png",
          characters: [
            { id: "01", name: "Tall", body: [0, 0, 20, 40], portrait: [0, 0, 20, 20] },
            { id: "02", name: "Small", body: [0, 3, 9, 7], portrait: [0, 0, 9, 7] },
            { id: "03", name: "Odd", body: [2, 1, 13, 33], portrait: [0, 0, 13, 13] },
          ],
        },
        sheets: { "sheet.png": "data:image/png;base64,AAAA" },
      },
    ]);
    await reg.charactersReady();
    const top = (c: Canvas) => reg.frameTop(c as unknown as HTMLCanvasElement);
    const seen = new Map<string, Canvas>();
    for (const theme of THEMES) {
      art.setTheme(theme);
      for (const id of ["01", "02", "03"]) {
        const c = reg.character(`fixture:${id}`);
        expect(c, id).toBeDefined();
        const f = reg.spriteFrames(c!) as unknown as Record<string, Canvas>;
        expect(f, id).not.toBeNull();
        // Cached within a theme: the same object again.
        expect(reg.spriteFrames(c!)).toBe(f);
        // A theme change gives new canvases, so anything keyed by a frame (the standees' white
        // card edges, in a WeakMap by down-0) is redrawn in the new outline colour.
        const prev = seen.get(id);
        if (prev) expect(f["down-0"]).not.toBe(prev);
        seen.set(id, f["down-0"]);
        for (const k of ["0", "1", "2", "idle"]) {
          expect(f[`up-${k}`], `${theme} ${id} ${k}`).toBe(f[`down-${k}`]);
          expect(f[`right-${k}`], `${theme} ${id} ${k}`).toBe(f[`down-${k}`]);
          expect(f[`left-${k}`], `${theme} ${id} ${k}`).not.toBe(f[`down-${k}`]);
          expect(rowsOf(f[`left-${k}`])).toEqual(mirrored(f[`down-${k}`]));
        }
        // frameTop: standing 2, stepping and breathing 1, the same on every direction.
        for (const dir of DIRS) {
          expect(top(f[`${dir}-0`]), `${theme} ${id} ${dir}`).toBe(2);
          expect(top(f[`${dir}-1`])).toBe(1);
          expect(top(f[`${dir}-idle`])).toBe(1);
          const still = f[`${dir}-0`];
          const idle = f[`${dir}-idle`];
          expect([idle.width, idle.height]).toEqual([still.width, still.height]);
          expect(topRow(idle)).toBe(topRow(still) - 1);
          expect(bottomRow(idle)).toBe(bottomRow(still));
          expect(rowsOf(idle).slice(-3)).toEqual(rowsOf(still).slice(-3));
          expect(f[`${dir}-blink`]).toBeUndefined();
          // The measured top agrees with the drawn top (outline row, then the figure).
          expect(topRow(still)).toBe(top(still) - 1);
          expect(topRow(idle)).toBe(top(idle) - 1);
        }
        // Sitting and waving keep their tops (unchanged by D39).
        const h = c!.body[3];
        const shown = Math.round(h * 0.64);
        expect(top(f["sit-0"])).toBe(h + 1 - 6 - shown + 1);
        expect(top(f["sit-1"])).toBe(h + 1 - 6 - shown - 1 + 1);
        expect(top(f["wave-0"])).toBe(2);
        expect(top(f["wave-1"])).toBe(1);
      }
    }
  });
});

describe("idleFrame and emotePhase edges (QA)", () => {
  const ok = ["0", "idle", "blink"];

  it("idleFrame returns a valid frame for any time and seed", () => {
    const ts = [0, -0, -1, 0.5, -1e12, 2 ** 31, 2 ** 32, 1.7e12, 4.8e12, 1e15, 2 ** 53, Number.MAX_VALUE, -Number.MAX_VALUE];
    const seeds = [0, -0, -1, -2147483648, 2147483647, 2 ** 32, 2 ** 40, 1.5, NaN, Infinity, -Infinity];
    for (const t of ts) for (const s of seeds) expect(ok, `${t} ${s}`).toContain(idleFrame(t, s));
    for (const s of seeds) {
      expect(idleFrame(NaN, s)).toBe("0");
      expect(idleFrame(Infinity, s)).toBe("0");
      expect(idleFrame(-Infinity, s)).toBe("0");
    }
  });

  it("idleFrame keeps its rhythm at huge times (a long-running clock)", () => {
    for (const t0 of [1e12, 1e15, 2 ** 52])
      for (const seed of [7, -5, seedOf("ana")]) {
        const n: Record<string, number> = { "0": 0, idle: 0, blink: 0 };
        for (let t = t0; t < t0 + 60_000; t += 50) n[idleFrame(t, seed)]++;
        // About one breath (16 samples) and one blink (6) per ~5 s cycle.
        expect(n.idle, `${t0} ${seed}`).toBeGreaterThan(150);
        expect(n.idle).toBeLessThan(220);
        expect(n.blink).toBeGreaterThan(40);
        expect(n.blink).toBeLessThan(90);
      }
  });

  it("a non-integer or non-finite seed behaves as its integer part (seed | 0)", () => {
    for (let t = 0; t < 20_000; t += 97) {
      expect(idleFrame(t, 1.7)).toBe(idleFrame(t, 1));
      expect(idleFrame(t, NaN)).toBe(idleFrame(t, 0));
      expect(idleFrame(t, -0)).toBe(idleFrame(t, 0));
    }
  });

  it("seedOf is a 32-bit integer for any id, long or odd", () => {
    for (const id of ["", "a".repeat(100_000), "✓ émoji 🎤", "cos", "you", "pending-1"]) {
      const s = seedOf(id);
      expect(Number.isInteger(s)).toBe(true);
      expect(s).toBe(s | 0);
    }
  });

  it("emotePhase: edges of age", () => {
    expect(emotePhase(-Infinity, false)).toEqual({ scale: 0.5, alpha: 1 });
    expect(emotePhase(-1, false)).toEqual({ scale: 0.5, alpha: 1 });
    expect(emotePhase(-1, true)).toEqual({ scale: 1, alpha: 1 });
    expect(emotePhase(1500, false)).toEqual({ scale: 1, alpha: 1 }); // the fade starts at 1 (continuous)
    const last = emotePhase(EMOTE_MS - 1e-6, false)!;
    expect(last.alpha).toBeGreaterThan(0);
    expect(last.alpha).toBeLessThan(0.001);
    for (const a of [EMOTE_MS, EMOTE_MS + 1e-9, Infinity, NaN]) {
      expect(emotePhase(a, false)).toBeNull();
      expect(emotePhase(a, true)).toBeNull();
    }
  });

  it("emotePhase: alpha never rises over a pop", () => {
    for (const calm of [false, true]) {
      let prev = 1;
      for (let a = 0; a < EMOTE_MS; a += 1) {
        const p = emotePhase(a, calm)!;
        expect(p.alpha).toBeLessThanOrEqual(prev);
        prev = p.alpha;
      }
    }
  });

  it("emoteFor: every needs_you/waiting transition is silent, at any idle time (exhaustive)", () => {
    const STATES: (AgentState | undefined)[] = [undefined, "starting", "working", "waiting", "needs_you", "done", "idle"];
    for (const prev of STATES)
      for (const next of ["needs_you", "waiting"] as const)
        for (const idle of [-1, 0, NaN, Infinity]) expect(emoteFor(prev, next, idle)).toBeNull();
  });

  it("emoteFor: odd idle times never give a zzz early", () => {
    expect(emoteFor("idle", "idle", NaN)).toBeNull();
    expect(emoteFor("idle", "idle", -Infinity)).toBeNull();
    expect(emoteFor("idle", "idle", Infinity)).toBe("zzz");
  });

  it("emoteFor (D40): done → working plays a note, as idle → working does", () => {
    // The backend keeps a replied agent at "done" until its next prompt, so done → working is how
    // a finished agent starts again (D40).
    expect(emoteFor("done", "working", 0)).toBe("note");
    expect(emoteFor("done", "working", ZZZ_AFTER_MS * 2)).toBe("note");
    // Coming back from a question or a permission wait still isn't a start.
    expect(emoteFor("needs_you", "working", 0)).toBeNull();
    expect(emoteFor("waiting", "working", 0)).toBeNull();
  });

  it("emoteFor (D40): a long done stretch dozes, like a long idle one; mixed states don't", () => {
    expect(emoteFor("done", "done", ZZZ_AFTER_MS - 1)).toBeNull();
    expect(emoteFor("done", "done", ZZZ_AFTER_MS)).toBe("zzz");
    expect(emoteFor("done", "idle", ZZZ_AFTER_MS)).toBeNull();
    expect(emoteFor("idle", "done", ZZZ_AFTER_MS)).toBeNull();
    expect(emoteFor("working", "working", ZZZ_AFTER_MS)).toBeNull();
    expect(emoteFor("starting", "starting", ZZZ_AFTER_MS)).toBeNull();
  });

  it("resting (D40): idle, or done and read; nothing else", () => {
    const STATES: AgentState[] = ["starting", "working", "waiting", "needs_you", "done", "idle"];
    for (const state of STATES)
      for (const unread of [false, true])
        expect(resting({ state, unread }), `${state} ${unread}`).toBe(state === "idle" || (state === "done" && !unread));
  });
});

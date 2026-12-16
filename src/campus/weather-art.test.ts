// @ts-expect-error no @types/node here; vitest runs in node (as in status.test.ts).
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { THEMES } from "../themes";
import { STATUS } from "../themes/status";

// --- A recording fake context: weather only ever fills rectangles, so that's all it keeps. ---

interface Fill {
  x: number;
  y: number;
  w: number;
  h: number;
  style: string;
}
class RecCtx {
  fillStyle = "";
  fills: Fill[] = [];
  fillRect(x: number, y: number, w: number, h: number) {
    this.fills.push({ x, y, w, h, style: this.fillStyle });
  }
}
const rec = () => new RecCtx();
const asCtx = (g: RecCtx) => g as unknown as CanvasRenderingContext2D;

// --- statusSafe (as in decor-art.test.ts) ---

function parseColour(col: string): [number, number, number, number] {
  const m = col.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/);
  if (m) return [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]];
  if (/^#[0-9a-f]{6}$/i.test(col)) {
    const n = parseInt(col.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  throw new Error(`not a colour: ${col}`);
}
function lab(col: string): [number, number, number] {
  const [r, g, b] = parseColour(col)
    .slice(0, 3)
    .map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
  const y = r * 0.2126 + g * 0.7152 + b * 0.0722;
  const z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}
const USAGE_AMBER = (readFileSync(new URL("../styles/base.css", import.meta.url), "utf8") as string).match(/--usage-mid:\s*(#[0-9a-f]{6})/i)![1];
const SIGNALS = { needs: STATUS.needs, working: STATUS.working, done: STATUS.done, needsTag: STATUS.needsTag, amber: USAGE_AMBER };
/** The signals a colour sits within ΔE 15 of (a translucent colour judged at full strength). */
function statusSafe(col: string): string[] {
  const p = lab(col);
  return Object.entries(SIGNALS).flatMap(([k, s]) => {
    const q = lab(s);
    const d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    return d < 15 ? [`${col} is ${d.toFixed(1)} from ${k}`] : [];
  });
}

// --- the tests ---

type WeatherArt = typeof import("./weather-art");
type OfficeArt = typeof import("../office/art");
let weather: WeatherArt;
let office: OfficeArt;

const KINDS = ["clear", "cloudy", "rain", "petals", "leaves", "snow", "sun"] as const;
const FALLING = ["rain", "petals", "leaves", "snow"] as const;
const DENSITIES = ["gentle", "full"] as const;
const CAMPUS_THEMES = THEMES.filter((t) => t.campus).map((t) => t.id);

/** A laptop's outdoors at close zoom (device px): the sky band, a lawn strip, the terrace. */
const VIEW = [
  { x: 0, y: 0, w: 3024, h: 300 },
  { x: 0, y: 700, w: 3024, h: 260.5 },
  { x: 120.25, y: 1400, w: 2700, h: 500 },
];
const SCALES = [0.6, 1, 2, 3.5, 6];
const STEPS = [0, 1, 2, 3, 17, 359, 360, 361, 4_000_001, 7_123_456_789];

function draw(kind: (typeof KINDS)[number], rects = VIEW, px = 3, step = 0, density: "gentle" | "full" = "full", calm = false) {
  const g = rec();
  const n = weather.drawWeather(asCtx(g), kind, rects, px, step, density, calm);
  return { n, fills: g.fills };
}

const inside = (f: Fill, rects: typeof VIEW) => rects.some((r) => f.x >= r.x - 1e-9 && f.y >= r.y - 1e-9 && f.x + f.w <= r.x + r.w + 1e-9 && f.y + f.h <= r.y + r.h + 1e-9);

describe("weather art (batch 3B)", () => {
  beforeAll(async () => {
    vi.stubGlobal("document", { createElement: () => ({ getContext: () => ({}) }) });
    office = await import("../office/art");
    weather = await import("./weather-art");
  });
  afterAll(() => vi.unstubAllGlobals());

  for (const t of CAMPUS_THEMES)
    it(`${t}: every kind stays inside the outdoor regions and under its caps, at every scale, step and setting`, () => {
      office.setTheme(t);
      for (const kind of KINDS)
        for (const px of SCALES)
          for (const density of DENSITIES)
            for (const calm of [false, true])
              for (const step of STEPS) {
                const { n, fills } = draw(kind, VIEW, px, step, density, calm);
                const cap = weather.CAPS[density] * (calm ? 0.5 : 1);
                const what = `${kind} px ${px} ${density}${calm ? " calm" : ""} step ${step}`;
                expect(n, what).toBeLessThanOrEqual(cap);
                // At most two rectangles a particle (a streak's two strokes, a flake and its shadow),
                // a shaft's 24 steps, or one shade per region.
                expect(fills.length, what).toBeLessThanOrEqual(Math.max(2 * cap, 24 * 6, VIEW.length));
                for (const f of fills) expect(inside(f, VIEW), `${what}: ${JSON.stringify(f)}`).toBe(true);
                for (const f of fills) expect(f.w > 0 && f.h > 0 && Number.isFinite(f.x + f.y + f.w + f.h), what).toBe(true);
              }
    });

  for (const t of THEMES)
    it(`${t.id}: every weather colour keeps clear of the status colours`, () => {
      office.setTheme(t.id);
      const bad = new Set<string>();
      for (const kind of KINDS)
        for (const step of [0, 1, 2, 3, 360, 361])
          for (const f of draw(kind, VIEW, 2, step).fills) for (const m of statusSafe(f.style)) bad.add(`${kind}: ${m}`);
      expect([...bad]).toEqual([]);
    });

  it("is deterministic: the same step draws the same frame", () => {
    for (const t of CAMPUS_THEMES) {
      office.setTheme(t);
      for (const kind of KINDS) for (const step of STEPS) expect(draw(kind, VIEW, 2.5, step).fills).toEqual(draw(kind, VIEW, 2.5, step).fills);
    }
  });

  it("falls: successive steps differ, and the fall loops seamlessly", () => {
    office.setTheme("dream");
    for (const kind of FALLING) {
      expect(draw(kind, VIEW, 3, 10).fills, kind).not.toEqual(draw(kind, VIEW, 3, 11).fills);
      // The pattern repeats every 192 steps exactly, so the step after the loop follows on.
      expect(draw(kind, VIEW, 3, 5).fills, kind).toEqual(draw(kind, VIEW, 3, 5 + 192).fills);
    }
  });

  it("calm (Reduce Motion) is one still frame at half density", () => {
    for (const t of CAMPUS_THEMES) {
      office.setTheme(t);
      for (const kind of KINDS) {
        const still = draw(kind, VIEW, 3, 0, "full", true);
        for (const step of STEPS) expect(draw(kind, VIEW, 3, step, "full", true).fills, `${t} ${kind}`).toEqual(still.fills);
        if ((FALLING as readonly string[]).includes(kind)) {
          const moving = draw(kind, VIEW, 3, 0, "full", false);
          expect(still.n, `${t} ${kind}`).toBeLessThanOrEqual(Math.ceil(moving.n / 2) + 2);
          expect(still.n, `${t} ${kind}`).toBeGreaterThan(0);
        }
      }
    }
  });

  it("scales with the outdoors in view: a big view reaches the cap, a small one draws fewer", () => {
    office.setTheme("pink-venom");
    for (const kind of FALLING)
      for (const density of DENSITIES) {
        const cap = weather.CAPS[density];
        const big = draw(kind, VIEW, 3, 40, density).n;
        expect(big, `${kind} ${density}`).toBeGreaterThan(cap * 0.7);
        expect(big, `${kind} ${density}`).toBeLessThanOrEqual(cap);
        const small = draw(kind, [{ x: 200, y: 200, w: 600, h: 300 }], 3, 40, density).n;
        expect(small, `${kind} ${density}`).toBeLessThan(cap / 2);
        // Gentle is lighter than Full.
      }
    for (const kind of FALLING) expect(draw(kind, VIEW, 1, 40, "gentle").n).toBeLessThan(draw(kind, VIEW, 1, 40, "full").n);
  });

  it("rain is streaks, never dots", () => {
    office.setTheme("euphoria");
    for (const px of [0.6, 1, 3]) {
      const { fills } = draw("rain", [{ x: 0, y: 0, w: 2000, h: 1200 }], px, 9);
      const whole = fills.filter((f) => f.y > 0 && f.y + f.h < 1200 && f.x > 0 && f.x + f.w < 2000);
      expect(whole.length).toBeGreaterThan(10);
      for (const f of whole) expect(f.h, `px ${px}`).toBeGreaterThanOrEqual(2 * f.w);
      for (const f of whole) expect(parseColour(f.style)[3]).toBeLessThanOrEqual(0.4);
    }
  });

  it("cloudy is one light shade on each region and nothing else", () => {
    office.setTheme("dream");
    const { n, fills } = draw("cloudy");
    expect(n).toBe(0);
    expect(fills.map(({ x, y, w, h }) => ({ x, y, w, h }))).toEqual(VIEW);
    for (const f of fills) expect(parseColour(f.style)[3]).toBeLessThanOrEqual(0.1);
  });

  it("clear: a shooting star now and then on MIDNIGHT and PINK VENOM nights, never in the day themes or when calm", () => {
    for (const t of ["midnight", "pink-venom"] as const) {
      office.setTheme(t);
      for (const step of [0, 1, 2, 3, 360, 723]) expect(draw("clear", VIEW, 2, step).n, `${t} ${step}`).toBe(1);
      for (const step of [4, 100, 359, 364]) expect(draw("clear", VIEW, 2, step).fills, `${t} ${step}`).toEqual([]);
      expect(draw("clear", VIEW, 2, 0, "full", true).fills).toEqual([]);
      // It moves across its four steps.
      expect(draw("clear", VIEW, 2, 0).fills).not.toEqual(draw("clear", VIEW, 2, 1).fills);
    }
    for (const t of ["dream", "euphoria"] as const) {
      office.setTheme(t);
      for (const step of [0, 1, 2, 3]) expect(draw("clear", VIEW, 2, step).fills).toEqual([]);
    }
  });

  it("sun: still shafts by day; twinkling fireflies (8 to 12) in MIDNIGHT", () => {
    office.setTheme("dream");
    const shafts = draw("sun", VIEW, 2, 0);
    expect(shafts.n).toBeGreaterThan(0);
    expect(shafts.n).toBeLessThanOrEqual(6);
    for (const step of [1, 2, 99]) expect(draw("sun", VIEW, 2, step).fills).toEqual(shafts.fills);
    for (const f of shafts.fills) expect(parseColour(f.style)[3]).toBeLessThanOrEqual(0.12);
    office.setTheme("midnight");
    const full = draw("sun", VIEW, 2, 0, "full");
    expect(full.n).toBeGreaterThanOrEqual(8);
    expect(full.n).toBeLessThanOrEqual(12);
    expect(draw("sun", VIEW, 2, 0, "gentle").n).toBeLessThanOrEqual(8);
    expect(draw("sun", VIEW, 2, 1).fills).not.toEqual(full.fills);
  });

  it("a sun day always shows its shafts: 3 Gentle, 6 Full, half when calm, even over narrow paths", () => {
    // Narrow outdoor strips, as the campus gives at fit: one-tile paths and a thin terrace.
    const narrow = [
      { x: 0, y: 100, w: 900, h: 16 },
      { x: 400, y: 116, w: 16, h: 300 },
      { x: 0, y: 500, w: 1200, h: 48 },
    ];
    for (const t of ["pink-venom", "dream", "euphoria"] as const) {
      office.setTheme(t);
      for (const rects of [narrow, VIEW, [{ x: 10, y: 10, w: 5, h: 5 }]])
        for (const px of [0.6, 1, 2, 4])
          for (const [density, calm, want] of [["gentle", false, 3], ["full", false, 6], ["gentle", true, 1], ["full", true, 3]] as const) {
            const { n, fills } = draw("sun", rects, px, 3, density, calm);
            expect(n, `${t} px ${px} ${density}${calm ? " calm" : ""}`).toBe(want);
            expect(fills.length).toBeGreaterThanOrEqual(want);
            for (const f of fills) expect(inside(f, rects)).toBe(true);
          }
    }
  });

  it("draws nothing in Summer's dream house, over no regions, or at a broken scale", () => {
    office.setTheme("summer");
    for (const kind of KINDS) expect(draw(kind).fills).toEqual([]);
    office.setTheme("dream");
    for (const kind of KINDS) {
      expect(draw(kind, []).fills).toEqual([]);
      expect(draw(kind, [{ x: 0, y: 0, w: 0, h: 50 }]).fills).toEqual([]);
      for (const px of [0, -1, NaN]) expect(draw(kind, VIEW, px).fills).toEqual([]);
      expect(draw(kind, VIEW, 2, NaN).fills).toEqual([]);
    }
  });

  it("shares the cap out by area: at fit the lowest region (the terrace) gets its share", () => {
    // The whole campus at fit: the top lawn and path, a middle strip, and the terrace at the bottom.
    const fit = [
      { x: 0, y: 0, w: 1600, h: 220 },
      { x: 0, y: 260, w: 300, h: 300 },
      { x: 1300, y: 260, w: 300, h: 300 },
      { x: 0, y: 600, w: 1600, h: 90 },
    ];
    const total = fit.reduce((a, r) => a + r.w * r.h, 0);
    const last = fit[fit.length - 1];
    for (const t of CAMPUS_THEMES) {
      office.setTheme(t);
      for (const kind of ["snow", "rain", "petals", "leaves", "sun"] as const)
        for (const density of DENSITIES)
          for (const px of [0.7, 1, 1.4]) {
            const { n, fills } = draw(kind, fit, px, 21, density);
            const low = fills.filter((f) => f.y >= last.y).length;
            const what = `${t} ${kind} ${density} px ${px}`;
            // Sun shafts are three to six still features, not a spread: only the caps apply to them.
            if (kind !== "sun") expect(low, what).toBeGreaterThan(0);
            // Roughly its share by area (it's a hash, so allow half).
            if (kind !== "sun") expect(low / fills.length, what).toBeGreaterThan(((last.w * last.h) / total) * 0.5);
            expect(n, what).toBeLessThanOrEqual(weather.CAPS[density]);
          }
    }
  });

  it("at fit, Full, every region with a budget of two or more gets near snowflakes as well as far ones", () => {
    const fit = [
      { x: 0, y: 0, w: 1600, h: 220 },
      { x: 0, y: 260, w: 300, h: 300 },
      { x: 1300, y: 260, w: 300, h: 300 },
      { x: 0, y: 600, w: 1600, h: 90 },
      { x: 600, y: 700, w: 60, h: 40 },
    ];
    const area = fit.reduce((a, r) => a + r.w * r.h, 0);
    for (const t of CAMPUS_THEMES) {
      office.setTheme(t);
      for (const px of [0.7, 1, 1.4])
        for (const step of [0, 7, 101]) {
          const fills = draw("snow", fit, px, step, "full").fills;
          let before = 0;
          for (const r of fit) {
            const from = Math.floor((150 * before) / area);
            before += r.w * r.h;
            const budget = Math.floor((150 * before) / area) - from;
            if (budget < 2) continue;
            const mine = fills.filter((f) => f.x >= r.x && f.y >= r.y && f.x + f.w <= r.x + r.w && f.y + f.h <= r.y + r.h);
            const near = mine.filter((f) => parseColour(f.style)[3] === 0.9);
            expect(near.length, `${t} px ${px} step ${step} region ${JSON.stringify(r)}`).toBeGreaterThan(0);
          }
        }
    }
  });

  it("at the whole-campus zoom near flakes, petals and leaves are at least 2 device px (D45)", () => {
    office.setTheme("dream");
    const big = [{ x: 0, y: 0, w: 4000, h: 3000 }];
    const inner = (f: Fill) => f.x > 0 && f.y > 0 && f.x + f.w < 4000 && f.y + f.h < 3000;
    for (const px of [0.6, 1, 1.4]) {
      const ink = (x: string) => draw("snow", big, px, 5).fills.filter((f) => inner(f) && f.style === x);
      const nearInk = draw("snow", big, px, 5).fills.find((f) => f.w >= 2)!.style;
      for (const f of ink(nearInk)) expect(Math.min(f.w, f.h), `px ${px}`).toBeGreaterThanOrEqual(2);
      for (const kind of ["petals", "leaves"] as const)
        for (const f of draw(kind, big, px, 5).fills.filter(inner)) expect(Math.min(f.w, f.h), `${kind} px ${px}`).toBeGreaterThanOrEqual(2);
    }
  });

  it("snow on the pale ground has a half-strength shade under each near flake; pale rain is the sky's own colour", () => {
    const shades: Record<string, string> = { dream: "rgba(185,169,214,0.5)", euphoria: "rgba(217,184,168,0.5)", "pink-venom": "rgba(201,197,207,0.5)" };
    for (const t of CAMPUS_THEMES) {
      office.setTheme(t);
      const styles = new Set(draw("snow", VIEW, 3, 7).fills.map((f) => f.style));
      if (shades[t]) expect(styles.has(shades[t]), t).toBe(true);
      else expect([...styles].some((c) => parseColour(c)[3] === 0.5), t).toBe(false);
    }
    office.setTheme("dream");
    expect(draw("rain", VIEW, 3, 7).fills[0].style).toBe("rgba(133,121,173,0.38)");
    office.setTheme("euphoria");
    // Euphoria's sky sits 12.3 from working blue, so its rain takes the safe stand-in.
    const rain = draw("rain", VIEW, 3, 7).fills[0].style;
    expect(statusSafe(rain)).toEqual([]);
    expect(parseColour(rain)[3]).toBe(0.38);
  });

  it("allocates nothing per frame it can avoid: no array or object literals in the drawing loop", () => {
    const src = readFileSync(new URL("./weather-art.ts", import.meta.url), "utf8") as string;
    const body = src.slice(src.indexOf("function layer("), src.indexOf("function keepFor("));
    expect(body).not.toMatch(/=\s*\[|=\s*\{|new |\.map\(|\.filter\(|=>\s*\{/);
  });
});

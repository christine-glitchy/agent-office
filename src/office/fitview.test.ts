// Edge cases for the panel-aware Fit (D36): fitView with panels that are too big, overlap, have no
// size, or sit partly outside the area. (Agent 06, QA.)
import { describe, expect, it } from "vitest";
import { type Rect, fitScale, fitView } from "./layout";

const ART = 16;
/** The map, at the scale given, in CSS px (with the half-tile margin fitScale allows round it). */
const mapPx = (w: number, h: number, s: number, dpr: number) => ({ w: ((w + 2) * ART * s) / dpr, h: ((h + 2) * ART * s) / dpr });
const clear = (r: Rect, p: Rect) => r.x >= p.x + p.w || r.x + r.w <= p.x || r.y >= p.y + p.h || r.y + r.h <= p.y;
const inside = (r: Rect, aw: number, ah: number) => r.x >= 0 && r.y >= 0 && r.x + r.w <= aw && r.y + r.h <= ah;
const whole = (aw: number, ah: number) => ({ x: 0, y: 0, w: aw, h: ah });

describe("fitView edge cases", () => {
  it("a panel wider than the window (and taller than it) leaves nothing: the whole area, as with no panels", () => {
    const v = fitView(76, 40, 1280, 696, 1, [{ x: -50, y: -20, w: 2000, h: 900 }]);
    expect(v).toEqual(fitView(76, 40, 1280, 696, 1));
  });

  it("a panel wider than the window but short leaves the space below it", () => {
    const v = fitView(30, 20, 1280, 696, 1, [{ x: -50, y: 0, w: 2000, h: 100 }]);
    expect(v.rect).toEqual({ x: 0, y: 100, w: 1280, h: 596 });
    const m = mapPx(30, 20, v.scale, 1);
    expect(m.w).toBeLessThanOrEqual(v.rect.w);
    expect(m.h).toBeLessThanOrEqual(v.rect.h);
  });

  const degenerate = [{ x: 600, y: 300, w: 0, h: 0 }, { x: 600, y: 300, w: 0, h: 200 }, { x: 600, y: 300, w: 200, h: 0 }, { x: 600, y: 300, w: -50, h: -50 }];

  it("a zero-size or negative-size panel still gives a rectangle in the area that holds the map", () => {
    for (const p of degenerate) {
      const v = fitView(76, 40, 1512, 796, 2, [p]);
      expect(inside(v.rect, 1512, 796)).toBe(true);
      const m = mapPx(76, 40, v.scale, 2);
      expect(m.w).toBeLessThanOrEqual(v.rect.w + 1e-6);
      expect(m.h).toBeLessThanOrEqual(v.rect.h + 1e-6);
    }
  });

  // Was a known defect (QA, 2026-12-16): a zero-area panel cut the area. fitView now ignores panels
  // with w <= 0 or h <= 0.
  it("a zero-size or negative-size panel changes nothing", () => {
    for (const p of degenerate) expect(fitView(76, 40, 1512, 796, 2, [p])).toEqual(fitView(76, 40, 1512, 796, 2));
  });

  it("a zero-size panel at the edge doesn't shrink the fit", () => {
    expect(fitView(76, 40, 1512, 796, 2, [{ x: 1512, y: 0, w: 0, h: 0 }])).toEqual(fitView(76, 40, 1512, 796, 2));
    expect(fitView(76, 40, 1512, 796, 2, [{ x: 0, y: 0, w: 0, h: 0 }])).toEqual(fitView(76, 40, 1512, 796, 2));
  });

  it("overlapping panels count as their union", () => {
    const a = { x: 1100, y: 0, w: 300, h: 400 };
    const b = { x: 1200, y: 100, w: 312, h: 300 };
    const v = fitView(30, 20, 1512, 796, 1, [a, b]);
    expect(clear(v.rect, a) && clear(v.rect, b)).toBe(true);
    // The same as one panel covering both.
    const u = { x: 1100, y: 0, w: 412, h: 400 };
    expect(v.scale).toBe(fitView(30, 20, 1512, 796, 1, [u]).scale);
  });

  it("the same panel twice is the same as once, and order doesn't matter", () => {
    const team = { x: 6, y: 12, w: 306, h: 676 };
    const inbox = { x: 968, y: 4, w: 306, h: 105 };
    const one = fitView(76, 40, 1280, 696, 2, [team, inbox]);
    expect(fitView(76, 40, 1280, 696, 2, [team, team, inbox, inbox])).toEqual(one);
    expect(fitView(76, 40, 1280, 696, 2, [inbox, team]).scale).toBe(one.scale);
  });

  it("a panel entirely outside the area changes nothing", () => {
    for (const p of [{ x: 1300, y: 0, w: 300, h: 400 }, { x: 0, y: -500, w: 300, h: 400 }, { x: -400, y: 0, w: 300, h: 900 }, { x: 0, y: 700, w: 1280, h: 100 }])
      expect(fitView(76, 40, 1280, 696, 1, [p])).toEqual(fitView(76, 40, 1280, 696, 1));
  });

  it("a panel poking in from outside only takes what's inside", () => {
    // Right panel half off-screen: only 150 px of it is over the area.
    const v = fitView(30, 20, 1280, 696, 1, [{ x: 1130, y: -40, w: 300, h: 2000 }]);
    expect(v.rect).toEqual({ x: 0, y: 0, w: 1130, h: 696 });
  });

  it("whatever the panels, the rectangle is in the area, clear of every panel or the whole area, and holds the map unless at the smallest scale", () => {
    // A deterministic pseudo-random sweep.
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    for (let i = 0; i < 2000; i++) {
      const [aw, ah] = [800 + Math.floor(rnd() * 1000), 500 + Math.floor(rnd() * 600)];
      const dpr = rnd() < 0.5 ? 1 : 2;
      const [w, h] = [20 + Math.floor(rnd() * 70), 15 + Math.floor(rnd() * 35)];
      const panels: Rect[] = Array.from({ length: Math.floor(rnd() * 4) }, () => ({
        x: Math.floor(rnd() * aw * 1.2) - 100,
        y: Math.floor(rnd() * ah * 1.2) - 100,
        w: Math.floor(rnd() * aw * 0.6),
        h: Math.floor(rnd() * ah * 1.1),
      }));
      const v = fitView(w, h, aw, ah, dpr, panels);
      expect(inside(v.rect, aw, ah)).toBe(true);
      expect(v.scale).toBeGreaterThanOrEqual(0.5);
      expect(v.scale).toBeLessThanOrEqual(2 * dpr);
      expect((v.scale * 4) % 1).toBe(0);
      // Never bigger than with no panels.
      expect(v.scale).toBeLessThanOrEqual(fitScale(w, h, aw, ah, dpr));
      const isWhole = v.rect.x === 0 && v.rect.y === 0 && v.rect.w === aw && v.rect.h === ah;
      if (!isWhole) {
        for (const p of panels) if (p.w > 0 && p.h > 0) expect(clear(v.rect, p)).toBe(true);
        // The map fits the free rectangle, or (D36 fallback) nothing could hold it, so Fit keeps the
        // smallest scale in the free rectangle and accepts a little overlap.
        const m = mapPx(w, h, v.scale, dpr);
        const holds = m.w <= v.rect.w + 1e-6 && m.h <= v.rect.h + 1e-6;
        if (!holds) expect(v.scale).toBe(0.5);
      } else expect(v).toEqual({ scale: fitScale(w, h, aw, ah, dpr), rect: whole(aw, ah) });
    }
  });
});

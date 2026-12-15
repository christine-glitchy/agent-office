import { describe, expect, it } from "vitest";
import { THEMES } from "./index";
import { PALETTES } from "./palettes";
import { STATUS } from "./status";
import { setTheme } from "../office/art";
import { emptyArtUrl, ornamentUrl, themeOrnament } from "../ui/pixelArt";

const hex = /^#[0-9a-f]{6}$/i;
const lum = (c: string) => {
  const ch = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = [1, 3, 5].map((i) => ch(parseInt(c.slice(i, i + 2), 16)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

/** Every colour string anywhere in a palette (arrays and nested objects included). */
const colours = (v: unknown): string[] =>
  typeof v === "string" ? [v.toLowerCase()] : Array.isArray(v) ? v.flatMap(colours) : v && typeof v === "object" ? Object.values(v).flatMap(colours) : [];

describe("theme palettes (P4-P6)", () => {
  it("there is a palette for every theme", () => {
    expect(Object.keys(PALETTES).sort()).toEqual(THEMES.map((t) => t.id).sort());
  });

  for (const [id, p] of Object.entries(PALETTES)) {
    it(`${id}: room-name plates (C4) have plate, plateEdge and plateInk, and the lettering reads`, () => {
      expect(p.plate).toMatch(hex);
      expect(p.plateEdge).toMatch(hex);
      expect(p.plateInk).toMatch(hex);
      expect(p.plateEdge.toLowerCase()).not.toBe(p.plate.toLowerCase());
      // Plates carry small text: hold them to the 4.5:1 body-text bar.
      expect(contrast(p.plateInk, p.plate)).toBeGreaterThanOrEqual(4.5);
    });

    it(`${id}: status colours aren't used as decoration (C7)`, () => {
      const used = new Set(colours(p));
      for (const s of [STATUS.needs, STATUS.working, STATUS.done, "#e5b567"]) expect(used.has(s)).toBe(false);
    });
  }
});

describe("dialog ornaments and empty-state art (P5)", () => {
  it("each theme picks its own ornament", () => {
    const want = { "pink-venom": "heart", euphoria: "heart", midnight: "moon", dream: "star", summer: "star" } as const;
    for (const t of THEMES) {
      setTheme(t.id);
      expect(themeOrnament()).toBe(want[t.id]);
    }
  });

  it("without a canvas, the art is just missing (an empty URL), never an error", () => {
    for (const t of THEMES) {
      setTheme(t.id);
      for (const k of ["star", "moon", "heart"] as const) expect(typeof ornamentUrl(k)).toBe("string");
      for (const k of ["inbox", "team", "screens", "book"] as const) expect(typeof emptyArtUrl(k)).toBe("string");
    }
  });
});

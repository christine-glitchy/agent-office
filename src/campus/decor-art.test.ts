// @ts-expect-error no @types/node here; vitest runs in node (as in status.test.ts).
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import extras from "../game/extras.json";
import { THEMES } from "../themes";
import { STATUS } from "../themes/status";

// --- A tiny fake canvas (there's no canvas in the test runner): each pixel keeps its colour string. ---

type Px = (string | null)[];

const rgbOf = (col: string): [number, number, number] => {
  const m = col.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
  if (m) return [+m[1], +m[2], +m[3]];
  if (/^#[0-9a-f]{6}$/i.test(col)) {
    const n = parseInt(col.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  throw new Error(`not an opaque colour: ${col}`);
};

class FakeCtx {
  fillStyle = "";
  imageSmoothingEnabled = true;
  constructor(private c: FakeCanvas) {}
  private put(x: number, y: number, v: string | null) {
    if (v === null || x < 0 || y < 0 || x >= this.c.width || y >= this.c.height) return;
    this.c.px[y * this.c.width + x] = v;
  }
  fillRect(x: number, y: number, w: number, h: number) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.put(i, j, this.fillStyle);
  }
  drawImage(src: FakeCanvas, ...a: number[]) {
    if (a.length === 2) {
      for (let j = 0; j < src.height; j++) for (let i = 0; i < src.width; i++) this.put(a[0] + i, a[1] + j, src.px[j * src.width + i]);
      return;
    }
    // Nearest-neighbour scaling (sx, sy, sw, sh, dx, dy, dw, dh).
    const [sx, sy, sw, sh, dx, dy, dw, dh] = a;
    for (let j = 0; j < dh; j++)
      for (let i = 0; i < dw; i++) this.put(dx + i, dy + j, src.px[(sy + Math.floor((j * sh) / dh)) * src.width + sx + Math.floor((i * sw) / dw)]);
  }
  getImageData(x: number, y: number, w: number, h: number) {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const v = this.c.px[(y + j) * this.c.width + x + i];
        if (!v) continue;
        const [r, g, b] = rgbOf(v);
        data.set([r, g, b, 255], (j * w + i) * 4);
      }
    return { data };
  }
}

class FakeCanvas {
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

/** A made-up figure for the poster and plush frames (never the real pack): `w` × `h`, filled with
 * `fill`, or left empty so only the frame's own colours are on it. */
function fixture(w: number, h: number, fill: string | null): HTMLCanvasElement {
  const c = new FakeCanvas();
  c.width = w;
  c.height = h;
  if (fill) c.px.fill(fill);
  return c as unknown as HTMLCanvasElement;
}

const pixels = (c: HTMLCanvasElement) => (c as unknown as FakeCanvas).px;
const colours = (c: HTMLCanvasElement) => new Set(pixels(c).filter((v): v is string => v !== null));

// --- statusSafe ---

/** CIE L*a*b* (D65) of an sRGB colour. */
function lab(col: string): [number, number, number] {
  const [r, g, b] = rgbOf(col).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
  const y = r * 0.2126 + g * 0.7152 + b * 0.0722;
  const z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}
const deltaE = (a: string, b: string) => {
  const [p, q] = [lab(a), lab(b)];
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
};

/** The usage amber, read from the design tokens so the two stay in step. */
const USAGE_AMBER = (readFileSync(new URL("../styles/base.css", import.meta.url), "utf8") as string).match(/--usage-mid:\s*(#[0-9a-f]{6})/i)![1];

/**
 * The colours that carry status in the world: needs you (dots, screens; "waiting" is drawn in the
 * same red), working blue, done green, the needs-you tag, and the usage amber (C7 retired it from
 * decoration). The done badge's dark ink isn't here: it only ever sits under a white ✓.
 */
const SIGNALS = { needs: STATUS.needs, working: STATUS.working, done: STATUS.done, needsTag: STATUS.needsTag, amber: USAGE_AMBER };

/**
 * How far a decoration colour must stay from every signal: CIE76 ΔE 15. About 2.3 is the smallest
 * difference anyone sees side by side; status marks are a few pixels seen at a glance, never side by
 * side, so the bar is set where a colour reads as a different colour, not a different shade. 15 is
 * the line that rejects the near misses the palettes already have (MIDNIGHT's lamp shade, 12.4 from
 * working blue; EUPHORIA's dark chair, 8.5; the trophies' gold, 12.6 from the amber) and keeps the
 * theme colours the items are built from (EUPHORIA's pale-blue accent, 17.6 from working blue).
 */
const CLEAR = 15;

/** The signals a colour sits too near, with the distance; empty when it's safe. */
function statusSafe(col: string): string[] {
  return Object.entries(SIGNALS).flatMap(([k, s]) => {
    const d = deltaE(col, s);
    return d < CLEAR ? [`${col} is ${d.toFixed(1)} from ${k}`] : [];
  });
}

// --- the tests ---

type Art = typeof import("./decor-art");
type OfficeArt = typeof import("../office/art");
let decor: Art;
let office: OfficeArt;

const ITEMS = (extras as { items: { id: string; kind: string }[] }).items.filter((i) => i.kind === "decoration").map((i) => i.id);

/** Every sprite fits a 1 × 1 footprint: 16 art px wide and at most 32 tall, plus the one-pixel
 * outline, bottom-aligned like a prop (so `up` is its height above the 16 px tile, outline included). */
function fits(s: { img: HTMLCanvasElement; up: number }) {
  expect(s.img.width).toBeLessThanOrEqual(18);
  expect(s.img.height).toBeLessThanOrEqual(34);
  expect(s.up).toBe(s.img.height - 17);
  expect(s.up).toBeGreaterThanOrEqual(1);
  // Whole pixels, and something actually drawn.
  expect(Number.isInteger(s.img.width) && Number.isInteger(s.img.height)).toBe(true);
  expect(pixels(s.img).some((v) => v !== null)).toBe(true);
}

describe("decoration art (batch 3A)", () => {
  beforeAll(async () => {
    vi.stubGlobal("document", { createElement: () => new FakeCanvas() });
    office = await import("../office/art");
    decor = await import("./decor-art");
  });
  afterAll(() => vi.unstubAllGlobals());

  it("statusSafe itself catches the status colours and their near misses", () => {
    for (const s of Object.values(SIGNALS)) expect(statusSafe(s)).not.toEqual([]);
    expect(statusSafe("#8fc4ff")).not.toEqual([]); // MIDNIGHT's lamp shade, near working blue
    expect(statusSafe("#e8c25a")).not.toEqual([]); // the trophies' gold, near the amber
    expect(statusSafe("#ffffff")).toEqual([]);
    expect(statusSafe("#2a2433")).toEqual([]);
  });

  it("the catalogue has the eighteen decorations this art draws (ten from 3A, eight seasonal from 3B)", () => {
    expect([...ITEMS].sort()).toEqual(
      [
        "balloon-bunch", "cloud-lamp", "flower-planter", "fountain", "gold-record", "lightstick-vase", "mirror-ball", "plush-pile", "star-lantern", "tour-banner",
        "trophy-display", "gold-garland", "letter-board", "heart-lightstick", "festival-lantern", "stall-sign", "pumpkin-lantern", "costume-rack",
      ].sort(),
    );
  });

  it("no two catalogue items look the same (each seasonal item is its own drawing)", () => {
    office.setTheme("dream");
    const looks = new Set(ITEMS.map((id) => pixels(decor.decorSprite(id)!.img).join("|")));
    expect(looks.size).toBe(ITEMS.length);
  });

  for (const t of THEMES) {
    it(`${t.id}: every catalogue item has a sprite that fits one tile and keeps clear of status colours`, () => {
      office.setTheme(t.id);
      const bad: string[] = [];
      for (const id of ITEMS) {
        const s = decor.decorSprite(id);
        expect(s, id).not.toBeNull();
        fits(s!);
        for (const col of colours(s!.img)) bad.push(...statusSafe(col).map((m) => `${id}: ${m}`));
      }
      expect(bad).toEqual([]);
    });

    it(`${t.id}: the poster and plush frames keep clear of status colours`, () => {
      office.setTheme(t.id);
      const bad: string[] = [];
      // An empty figure, so only the frame's own colours are on the sprite.
      for (const s of [decor.posterSprite(fixture(32, 32, null)), decor.plushSprite(fixture(18, 26, null))])
        for (const col of colours(s.img)) bad.push(...statusSafe(col));
      expect(bad).toEqual([]);
    });
  }

  it("unknown ids have no sprite", () => {
    office.setTheme("dream");
    for (const id of ["", "nope", "toString", "__proto__", "item:star-lantern", "Star-Lantern"]) expect(decor.decorSprite(id)).toBeNull();
  });

  it("item sprites are cached per theme, and redrawn in a new theme", () => {
    office.setTheme("pink-venom");
    const a = decor.decorSprite("mirror-ball");
    expect(decor.decorSprite("mirror-ball")).toBe(a);
    office.setTheme("summer");
    const b = decor.decorSprite("mirror-ball");
    expect(b).not.toBe(a);
    expect(decor.decorSprite("mirror-ball")).toBe(b);
  });

  it("every theme draws its own colours (the art follows P)", () => {
    const looks = new Set<string>();
    for (const t of THEMES) {
      office.setTheme(t.id);
      looks.add(pixels(decor.decorSprite("balloon-bunch")!.img).join("|"));
    }
    expect(looks.size).toBe(THEMES.length);
  });

  it("posters and plushies fit one tile for figures of any size, including empty and huge ones", () => {
    office.setTheme("euphoria");
    for (const [w, h] of [[18, 26], [32, 32], [24, 40], [64, 64], [200, 120], [1, 1], [0, 0]]) {
      fits(decor.posterSprite(fixture(w, h, "#123456")));
      fits(decor.plushSprite(fixture(w, h, "#123456")));
    }
  });

  it("posters and plushies are cached per source canvas and theme: the same object twice", () => {
    office.setTheme("midnight");
    const face = fixture(32, 32, "#654321");
    const body = fixture(18, 26, "#654321");
    const poster = decor.posterSprite(face);
    const plush = decor.plushSprite(body);
    expect(decor.posterSprite(face)).toBe(poster);
    expect(decor.plushSprite(body)).toBe(plush);
    // Another figure is another sprite; another theme redraws.
    expect(decor.posterSprite(fixture(32, 32, "#654321"))).not.toBe(poster);
    office.setTheme("dream");
    expect(decor.posterSprite(face)).not.toBe(poster);
    expect(decor.plushSprite(body)).not.toBe(plush);
    office.setTheme("midnight");
    expect(decor.posterSprite(face)).toBe(poster);
  });

  it("the plush is the figure halved: each 2 × 2 block in its commonest colour, darker on a tie", () => {
    office.setTheme("dream");
    // 4 × 4: a left half of #aa0000, a right half of #0000aa, and one #111111 pixel in each right block.
    const body = fixture(4, 4, null);
    const px = pixels(body);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) px[y * 4 + x] = x < 2 ? "#aa0000" : "#0000aa";
    px[0 * 4 + 3] = "#111111";
    px[2 * 4 + 3] = "#111111";
    px[3 * 4 + 2] = "#111111"; // the bottom-right block is now a 2–2 tie, so the darker wins
    const s = decor.plushSprite(body);
    const img = s.img as unknown as FakeCanvas;
    const found = img.px.filter((v): v is string => !!v && /^rgb\((170,0,0|0,0,170|17,17,17)\)$/.test(v));
    // Two rows of two: left blocks red, top-right blue, bottom-right dark.
    expect(found.sort()).toEqual(["rgb(0,0,170)", "rgb(17,17,17)", "rgb(170,0,0)", "rgb(170,0,0)"]);
  });

  it("the poster shows the portrait inside its frame, the figure's colours kept", () => {
    office.setTheme("summer");
    const s = decor.posterSprite(fixture(24, 24, "#123456"));
    const n = pixels(s.img).filter((v) => v === "rgb(18,52,86)").length;
    // 24 px shrinks by 2 to 12 × 12, inside the 12 × 13 picture area.
    expect(n).toBe(144);
  });
});

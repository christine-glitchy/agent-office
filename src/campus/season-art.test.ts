// @ts-expect-error no @types/node here; vitest runs in node (as in status.test.ts).
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Room } from "../api";
import { THEMES } from "../themes";
import { STATUS } from "../themes/status";
import { DEPTS } from "./departments";

// --- A small fake canvas that really composites (there's no canvas in the test runner). Kept in this
// file, as the weather and decoration tests keep theirs: a shared helper would need its own owner. ---

function parseColour(col: string): [number, number, number, number] {
  const m = col.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/);
  if (m) return [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]];
  if (/^#[0-9a-f]{6}$/i.test(col)) {
    const n = parseInt(col.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  throw new Error(`not a colour this fake knows: ${col}`);
}

class FakeCtx {
  fillStyle = "";
  imageSmoothingEnabled = true;
  /** Every colour filled with, as given. */
  styles = new Set<string>();
  constructor(private c: FakeCanvas) {}
  private blend(x: number, y: number, r: number, g: number, b: number, a: number) {
    if (a <= 0 || x < 0 || y < 0 || x >= this.c.width || y >= this.c.height) return;
    const d = this.c.data;
    const p = (y * this.c.width + x) * 4;
    const da = d[p + 3] / 255;
    const oa = a + da * (1 - a);
    d[p] = Math.round((r * a + d[p] * da * (1 - a)) / oa);
    d[p + 1] = Math.round((g * a + d[p + 1] * da * (1 - a)) / oa);
    d[p + 2] = Math.round((b * a + d[p + 2] * da * (1 - a)) / oa);
    d[p + 3] = Math.round(oa * 255);
  }
  fillRect(x: number, y: number, w: number, h: number) {
    this.styles.add(this.fillStyle);
    const [r, g, b, a] = parseColour(this.fillStyle);
    for (let j = Math.max(0, y); j < Math.min(this.c.height, y + h); j++) for (let i = Math.max(0, x); i < Math.min(this.c.width, x + w); i++) this.blend(i, j, r, g, b, a);
  }
  clearRect(x: number, y: number, w: number, h: number) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < this.c.width && j < this.c.height) this.c.data.fill(0, (j * this.c.width + i) * 4, (j * this.c.width + i) * 4 + 4);
  }
  drawImage(src: FakeCanvas, x: number, y: number) {
    for (let j = 0; j < src.height; j++)
      for (let i = 0; i < src.width; i++) {
        const p = (j * src.width + i) * 4;
        this.blend(x + i, y + j, src.data[p], src.data[p + 1], src.data[p + 2], src.data[p + 3] / 255);
      }
  }
  getImageData(x: number, y: number, w: number, h: number) {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) data.set(this.c.data.subarray(((y + j) * this.c.width + x + i) * 4, ((y + j) * this.c.width + x + i) * 4 + 4), (j * w + i) * 4);
    return { data, width: w, height: h };
  }
}

class FakeCanvas {
  private w = 0;
  private h = 0;
  private ctx: FakeCtx | undefined;
  data = new Uint8ClampedArray(0);
  get width() {
    return this.w;
  }
  set width(v: number) {
    this.w = v;
    this.data = new Uint8ClampedArray(v * this.h * 4);
  }
  get height() {
    return this.h;
  }
  set height(v: number) {
    this.h = v;
    this.data = new Uint8ClampedArray(this.w * v * 4);
  }
  getContext() {
    return (this.ctx ??= new FakeCtx(this));
  }
  toDataURL() {
    return "data:fake";
  }
  /** The pixel at (x, y) as `#rrggbb`, or null where nothing is drawn. */
  at(x: number, y: number): string | null {
    const p = (y * this.w + x) * 4;
    if (this.data[p + 3] === 0) return null;
    return `#${((1 << 24) | (this.data[p] << 16) | (this.data[p + 1] << 8) | this.data[p + 2]).toString(16).slice(1)}`;
  }
}

function fresh(w: number, h: number): [FakeCanvas, FakeCtx] {
  const c = new FakeCanvas();
  c.width = w;
  c.height = h;
  return [c, c.getContext()];
}
const fake = (c: HTMLCanvasElement) => c as unknown as FakeCanvas;
const asCtx = (g: FakeCtx) => g as unknown as CanvasRenderingContext2D;

// --- statusSafe (as in decor-art.test.ts) ---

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

type SeasonArt = typeof import("./season-art");
type OfficeArt = typeof import("../office/art");
type CampusLayoutMod = typeof import("./layout");
let season: SeasonArt;
let office: OfficeArt;
let campus: CampusLayoutMod;

const SEASONS = ["spring", "summer", "autumn", "winter"] as const;
const EVENTS = [null, "year-end-awards", "fan-love-week", "campus-festival", "costume-party"] as const;
const KINDS = ["lamp-post", "garden-tree", "bush", "flower-box", "parasol-table", "photo-arch"];
const CAMPUS_THEMES = THEMES.filter((t) => t.campus).map((t) => t.id);

const room = (i: number): Room => ({ id: `r${i}`, name: `room ${i}`, original: `room ${i}`, path: `/r${i}`, kind: "repo", color: null, areas: [] });
/** A small campus: one studio in each department. */
function smallCampus() {
  const rooms = DEPTS.map((_, i) => room(i));
  return campus.campusLayout(rooms, new Map(rooms.map((r) => [r.id, 1])), new Map(rooms.map((r, i) => [r.id, DEPTS[i].id])));
}

describe("season art (batch 3B)", () => {
  beforeAll(async () => {
    vi.stubGlobal("document", { createElement: () => new FakeCanvas() });
    office = await import("../office/art");
    season = await import("./season-art");
    campus = await import("./layout");
  });
  afterAll(() => vi.unstubAllGlobals());

  it("statusSafe itself catches the status colours and their near misses", () => {
    for (const s of Object.values(SIGNALS)) expect(statusSafe(s)).not.toEqual([]);
    expect(statusSafe("#8fc4ff")).not.toEqual([]);
    expect(statusSafe("rgba(240,123,107,0.2)")).not.toEqual([]);
    expect(statusSafe("#ffffff")).toEqual([]);
  });

  for (const t of THEMES) {
    it(`${t.id}: the ground draws for every season and event, deterministically, in safe colours`, () => {
      office.setTheme(t.id);
      const l = smallCampus();
      const tiles = l.tiles.slice();
      const bad = new Set<string>();
      for (const s of SEASONS)
        for (const e of EVENTS) {
          const [c, g] = fresh(l.w * 16, l.h * 16);
          season.seasonFloor(asCtx(g), l, { season: s, event: e });
          const [c2, g2] = fresh(l.w * 16, l.h * 16);
          season.seasonFloor(asCtx(g2), l, { season: s, event: e });
          expect(c2.data.join() === c.data.join(), `${s}/${e} is deterministic`).toBe(true);
          for (const col of g.styles) for (const m of statusSafe(col)) bad.add(`${s}/${e}: ${m}`);
          // Summer's dream house is never dressed; the campus is, except a plain summer.
          const drawn = c.data.some((v, k) => k % 4 === 3 && v > 0);
          expect(drawn, `${s}/${e}`).toBe(t.campus && (s !== "summer" || e === "year-end-awards"));
        }
      expect([...bad]).toEqual([]);
      // Paint only: the layout (and so walking) is untouched.
      expect(l.tiles).toEqual(tiles);
    });
  }

  it("the office (no campus) is never dressed", async () => {
    office.setTheme("dream");
    const { layoutOffice } = await import("../office/layout");
    const l = layoutOffice([room(0)], new Map([["r0", 1]]));
    const [c, g] = fresh(l.w * 16, l.h * 16);
    season.seasonFloor(asCtx(g), l, { season: "winter", event: "year-end-awards" });
    expect(c.data.some((v) => v > 0)).toBe(false);
  });

  for (const t of CAMPUS_THEMES)
    it(`${t}: winter covers about half the lawn, leaves the paths swept clear, and dusts only the deck's edges`, () => {
      office.setTheme(t);
      const l = smallCampus();
      const [c, g] = fresh(l.w * 16, l.h * 16);
      season.seasonFloor(asCtx(g), l, { season: "winter", event: null });
      let lawn = 0;
      let snowy = 0;
      let path = 0;
      for (let j = 0; j < l.h; j++)
        for (let i = 0; i < l.w; i++) {
          const tile = l.tiles[j * l.w + i];
          if (tile !== 5 && tile !== 6) continue;
          // Flower patches are covered by their own snow mound: count the open lawn only.
          if (l.props.some((p) => p.kind === "flower-patch" && i >= p.x && i < p.x + p.w && j >= p.y && j < p.y + p.h)) continue;
          for (let y = 0; y < 16; y++)
            for (let x = 0; x < 16; x++) {
              const on = c.at(i * 16 + x, j * 16 + y) !== null;
              if (tile === 5) {
                lawn++;
                if (on) snowy++;
              } else if (on) path++;
            }
        }
      expect(path).toBe(0);
      expect(snowy / lawn).toBeGreaterThan(0.35);
      expect(snowy / lawn).toBeLessThan(0.65);
      // The middle of a deck tile away from every wall stays clear.
      const j = l.tiles.findIndex((v, k) => v === 14 && l.tiles[k - l.w] === 14 && l.tiles[k + l.w] === 14 && l.tiles[k - 1] === 14 && l.tiles[k + 1] === 14);
      expect(j).toBeGreaterThan(0);
      const [i, jj] = [j % l.w, Math.floor(j / l.w)];
      if (!l.props.some((p) => i >= p.x && i < p.x + p.w && jj >= p.y && jj < p.y + p.h)) expect(c.at(i * 16 + 8, jj * 16 + 8)).toBeNull();
    });

  it("the Awards carpet runs two tiles wide from the main path to the lobby's front door, in the accent, gold-roped", () => {
    for (const t of CAMPUS_THEMES) {
      office.setTheme(t);
      const l = smallCampus();
      const run = season.lobbyApproach(l)!;
      expect(run, t).not.toBeNull();
      // The door: two door tiles in the lobby's wall, the main path above it.
      expect(l.tiles[run.y1 * l.w + run.x]).toBe(4);
      expect(l.tiles[run.y1 * l.w + run.x + 1]).toBe(4);
      expect(l.tiles[(run.y1 - 1) * l.w + run.x]).toBe(6);
      expect(run.y1 - run.y0).toBe(3);
      const [c, g] = fresh(l.w * 16, l.h * 16);
      season.seasonFloor(asCtx(g), l, { season: "summer", event: "year-end-awards" });
      const ink = season.seasonInk();
      const mid = c.at(run.x * 16 + 6, (run.y0 + 1) * 16 + 4);
      expect(mid).not.toBeNull();
      expect(parseColour(mid!).slice(0, 3)).toEqual(parseColour(ink.carpet).slice(0, 3));
      expect(statusSafe(ink.carpet)).toEqual([]);
      // Gold rope along its left edge.
      expect(c.at(run.x * 16 + 1, (run.y0 + 1) * 16 + 8)).toBe("#f2cf3e");
      // Nothing outside the run on the path beside it.
      expect(c.at((run.x - 2) * 16 + 8, (run.y0 + 1) * 16 + 8)).toBeNull();
    }
  });

  it("D45: Midnight's snow is moonlit periwinkle, and the carpet is each theme's accent", () => {
    office.setTheme("midnight");
    let k = season.seasonInk();
    expect([k.snow, k.snowLo, k.snowShadow]).toEqual(["#dce3f7", "#c3c8ea", "#9a98d0"]);
    expect(k.carpet).toBe("#7a5cf0");
    office.setTheme("euphoria");
    expect(season.seasonInk().carpet).toBe("#c48d7e");
    // Pink Venom and Dream: their accent deepened, as before.
    for (const t of ["pink-venom", "dream"] as const) {
      office.setTheme(t);
      k = season.seasonInk();
      expect(k.carpet).toBe(office.shade(office.P.chair, -0.22));
      expect(k.autumnTint.endsWith(",0.1)")).toBe(true);
    }
  });

  for (const t of CAMPUS_THEMES)
    it(`${t}: every prop variant is the plain sprite's size and anchor, with new colours clear of status`, () => {
      office.setTheme(t);
      office.setScenery?.({ season: null, event: null } as never);
      const bad: string[] = [];
      for (const kind of KINDS) {
        const plain = office.propSprite(kind)!;
        const pc = fake(plain.img);
        for (const s of SEASONS)
          for (const e of EVENTS) {
            const v = season.seasonProp(kind, { season: s, event: e });
            if (!v) continue;
            expect(v.img.width, `${kind} ${s}/${e}`).toBe(plain.img.width);
            expect(v.img.height, `${kind} ${s}/${e}`).toBe(plain.img.height);
            expect(v.up, `${kind} ${s}/${e}`).toBe(plain.up);
            expect(v.img).not.toBe(plain.img);
            const vc = fake(v.img);
            for (let y = 0; y < vc.height; y++)
              for (let x = 0; x < vc.width; x++) {
                const a = vc.at(x, y);
                if (a && a !== pc.at(x, y)) bad.push(...statusSafe(a).map((m) => `${kind} ${s}/${e}: ${m}`));
              }
          }
      }
      expect([...new Set(bad)]).toEqual([]);
    });

  it("props change where the scene says, and stay plain where it doesn't", () => {
    office.setTheme("dream");
    const plainScene = { season: "summer", event: null } as const;
    for (const kind of KINDS) expect(season.seasonProp(kind, plainScene), kind).toBeNull();
    for (const kind of ["garden-tree", "bush", "lamp-post"]) expect(season.seasonProp(kind, { season: "winter", event: null }), kind).not.toBeNull();
    for (const kind of ["garden-tree", "bush", "lamp-post"]) expect(season.seasonProp(kind, { season: "spring", event: null }), kind).not.toBeNull();
    for (const kind of ["garden-tree", "bush"]) expect(season.seasonProp(kind, { season: "autumn", event: null }), kind).not.toBeNull();
    expect(season.seasonProp("lamp-post", { season: "summer", event: "year-end-awards" })).not.toBeNull();
    for (const kind of ["desk-chair", "speaker", "nope", "", "__proto__", "toString"]) expect(season.seasonProp(kind, { season: "winter", event: "year-end-awards" }), kind).toBeNull();
    // Summer's dream house: never.
    office.setTheme("summer");
    for (const kind of KINDS) expect(season.seasonProp(kind, { season: "winter", event: "year-end-awards" })).toBeNull();
  });

  it("prop variants are cached per theme and scene", () => {
    office.setTheme("midnight");
    const a = season.seasonProp("garden-tree", { season: "winter", event: null });
    expect(season.seasonProp("garden-tree", { season: "winter", event: null })).toBe(a);
    expect(season.seasonProp("garden-tree", { season: "spring", event: null })).not.toBe(a);
    office.setTheme("euphoria");
    expect(season.seasonProp("garden-tree", { season: "winter", event: null })).not.toBe(a);
  });

  it("the Awards banner: only for the Awards, safe colours, the same size in every theme", () => {
    const sizes = new Set<string>();
    for (const t of CAMPUS_THEMES) {
      office.setTheme(t);
      expect(season.stageBanner({ season: "winter", event: null })).toBeNull();
      expect(season.stageBanner({ season: "winter", event: "fan-love-week" })).toBeNull();
      const b = season.stageBanner({ season: "summer", event: "year-end-awards" })!;
      sizes.add(`${b.img.width}x${b.img.height}`);
      const bc = fake(b.img);
      for (let y = 0; y < bc.height; y++)
        for (let x = 0; x < bc.width; x++) {
          const a = bc.at(x, y);
          if (a) expect(statusSafe(a), `${t} ${a}`).toEqual([]);
        }
    }
    expect([...sizes]).toEqual(["48x17"]);
    office.setTheme("summer");
    expect(season.stageBanner({ season: "winter", event: "year-end-awards" })).toBeNull();
  });
});

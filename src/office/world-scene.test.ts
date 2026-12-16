// A new season or event redraws the campus once, even with no new snapshot (an idle office after
// midnight on 1 December): Office calls refreshScene() when App's scene changes. The same scene
// rebuilds nothing. Same canvas stubs as world-decor.test.ts (every 2D call a no-op).
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Agent, Room } from "../api";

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

let World: typeof import("./world").World;
let art: typeof import("./art");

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
  ({ World } = await import("./world"));
  art = await import("./art");
});
afterAll(() => {
  art.setScenery(null);
  vi.unstubAllGlobals();
});

const ROOMS: Room[] = [{ id: "r1", name: "Sync", original: "sync", path: "/x/sync", kind: "repo", color: null, areas: [] }];
const COS = {
  id: "cos", name: "Mina", roomId: "", role: "cos", managed: false, title: "", task: "", state: "idle", brief: null, activity: null,
  prompt: null, updatedAt: 0, unread: false, area: null, helpers: [], ask: null, desk: null, work: 0, blocked: false, screens: [],
} as Agent;

function world(theme: "dream" | "summer") {
  art.setTheme(theme);
  art.setScenery({ season: "autumn", event: null });
  const host = { appendChild: () => undefined, clientWidth: 1200, clientHeight: 800 } as unknown as HTMLElement;
  const w = new World(host, { onArea: vi.fn(), onFocus: vi.fn() } as never);
  w.setData(ROOMS, [COS], "Mina", null, "idle");
  const rebuild = vi.spyOn(w as never as { rebuild: (l: unknown) => void }, "rebuild");
  return { w, rebuild };
}

describe("a new season with no new snapshot", () => {
  it("rebuilds the campus once, and the same scene again rebuilds nothing", () => {
    const { w, rebuild } = world("dream");
    w.refreshScene();
    expect(rebuild).not.toHaveBeenCalled();
    const floor = (w as never as { floor: unknown }).floor;
    art.setScenery({ season: "winter", event: "year-end-awards" });
    w.refreshScene();
    expect(rebuild).toHaveBeenCalledTimes(1);
    expect((w as never as { floor: unknown }).floor).not.toBe(floor);
    w.refreshScene();
    art.setScenery({ season: "winter", event: "year-end-awards" });
    w.refreshScene();
    expect(rebuild).toHaveBeenCalledTimes(1);
    // A snapshot afterwards finds nothing new either.
    w.setData(ROOMS, [COS], "Mina", null, "idle");
    expect(rebuild).toHaveBeenCalledTimes(1);
    // Seasonal looks switched off: the plain campus, once.
    art.setScenery(null);
    w.refreshScene();
    w.refreshScene();
    expect(rebuild).toHaveBeenCalledTimes(2);
    w.dispose();
  });
});

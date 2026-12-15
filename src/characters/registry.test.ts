import { beforeEach, describe, expect, it, vi } from "vitest";

// The backend, faked: each test says what character_packs answers.
const characterPacks = vi.fn();
vi.mock("../api", () => ({ api: { characterPacks: (...a: unknown[]) => characterPacks(...a), setCharacterName: vi.fn() } }));

const SHEETS = { "sheet.png": "data:image/png;base64,AAAA" };
const ch = (id: string) => ({ id, name: `Figure ${id}`, body: [0, 0, 20, 40], portrait: [0, 0, 20, 20] });
const pack = (id: string, ids: string[], extra: Record<string, unknown> = {}) => ({
  manifest: { format: 2, id, provenance: "original", sheet: "sheet.png", characters: ids.map(ch), ...extra },
  sheets: SHEETS,
});
const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
};

describe("reading collections in the app", () => {
  beforeEach(() => {
    vi.resetModules();
    characterPacks.mockReset();
  });

  it("keeps what's showing when a Reload can't read the collections, and says why", async () => {
    const reg = await import("./registry");
    characterPacks.mockResolvedValueOnce([pack("crew", ["s01", "s02"], { legacyIds: true, autoAssign: true })]);
    await reg.charactersReady();
    expect(reg.collections().map((c) => c.id)).toEqual(["crew"]);
    const gen = reg.charactersGeneration();

    characterPacks.mockRejectedValueOnce("disk on fire");
    await reg.reloadCharacters();
    expect(reg.collections().map((c) => c.id)).toEqual(["crew"]);
    expect(reg.character("s01")).toBeDefined();
    expect(reg.loadProblems().errors.join(" ")).toContain("disk on fire");
    // Nobody is redrawn: nothing they wear changed.
    expect(reg.charactersGeneration()).toBe(gen);
  });

  it("starts with no collections, and says why, when the first read fails", async () => {
    const reg = await import("./registry");
    characterPacks.mockRejectedValueOnce("no such command");
    await reg.charactersReady();
    expect(reg.hasPack()).toBe(false);
    expect(reg.loadProblems().errors.join(" ")).toContain("no such command");
  });

  it("applies only the latest read when two overlap", async () => {
    const reg = await import("./registry");
    const slow = deferred<unknown>();
    const fast = deferred<unknown>();
    characterPacks.mockReturnValueOnce(slow.promise).mockReturnValueOnce(fast.promise);
    const a = reg.charactersReady();
    const b = reg.reloadCharacters();
    fast.resolve([pack("newer", ["01"])]);
    await b;
    slow.resolve([pack("older", ["01"])]);
    await a;
    expect(reg.collections().map((c) => c.id)).toEqual(["newer"]);
  });

  it("hands out only from autoAssign collections once loaded", async () => {
    const reg = await import("./registry");
    characterPacks.mockResolvedValueOnce([pack("crew", ["s01"], { legacyIds: true, autoAssign: true }), pack("pals", ["01", "02"])]);
    await reg.charactersReady();
    expect(reg.autoAssignIds()).toEqual(["s01"]);
    expect(reg.canonical("crew:s01")).toBe("s01");
    expect(reg.canonical("gone:01")).toBe("gone:01");
  });
});

import { describe, expect, it } from "vitest";
import { MAX_CHARACTERS, NAME_MAX, type RawPack, buildIndex, clipName, clipRect, handOutIds, indexCollections, offered, parseAll, parsePack } from "./manifest";
import { handOut } from "./looks";

// Made-up manifests: rectangles only, no art.
const SHEETS = { "sheet.png": "data:image/png;base64,AAAA" };
const ch = (id: string, extra: Record<string, unknown> = {}) => ({ id, name: `Figure ${id}`, body: [0, 0, 20, 40], portrait: [0, 0, 20, 20], ...extra });

const format1: RawPack = { manifest: { collection: "Old Pack", height: 40, characters: [ch("s01"), ch("s02"), ch("s03")] }, sheets: SHEETS };
const v2 = (id: string, extra: Record<string, unknown> = {}, characters = [ch("c01"), ch("c02")]): RawPack => ({
  manifest: { format: 2, id, name: id.toUpperCase(), provenance: "original", height: 40, sheet: "sheet.png", characters, ...extra },
  sheets: SHEETS,
});

describe("reading collections", () => {
  it("reads a format-1 pack as the legacy crew collection, with bare ids", () => {
    const p = parsePack(format1);
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    const c = p.collection;
    expect(c).toMatchObject({ id: "crew", name: "Old Pack", provenance: "imported", autoAssign: true, legacyIds: true });
    expect(c.characters.map((x) => x.id)).toEqual(["s01", "s02", "s03"]);
    expect(c.characters[0]).toMatchObject({ fullId: "crew:s01", local: "s01", sheet: "sheet.png", retired: false });
  });

  it("reads format 2, with namespaced ids and defaults", () => {
    const p = parsePack(v2("pals", {}, [ch("c01"), ch("c02", { retired: true })]));
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.collection).toMatchObject({ id: "pals", name: "PALS", provenance: "original", autoAssign: false, legacyIds: false });
    expect(p.collection.characters.map((x) => x.id)).toEqual(["pals:c01", "pals:c02"]);
    expect(p.collection.characters[1].retired).toBe(true);
  });

  it("treats a missing provenance as imported and reads legacyIds and autoAssign", () => {
    const p = parsePack(v2("crew", { provenance: undefined, legacyIds: true, autoAssign: true, licence: "mine" }));
    expect(p.ok && p.collection).toMatchObject({ provenance: "imported", legacyIds: true, autoAssign: true, licence: "mine" });
    expect(p.ok && p.collection.characters[0].id).toBe("c01");
  });

  it("refuses bad collections with a reason", () => {
    expect(parsePack({ manifest: "nope", sheets: SHEETS }).ok).toBe(false);
    expect(parsePack(v2("Bad Id")).ok).toBe(false);
    expect(parsePack(v2("pals", { provenance: "stolen" })).ok).toBe(false);
    expect(parsePack(v2("pals", { format: 9 })).ok).toBe(false);
    expect(parsePack(v2("pals", { characters: "x" })).ok).toBe(false);
    expect(parsePack({ ...v2("pals"), folder: "other" }).ok).toBe(false);
    expect(parsePack(v2("pals", {}, [])).ok).toBe(false);
  });

  it("skips bad characters with a warning and keeps the rest", () => {
    const p = parsePack(
      v2("pals", {}, [
        ch("c01"),
        ch("c01"), // twice
        ch("c02", { body: [0, 0, 999, 40] }), // too big
        ch("c03", { portrait: [0, 0, -1, 4] }),
        ch("c04", { sheet: "missing.png" }),
        ch("../x"),
        ch("c05"),
      ]),
    );
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.collection.characters.map((x) => x.local)).toEqual(["c01", "c05"]);
    expect(p.warnings).toHaveLength(5);
  });
});

describe("importer output", () => {
  it("takes sheet names from the manifest, never assuming sheet.png", () => {
    const sheets = { "sheet-3fa9c1.png": "data:x", "sheet-77b0e2.png": "data:y" };
    const p = parsePack({
      manifest: { format: 2, id: "pals", provenance: "original", sheets: ["sheet-3fa9c1.png", "sheet-77b0e2.png"], characters: [ch("01"), ch("02", { sheet: "sheet-77b0e2.png" })] },
      sheets,
    });
    expect(p.ok && p.collection.characters.map((c) => c.sheet)).toEqual(["sheet-3fa9c1.png", "sheet-77b0e2.png"]);
    const q = parsePack({ manifest: { format: 2, id: "pals", sheet: "sheet-77b0e2.png", characters: [ch("01")] }, sheets });
    expect(q.ok && q.collection.characters[0].sheet).toBe("sheet-77b0e2.png");
  });

  it("reads bare-number ids, with the collection in front, and ignores extra fields like file", () => {
    const p = parsePack(v2("pals", {}, [ch("01", { file: "figure-a.png", sig: "abc" }), ch("02")]));
    expect(p.ok && p.collection.characters.map((c) => c.id)).toEqual(["pals:01", "pals:02"]);
    expect(buildIndex([v2("pals", {}, [ch("01")])]).byId.get("pals:01")?.local).toBe("01");
  });

  it("clips a portrait that runs past the sheet's edge, as the migrated pack's do", () => {
    // 216 px wide sheet; a 32 px portrait at x 189 runs 5 px past it.
    expect(clipRect([189, 40, 32, 32], 216, 360)).toEqual([189, 40, 27, 32]);
    expect(clipRect([0, 340, 32, 32], 216, 360)).toEqual([0, 340, 32, 20]);
    expect(clipRect([0, 0, 20, 40], 216, 360)).toEqual([0, 0, 20, 40]);
    expect(clipRect([216, 0, 8, 8], 216, 360)).toBeNull();
    expect(clipRect([0, 400, 8, 8], 216, 360)).toBeNull();
  });
});

describe("character ids", () => {
  const idx = buildIndex([v2("pals"), format1, { manifest: "broken", sheets: {} }]);

  it("lists collections in id order and reports broken ones", () => {
    expect(idx.collections.map((c) => c.id)).toEqual(["crew", "pals"]);
    expect(idx.errors).toHaveLength(1);
  });

  it("resolves a legacy character by its bare and namespaced ids", () => {
    expect(idx.byId.get("s01")).toBeDefined();
    expect(idx.byId.get("crew:s01")).toBe(idx.byId.get("s01"));
    expect(idx.byId.get("s01")!.id).toBe("s01");
  });

  it("resolves other collections only by namespaced ids", () => {
    expect(idx.byId.get("pals:c01")?.name).toBe("Figure c01");
    expect(idx.byId.get("c01")).toBeUndefined();
  });

  it("keeps retired characters resolvable but doesn't offer them unless worn", () => {
    const i = buildIndex([v2("pals", {}, [ch("c01"), ch("c02", { retired: true })])]);
    expect(i.byId.get("pals:c02")?.retired).toBe(true);
    const pals = i.collections[0];
    expect(offered(pals, new Set()).map((c) => c.id)).toEqual(["pals:c01"]);
    expect(offered(pals, new Set(["pals:c02"])).map((c) => c.id)).toEqual(["pals:c01", "pals:c02"]);
  });

  it("finds nothing for a missing id (the person stays drawn)", () => {
    expect(idx.byId.get("s99")).toBeUndefined();
    expect(idx.byId.get("gone:c01")).toBeUndefined();
    expect(buildIndex([]).byId.size).toBe(0);
  });

  it("lets only one collection use bare ids", () => {
    const i = buildIndex([format1, v2("zeta", { legacyIds: true }, [ch("s01")])]);
    expect(i.byId.get("s01")?.collection).toBe("crew");
    expect(i.byId.get("zeta:s01")?.id).toBe("zeta:s01");
    expect(i.warnings.length).toBeGreaterThan(0);
  });

  it("refuses a second collection with the same id", () => {
    const i = buildIndex([v2("pals"), v2("pals")]);
    expect(i.collections).toHaveLength(1);
    expect(i.errors).toHaveLength(1);
  });
});

describe("handing out from collections", () => {
  const idx = buildIndex([
    v2("crew", { autoAssign: true, legacyIds: true }, [ch("s01"), ch("s02", { retired: true }), ch("s03")]),
    v2("pals", { autoAssign: false }, [ch("c01"), ch("c02")]),
  ]);

  it("only hands out from autoAssign collections, and never retired characters", () => {
    expect(handOutIds(idx)).toEqual(["s01", "s03"]);
    const out = handOut(["Wren", "Otto", "@you", "@cos"], {}, handOutIds(idx));
    for (const id of Object.values(out)) expect(["s01", "s03"]).toContain(id);
  });

  it("hands out nothing when no collection hands out", () => {
    const none = buildIndex([v2("pals")]);
    expect(handOutIds(none)).toEqual([]);
    expect(handOut(["Wren"], {}, handOutIds(none))).toEqual({});
  });

  it("never changes a saved look, even one that can't be found", () => {
    const saved = { Wren: "gone:c01", Otto: "s02", "@you": "pals:c01" };
    expect(handOut(["Wren", "Otto", "@you"], saved, handOutIds(idx))).toEqual({});
  });
});

describe("limits", () => {
  it("doesn't count retired characters towards the cap", () => {
    const many = (n: number, retired: number) => Array.from({ length: n }, (_, i) => ch(`c${i}`, { retired: i < retired }));
    expect(parsePack(v2("pals", {}, many(MAX_CHARACTERS + 50, 50))).ok).toBe(true);
    expect(parsePack(v2("pals", {}, many(MAX_CHARACTERS + 1, 0))).ok).toBe(false);
  });

  it("cuts names by characters, never splitting an emoji", () => {
    const name = "🎤".repeat(NAME_MAX + 5);
    const cut = clipName(name);
    expect(Array.from(cut)).toHaveLength(NAME_MAX);
    expect(cut).toBe("🎤".repeat(NAME_MAX));
    expect(clipName("Night Shift")).toBe("Night Shift");
  });
});

describe("indexing after decoding", () => {
  it("gives bare ids to the next legacy collection if the first one's sheet failed", () => {
    const { packs } = parseAll([format1, v2("zeta", { legacyIds: true }, [ch("s01")])]);
    // crew's sheet failed to decode: only zeta is indexed.
    const i = indexCollections(packs.filter((p) => p.collection.id !== "crew").map((p) => p.collection));
    expect(i.byId.get("s01")?.collection).toBe("zeta");
    expect(i.byId.get("s01")?.id).toBe("s01");
    expect(i.warnings).toEqual([]);
  });
});

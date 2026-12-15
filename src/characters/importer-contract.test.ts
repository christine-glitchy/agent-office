// The importer (scripts/import-characters.py) and the reader (manifest.ts) agree on format 2: what
// the importer writes for a generated, original sheet is read as it means, including after a
// re-import that retires figures and a --migrate of a generated format-1 pack. Every image is made
// up by the importer's own test helpers in a temporary folder; nothing reads src/characters/pack/
// or the app's data folder. Skipped where python3 isn't available.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { type RawPack, buildIndex, handOutIds, parsePack } from "./manifest";

const ROOT = resolve(__dirname, "../..");
const IMPORTER = join(ROOT, "scripts/import-characters.py");
const HELPERS = join(ROOT, "scripts/test_import_characters.py");
const hasPython = spawnSync("python3", ["--version"]).status === 0;
const tmp = mkdtempSync(join(tmpdir(), "ao-importer-contract-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

/** Writes a transparent sheet of the importer tests' generated figures, in the given order. */
function sheet(file: string, order: number[]) {
  const py = [
    "import importlib.util, sys",
    `spec = importlib.util.spec_from_file_location("t", ${JSON.stringify(HELPERS)})`,
    "t = importlib.util.module_from_spec(spec); spec.loader.exec_module(t)",
    `t.write_png(${JSON.stringify(file)}, t.sheet(${JSON.stringify(order)}))`,
  ].join("\n");
  execFileSync("python3", ["-c", py]);
}

const run = (...args: string[]) => spawnSync("python3", [IMPORTER, ...args], { encoding: "utf8" });

/** A collection folder as the backend would send it (sheet contents don't matter to the reader). */
function pack(out: string, id: string): RawPack {
  const dir = join(out, id);
  const manifest = JSON.parse(readFileSync(join(dir, "collection.json"), "utf8"));
  const sheets = Object.fromEntries(readdirSync(dir).filter((f) => f.endsWith(".png")).map((f) => [f, `data:image/png;base64,${f}`]));
  return { manifest, sheets, folder: id };
}

describe.skipIf(!hasPython)("importer output, as the app reads it", () => {
  const out = join(tmp, "characters");

  it("reads an original collection with namespaced ids, not handed out", () => {
    const png = join(tmp, "a.png");
    sheet(png, [0, 1, 2, 3]);
    const r = run(png, "--collection", "gen", "--provenance", "original", "--name", "Gen", "--out", out);
    expect(r.status, r.stderr).toBe(0);
    const p = parsePack(pack(out, "gen"));
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.warnings).toEqual([]);
    expect(p.collection).toMatchObject({ id: "gen", name: "Gen", provenance: "original", autoAssign: false, legacyIds: false });
    expect(p.collection.characters.map((c) => c.id)).toEqual(["gen:01", "gen:02", "gen:03", "gen:04"]);
    expect(handOutIds({ collections: [p.collection] })).toEqual([]);
  });

  it("keeps ids through a re-import and retires missing figures without offering them", () => {
    const png = join(tmp, "b.png");
    sheet(png, [3, 0, 7]); // 1 and 2 gone, 7 new
    const r = run(png, "--collection", "gen", "--provenance", "original", "--out", out);
    expect(r.status, r.stderr).toBe(0);
    const idx = buildIndex([pack(out, "gen")]);
    expect(idx.errors).toEqual([]);
    const gen = idx.collections[0];
    const byId = Object.fromEntries(gen.characters.map((c) => [c.local, c.retired]));
    expect(byId).toEqual({ "01": false, "02": true, "03": true, "04": false, "05": false });
    // Retired ones still resolve, so whoever wears one keeps it.
    expect(idx.byId.get("gen:02")?.retired).toBe(true);
  });

  it("refuses an imported collection without a licence, and reads one with it", () => {
    const png = join(tmp, "a.png");
    expect(run(png, "--collection", "imp", "--out", out).status).not.toBe(0);
    const r = run(png, "--collection", "imp", "--licence", "CC0 test fixture", "--out", out);
    expect(r.status, r.stderr).toBe(0);
    const p = parsePack(pack(out, "imp"));
    expect(p.ok && p.collection.provenance).toBe("imported");
    expect(p.ok && p.collection.licence).toBe("CC0 test fixture");
  });

  it("migrates a generated format-1 pack to bare legacy ids that hand out", () => {
    // A format-1 pack: the sheet plus characters.json with s01.. ids, as the old importer wrote.
    const legacy = join(tmp, "legacy");
    mkdirSync(legacy, { recursive: true });
    sheet(join(legacy, "sheet.png"), [0, 1, 2, 3]);
    const cut = join(tmp, "cut");
    expect(run(join(legacy, "sheet.png"), "--collection", "cut", "--provenance", "original", "--out", cut).status).toBe(0);
    const cutManifest = JSON.parse(readFileSync(join(cut, "cut", "collection.json"), "utf8"));
    // The importer rescales figures, so its own output sheet and rectangles make the format-1 pack.
    const sheetFile = readdirSync(join(cut, "cut")).find((f) => f.endsWith(".png"))!;
    writeFileSync(join(legacy, "sheet.png"), readFileSync(join(cut, "cut", sheetFile)));
    const v1 = {
      collection: "Old crew",
      height: 40,
      characters: cutManifest.characters.map((c: { body: number[]; portrait: number[] }, i: number) => ({
        id: `s${String(i + 1).padStart(2, "0")}`,
        name: `Old ${i + 1}`,
        body: c.body,
        portrait: c.portrait,
      })),
    };
    writeFileSync(join(legacy, "characters.json"), JSON.stringify(v1));
    const r = run("--migrate", "--pack", legacy, "--out", out);
    expect(r.status, r.stderr).toBe(0);
    const again = run("--migrate", "--pack", legacy, "--out", out);
    expect(again.status, again.stderr).toBe(0);
    const idx = buildIndex([pack(out, "crew"), pack(out, "gen")]);
    expect(idx.errors).toEqual([]);
    const crew = idx.collections.find((c) => c.id === "crew")!;
    expect(crew).toMatchObject({ legacyIds: true, autoAssign: true, provenance: "imported" });
    expect(crew.characters.map((c) => [c.id, c.name])).toEqual(v1.characters.map((c: { id: string; name: string }) => [c.id, c.name]));
    // Saved looks keep working by bare id and by full id.
    expect(idx.byId.get("s01")?.fullId).toBe("crew:s01");
    expect(idx.byId.get("crew:s04")?.id).toBe("s04");
    // Only the migrated crew hands out.
    expect(handOutIds(idx)).toEqual(["s01", "s02", "s03", "s04"]);
  });
});

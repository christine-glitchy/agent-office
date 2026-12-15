import { describe, expect, it } from "vitest";
import gameRs from "../../src-tauri/src/game.rs?raw";
import { AREAS, CITIES, FIRSTS, STOPS, TOUR } from "./achievements";

/** A `pub const NAME: [&str; n] = [...]` list from the backend's game.rs. */
function rustList(name: string): string[] {
  const m = gameRs.match(new RegExp(`pub const ${name}: \\[&str; \\d+\\] =\\s*\\[([^\\]]*)\\]`));
  if (!m) throw new Error(`${name} not found in game.rs`);
  return [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
}

describe("the achievement catalogue", () => {
  it("has the backend's Firsts, in order", () => {
    expect(FIRSTS.map((a) => a.id)).toEqual(rustList("FIRSTS"));
  });
  it("has the backend's stops, areas and cities", () => {
    expect([...STOPS]).toEqual(rustList("STOPS"));
    expect([...AREAS]).toEqual(rustList("AREAS"));
    expect(CITIES.map((c) => c.id).sort()).toEqual(rustList("CITIES").sort());
  });
  it("has a tour achievement per stop, plus sold-out and world-tour", () => {
    expect(TOUR.map((a) => a.id)).toEqual([...rustList("STOPS").map((s) => `tour-${s}`), "sold-out", "world-tour"]);
    for (const id of ["sold-out", "world-tour"]) expect(gameRs).toContain(`"${id}"`);
  });
  it("says how to earn every one, and names them uniquely", () => {
    const all = [...FIRSTS, ...TOUR];
    expect(new Set(all.map((a) => a.id)).size).toBe(all.length);
    for (const a of all) expect(a.name && a.how).toBeTruthy();
  });
});

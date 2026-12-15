import { describe, expect, it } from "vitest";
import { handOut, helperCharacter } from "./looks";

const ids = ["a", "b", "c", "d"];

describe("handing out characters", () => {
  it("gives everyone without a character one nobody else is wearing", () => {
    const out = handOut(["Wren", "Otto", "@you"], { "@cos": "b" }, ids);
    expect(Object.keys(out).sort()).toEqual(["@you", "Otto", "Wren"]);
    const all = [...Object.values(out), "b"];
    expect(new Set(all).size).toBe(all.length);
  });

  it("leaves anyone who has one alone", () => {
    expect(handOut(["Wren"], { Wren: "c" }, ids)).toEqual({});
  });

  it("gives the same people the same characters every time", () => {
    expect(handOut(["Wren", "Otto"], {}, ids)).toEqual(handOut(["Otto", "Wren"], {}, ids));
  });

  it("shares characters once everyone's dressed", () => {
    const out = handOut(["p1", "p2", "p3", "p4", "p5", "p6"], {}, ids);
    expect(Object.keys(out)).toHaveLength(6);
    expect(new Set(Object.values(out)).size).toBe(4);
  });

  it("hands out nothing without characters", () => {
    expect(handOut(["Wren"], {}, [])).toEqual({});
  });
});

describe("helper looks", () => {
  const ids = ["a", "b", "c", "d", "e"];
  it("is the same every time for the same agent and helper", () => {
    expect(helperCharacter("Otto", 0, {}, ids)).toBe(helperCharacter("Otto", 0, {}, ids));
    expect(helperCharacter("Otto", 1, { Wren: "a" }, ids)).toBe(helperCharacter("Otto", 1, { Wren: "a" }, ids));
  });
  it("prefers characters nobody is wearing", () => {
    const saved = { "@you": "a", "@cos": "b", Otto: "c", "@staff:qa-engineer": "d" };
    for (let i = 0; i < 6; i++) expect(helperCharacter("Otto", i, saved, ids)).toBe("e");
  });
  it("still dresses helpers once every character is worn, and without a pack gives none", () => {
    const saved = { p1: "a", p2: "b", p3: "c", p4: "d", p5: "e" };
    expect(ids).toContain(helperCharacter("Otto", 0, saved, ids));
    expect(helperCharacter("Otto", 0, {}, [])).toBeUndefined();
  });
});

describe("helpers at one desk", () => {
  it("each wear a different character while there are enough unworn ones", () => {
    const ids = ["a", "b", "c", "d", "e", "f"];
    const picks = [0, 1, 2].map((i) => helperCharacter("Otto", i, { "@you": "a" }, ids));
    expect(new Set(picks).size).toBe(3);
    expect(picks).not.toContain("a");
  });
});

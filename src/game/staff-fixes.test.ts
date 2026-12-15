// Review fixes for the agency staff: a specialist is only placed at a desk where they're drawn, and
// you and your agents pick characters before the staff do.

import { describe, expect, it } from "vitest";
import { handOut } from "../characters/looks";
import { HELPERS_SHOWN, STAFF, staffAtDesks, staffKey } from "./staff";

const helper = (kind: string, running = true) => ({ id: kind, task: "", kind, running, startedAt: 0, updatedAt: 0 });
const agent = (id: string, kinds: string[]) => ({ id, name: id, role: "worker" as const, helpers: kinds.map((k) => helper(k)) });

describe("staff at desks, only where they're drawn", () => {
  it("ignores helpers past the ones drawn beside a desk", () => {
    const busy = agent("a", ["Explore", "Explore", "Explore", "qa-engineer"]);
    expect(HELPERS_SHOWN).toBe(3);
    expect(staffAtDesks([busy]).has("qa-engineer")).toBe(false);
    // So the next agent running them, within the first three, gets them instead.
    expect(staffAtDesks([busy, agent("b", ["qa-engineer"])]).get("qa-engineer")?.agentId).toBe("b");
  });
  it("only places specialists beside the agents it's given (those drawn at their desks)", () => {
    const shown = [agent("a", ["Explore"])];
    expect(staffAtDesks(shown).size).toBe(0);
  });
});

describe("looks hand-out order", () => {
  it("dresses you and your agents first, then the staff from what's left", () => {
    const ids = ["c1", "c2", "c3"];
    const people = handOut(["@you", "@cos", "Otto"], {}, ids);
    const staff = handOut(STAFF.map((s) => staffKey(s.id)), people, ids);
    expect(new Set(Object.values(people)).size).toBe(3);
    // Every staff member is dressed, sharing characters once all are worn.
    expect(Object.keys(staff).sort()).toEqual(STAFF.map((s) => staffKey(s.id)).sort());
    for (const v of Object.values(staff)) expect(ids).toContain(v);
  });
});

import { describe, expect, it } from "vitest";
import type { GameView } from "../api";
import { nextToasts, someoneNeedsYou } from "./toasts";

const game = (milestones: Record<string, number>, mode: GameView["mode"] = "on", welcomed = true): GameView => ({ mode, milestones, tour: {}, visited: [], welcomed, unlocked: {}, openAll: false });

describe("achievement toasts", () => {
  it("never announces what was already earned when the app opened", () => {
    const first = nextToasts(null, game({ debut: 1, makeover: 2 }), false);
    expect(first.show).toEqual([]);
    expect(first.seen!.sort()).toEqual(["debut", "makeover"]);
    expect(nextToasts(first.seen, game({ debut: 1, makeover: 2 }), false).show).toEqual([]);
  });

  it("waits for a snapshot that has the game before taking the baseline", () => {
    const none = nextToasts(null, undefined, false);
    expect(none.show).toEqual([]);
    expect(none.seen).toBeNull();
    expect(nextToasts(null, game({ debut: 1 }), false).show).toEqual([]);
  });

  it("takes the baseline from the first connected snapshot, so first-launch welcome awards never toast", () => {
    // Before connecting: no baseline yet, nothing shown.
    const early = nextToasts(null, game({}), false, false);
    expect(early).toEqual({ show: [], seen: null });
    // The welcome awards arrive with the first connected snapshot: they become the baseline.
    const welcomed = nextToasts(early.seen, game({ "new-studio": 5, makeover: 6 }), false, true);
    expect(welcomed.show).toEqual([]);
    expect(nextToasts(welcomed.seen, game({ "new-studio": 5, makeover: 6 }), false, true).show).toEqual([]);
    // Something earned after that is announced.
    expect(nextToasts(welcomed.seen, game({ "new-studio": 5, makeover: 6, debut: 9 }), false, true).show).toEqual(["debut"]);
  });

  it("waits for the welcome before taking the baseline, even once connected", () => {
    // Connected, but the welcome hasn't run yet: no baseline.
    const before = nextToasts(null, game({}, "on", false), false, true);
    expect(before).toEqual({ show: [], seen: null });
    // The welcome's silent awards arrive with welcomed: they become the baseline, not toasts.
    const after = nextToasts(before.seen, game({ "new-studio": 5, makeover: 6 }, "on", true), false, true);
    expect(after.show).toEqual([]);
    expect(after.seen!.sort()).toEqual(["makeover", "new-studio"]);
    expect(nextToasts(after.seen, game({ "new-studio": 5, makeover: 6, debut: 9 }), false, true).show).toEqual(["debut"]);
  });

  it("announces each new one once, oldest first", () => {
    const a = nextToasts([], game({ "q-and-a": 20, debut: 10 }), false);
    expect(a.show).toEqual(["debut", "q-and-a"]);
    expect(nextToasts(a.seen, game({ "q-and-a": 20, debut: 10 }), false).show).toEqual([]);
  });

  it("holds new ones back while someone needs you, then shows them", () => {
    const held = nextToasts([], game({ debut: 1 }), true);
    expect(held.show).toEqual([]);
    expect(held.seen).toEqual([]);
    const held2 = nextToasts(held.seen, game({ debut: 1, "fan-letter": 2 }), true);
    expect(held2.show).toEqual([]);
    expect(nextToasts(held2.seen, game({ debut: 1, "fan-letter": 2 }), false).show).toEqual(["debut", "fan-letter"]);
  });

  it("stays silent in quiet mode, and doesn't announce those later in on mode", () => {
    const q = nextToasts([], game({ debut: 1 }, "quiet"), false);
    expect(q.show).toEqual([]);
    expect(q.seen).toEqual(["debut"]);
    expect(nextToasts(q.seen, game({ debut: 1 }, "on"), false).show).toEqual([]);
  });

  it("knows when someone needs you", () => {
    expect(someoneNeedsYou([{ state: "working" }], [{ state: "sent" }])).toBe(false);
    expect(someoneNeedsYou([{ state: "needs_you" }], [])).toBe(true);
    expect(someoneNeedsYou([{ state: "waiting" }], [])).toBe(true);
    expect(someoneNeedsYou([], [{ state: "asking" }])).toBe(true);
  });
});

// QA regression tests for Phase 3 batch 3A (D42): the achievement toast's second line ("New
// decoration: …") as Toasts.tsx composes it: nextToasts() decides which achievements toast, and each
// one shown gets unlockLine(id, game). Snapshots are stepped through as the app receives them.
import { describe, expect, it } from "vitest";
import type { GameView } from "../api";
import { nextToasts } from "./toasts";
import { unlockLine } from "../campus/decor";

const game = (over: Partial<GameView> = {}): GameView => ({
  mode: "on",
  milestones: {},
  tour: {},
  visited: [],
  welcomed: true,
  unlocked: {},
  openAll: false,
  ...over,
});

/** Runs snapshots through the toast gate; returns each toast as [achievement, second line]. */
function run(snaps: { g: GameView; busy?: boolean; connected?: boolean }[]) {
  let seen: string[] | null = null;
  const out: [string, string | undefined][] = [];
  for (const s of snaps) {
    const step = nextToasts(seen, s.g, s.busy ?? false, s.connected ?? true);
    seen = step.seen;
    for (const id of step.show) out.push([id, unlockLine(id, s.g)]);
  }
  return out;
}

describe("the unlock line on achievement toasts (QA, 3A)", () => {
  it("never shows at launch, for milestones earned before decorations existed (catch-up unlocks)", () => {
    const old = { "tour-recording": 1, "open-house": 2, debut: 3 };
    expect(
      run([
        // Before the first poll's grant: the old save.
        { g: game({ milestones: old }), connected: false },
        { g: game({ milestones: old }) },
        // The first poll's catch-up unlocks arrive a moment later.
        { g: game({ milestones: old, unlocked: { "gold-record": 10, fountain: 10 } }) },
      ]),
    ).toEqual([]);
    // Or in the very first connected snapshot.
    expect(run([{ g: game({ milestones: old, unlocked: { "gold-record": 10, fountain: 10 } }) }])).toEqual([]);
  });

  it("shows for a new achievement that unlocked an item, in the same snapshot", () => {
    const out = run([{ g: game() }, { g: game({ milestones: { "tour-fan-meeting": 5 }, unlocked: { "mirror-ball": 5 } }) }]);
    expect(out).toHaveLength(1);
    expect(out[0][0]).toBe("tour-fan-meeting");
    expect(out[0][1]).toMatch(/^New decoration: Mirror ball\./);
  });

  it("doesn't show for an achievement with no item, or once everything is open", () => {
    expect(run([{ g: game() }, { g: game({ milestones: { debut: 5 } }) }])).toEqual([["debut", undefined]]);
    expect(run([{ g: game({ openAll: true }) }, { g: game({ openAll: true, milestones: { "tour-recording": 5 }, unlocked: { "gold-record": 5 } }) }])).toEqual([
      ["tour-recording", undefined],
    ]);
  });

  it("no toast at all in Quiet, and turning the game back On catches up silently", () => {
    expect(run([{ g: game({ mode: "quiet" }) }, { g: game({ mode: "quiet", milestones: { "open-house": 5 }, unlocked: { fountain: 5 } }) }])).toEqual([]);
    // Off: nothing earned; back On, the next poll's catch-up adds an unlock with no new milestone.
    const m = { "open-house": 1 };
    expect(run([{ g: game({ mode: "off", milestones: m }) }, { g: game({ mode: "on", milestones: m }) }, { g: game({ mode: "on", milestones: m, unlocked: { fountain: 9 } }) }])).toEqual([]);
  });

  it("a toast held back while someone needs you still carries its line when it shows", () => {
    const g = game({ milestones: { "world-tour": 5 }, unlocked: { "tour-banner": 5 } });
    const out = run([{ g: game() }, { g, busy: true }, { g, busy: true }, { g }]);
    expect(out).toHaveLength(1);
    expect(out[0][1]).toMatch(/World-tour banner/);
  });

  it("observed: the line is keyed on the item being unlocked, not on it being new", () => {
    // If a milestone is lost (one bad entry in a damaged `milestones` map drops them all, see the
    // backend QA notes) and re-earned, its item is still unlocked from before: the toast says "New
    // decoration" although the item isn't new. Cosmetic; recorded so a change is deliberate.
    const out = run([{ g: game({ unlocked: { "mirror-ball": 1 } }) }, { g: game({ milestones: { "tour-fan-meeting": 9 }, unlocked: { "mirror-ball": 1 } }) }]);
    expect(out[0][1]).toMatch(/^New decoration: Mirror ball/);
  });
});

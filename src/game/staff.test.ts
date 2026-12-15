// Every staff spot can be reached on every campus, clear of the tour's perform spots; and a running
// specialist is placed at the desk of the first agent running them.

import { describe, expect, it } from "vitest";
import type { Agent, Room } from "../api";
import { DEPTS } from "../campus/departments";
import { campusLayout } from "../campus/layout";
import { THEMES } from "../themes";
import { navFor } from "../office/nav";
import { areaAt, performSpots } from "./stops";
import { STAFF, kindLabel, staffAtDesks, staffSpots } from "./staff";

const room = (i: number): Room => ({ id: `r${i}`, name: `room ${i}`, original: `room ${i}`, path: `/r${i}`, kind: "repo", color: null, areas: [] });

const AREA = {
  "creative-director": "styling",
  "character-designer": "lounge",
  "frontend-developer": "performance",
  "backend-developer": "sound",
  "game-designer": "lounge",
  "qa-engineer": "performance",
  "architect-reviewer": "lobby",
} as const;

describe.each(THEMES.filter((t) => t.campus).map((t) => ({ name: t.name, t })))("$name", ({ t }) => {
  for (const n of [0, 1, 4, 9])
    for (const agents of [0, 3, 8])
      it(`${n} rooms, ${agents} agents each: every staff member has a reachable spot in their building`, () => {
        const rooms = Array.from({ length: n }, (_, i) => room(i));
        const counts = new Map(rooms.map((r) => [r.id, agents]));
        const depts = new Map(rooms.map((r, i) => [r.id, DEPTS[i % DEPTS.length].id]));
        const l = campusLayout(rooms, counts, depts);
        const look = t.dress(l, depts);
        const nav = navFor(l, look);
        const perform = performSpots(l, look, nav);
        const spots = staffSpots(l, look, nav, perform);
        expect(spots.map((s) => s.id).sort()).toEqual(STAFF.map((s) => s.id).sort());
        for (const s of spots) {
          expect(nav.walkable(s.x, s.y), s.id).toBe(true);
          expect(nav.path(l.spawn.x, l.spawn.y, s.x, s.y), s.id).not.toBeNull();
          expect(areaAt(l, s.x, s.y), s.id).toBe(AREA[s.id]);
          for (const p of perform) expect(Math.hypot(p.x - s.x, p.y - s.y), `${s.id} clear of ${p.stop}`).toBeGreaterThanOrEqual(1.2);
          for (const o of spots) if (o !== s) expect(Math.hypot(o.x - s.x, o.y - s.y)).toBeGreaterThanOrEqual(1.2);
        }
      });
});

const helper = (kind: string, running = true) => ({ id: kind, task: "", kind, running, startedAt: 0, updatedAt: 0 });
const agent = (id: string, helpers: Agent["helpers"], role: Agent["role"] = "worker") => ({ id, name: id.toUpperCase(), role, helpers });

describe("staff at desks", () => {
  it("puts a running specialist at the first agent running them, and only there", () => {
    const at = staffAtDesks([
      agent("a", [helper("general-purpose"), helper("frontend-developer")]),
      agent("b", [helper("frontend-developer"), helper("qa-engineer", false)]),
      agent("c", [helper("qa-engineer")]),
    ]);
    expect(at.get("frontend-developer")).toEqual({ agentId: "a", agentName: "A", helper: 1 });
    expect(at.get("qa-engineer")).toEqual({ agentId: "c", agentName: "C", helper: 0 });
    expect(at.size).toBe(2);
  });
  it("leaves everyone at their spot when nobody is running them", () => {
    expect(staffAtDesks([agent("a", [helper("frontend-developer", false), helper("Explore")])]).size).toBe(0);
    expect(staffAtDesks([agent("cos", [helper("frontend-developer")], "cos")]).size).toBe(0);
  });
  it("names helpers in words", () => {
    expect(kindLabel("general-purpose")).toBe("General purpose");
    expect(kindLabel("Explore")).toBe("Explore");
    expect(kindLabel("architect-reviewer")).toBe("Tech Architect");
  });
});

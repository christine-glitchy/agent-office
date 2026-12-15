// The agency staff: the project's seven specialists, standing about the campus in their buildings,
// and stepping over to an agent's desk while they're running as one of its helpers. Cosmetic only.
// Pure (no canvas), so the tests can check every spot on every campus.

import type { Agent } from "../api";
import { ZONE } from "../campus/layout";
import type { Layout } from "../office/layout";
import type { NavGrid } from "../office/nav";

export type StaffId =
  | "creative-director"
  | "character-designer"
  | "frontend-developer"
  | "backend-developer"
  | "game-designer"
  | "qa-engineer"
  | "architect-reviewer";

export interface StaffDef {
  /** The specialist's name in `.claude/agents/`, and the `kind` of a helper that is them. */
  id: StaffId;
  /** Their name tag. */
  role: string;
  /** What they own, in one line, for their card. */
  owns: string;
  /** The zone (building) they stand in, and the prop kind they stand by there. */
  zone: number;
  by: string;
}

export const STAFF: StaffDef[] = [
  { id: "creative-director", role: "Creative Director", owns: "The design system, the campus's look and how the interface feels.", zone: ZONE.styling, by: "costume-shelf" },
  { id: "character-designer", role: "Character Designer", owns: "The character collection, sprites and their animation.", zone: ZONE.lounge, by: "bookcase" },
  { id: "frontend-developer", role: "Frontend Developer", owns: "The interface, the canvas world and keyboard navigation.", zone: ZONE.performance, by: "choreo-screen" },
  { id: "backend-developer", role: "Backend Developer", owns: "The Rust backend: agents, saved data and the app's commands.", zone: ZONE.sound, by: "mixing-desk" },
  { id: "game-designer", role: "Game Designer", owns: "Achievements, the Concert Tour and the agency game's rules.", zone: ZONE.lounge, by: "game-setup" },
  { id: "qa-engineer", role: "QA Engineer", owns: "Testing every change across themes, zoom levels and keys.", zone: ZONE.performance, by: "tape-marks" },
  { id: "architect-reviewer", role: "Tech Architect", owns: "Architecture and code review before anything ships.", zone: ZONE.LOBBY, by: "mgmt-desk" },
];

export const staffDef = (id: string): StaffDef | undefined => STAFF.find((s) => s.id === id);
export const isStaff = (kind: string): kind is StaffId => STAFF.some((s) => s.id === kind);

/** The key a staff member's look is saved under in `looks`. */
export const staffKey = (id: string) => `@staff:${id}`;
/** Who a staff member is, for the looks helpers: their look key is their name. */
export const staffWho = (id: string) => ({ name: staffKey(id), role: "staff" });

/** A helper's kind in words: "general-purpose" → "General purpose"; a specialist → their role. */
export function kindLabel(kind: string): string {
  const s = staffDef(kind);
  if (s) return s.role;
  const words = kind.replace(/[-_]+/g, " ").trim();
  return words ? words[0].toUpperCase() + words.slice(1) : "Helper";
}

export interface StaffSpot {
  id: StaffId;
  x: number;
  y: number;
}

const zoneAt = (l: Layout, x: number, y: number) => {
  const i = Math.floor(x - l.ox);
  const j = Math.floor(y);
  if (!l.zones || i < 0 || j < 0 || i >= l.w || j >= l.h) return ZONE.OUTSIDE;
  return l.zones[j * l.w + i];
};

/**
 * Where each staff member stands: a walkable, reachable spot beside the prop they stand by, in
 * their building's own space (or the lobby), clear of `avoid` (like the tour's perform spots) and of
 * each other.
 */
export function staffSpots(l: Layout, look: Layout, nav: NavGrid, avoid: { x: number; y: number }[] = []): StaffSpot[] {
  if (!l.campus) return [];
  const taken = [...avoid];
  // Not on anyone else's spot, and not standing on a chair.
  const chairs = look.props.filter((p) => p.kind === "desk-chair");
  const clear = (x: number, y: number) =>
    taken.every((t) => Math.hypot(t.x - x, t.y - y) >= 1.2) && !chairs.some((c) => x >= c.x - 0.3 && x <= c.x + c.w + 0.3 && y >= c.y - 0.2 && y <= c.y + c.h + 0.3);
  const reachable = (x: number, y: number) => {
    if (!nav.walkable(x, y)) return false;
    const path = nav.path(l.spawn.x, l.spawn.y, x, y);
    const end = path?.[path.length - 1];
    return !!end && Math.hypot(end.x - x, end.y - y) < 0.3;
  };
  // Inside a building's own space, where there is one: studios have mood boards and bookcases too.
  const inAmenity = (dept: string | undefined, x: number, y: number) => {
    const a = l.amenities?.find((m) => m.dept === dept);
    return !a || (x >= a.x0 && x <= a.x1 && y >= a.y0 && y <= a.y1);
  };
  const deptOf: Record<number, string> = { [ZONE.performance]: "performance", [ZONE.sound]: "sound", [ZONE.styling]: "styling", [ZONE.lounge]: "lounge" };
  const out: StaffSpot[] = [];
  for (const s of STAFF) {
    const props = look.props.filter(
      (p) => p.kind === s.by && zoneAt(l, p.x + 0.5, p.y + 0.5) === s.zone && inAmenity(deptOf[s.zone], p.x, p.y),
    );
    let spot: { x: number; y: number } | undefined;
    for (const p of props) {
      const cx = p.x + p.w / 2;
      const cands = [
        // A floor marking (like the tape marks) you stand on; anything else, you stand beside.
        ...(p.blocks ? [] : [{ x: cx, y: p.y + p.h / 2 }, { x: cx - 1.5, y: p.y + p.h / 2 }, { x: cx + 1.5, y: p.y + p.h / 2 }]),
        { x: cx, y: p.y + p.h + 0.5 },
        { x: cx, y: p.y + p.h + 1 },
        { x: cx, y: p.y + p.h + 1.6 },
        { x: p.x - 0.6, y: p.y + p.h - 0.5 },
        { x: p.x + p.w + 0.6, y: p.y + p.h - 0.5 },
        { x: p.x - 0.6, y: p.y + p.h - 0.75 },
        { x: p.x + p.w + 0.6, y: p.y + p.h - 0.75 },
        { x: p.x - 0.6, y: p.y + p.h + 0.6 },
        { x: p.x + p.w + 0.6, y: p.y + p.h + 0.6 },
      ];
      spot = cands.find((c) => zoneAt(l, c.x, c.y) === s.zone && clear(c.x, c.y) && reachable(c.x, c.y));
      if (spot) break;
    }
    if (!spot) continue;
    taken.push(spot);
    out.push({ id: s.id, ...spot });
  }
  return out;
}

export interface StaffPlacement {
  agentId: string;
  agentName: string;
  /** Which of the agent's helpers they are. */
  helper: number;
}

/** How many helpers stand beside a desk; any more aren't drawn. */
export const HELPERS_SHOWN = 3;

/**
 * Which staff are out helping, and where: each at the first agent running a helper of their kind.
 * Pass only the agents drawn at their desks, so a specialist is never missing from both places;
 * helpers past the ones drawn beside a desk don't count.
 */
export function staffAtDesks(agents: Pick<Agent, "id" | "name" | "role" | "helpers">[], shown = HELPERS_SHOWN): Map<StaffId, StaffPlacement> {
  const out = new Map<StaffId, StaffPlacement>();
  for (const a of agents) {
    if (a.role !== "worker") continue;
    (a.helpers ?? []).slice(0, shown).forEach((h, i) => {
      if (h.running && isStaff(h.kind) && !out.has(h.kind)) out.set(h.kind, { agentId: a.id, agentName: a.name, helper: i });
    });
  }
  return out;
}

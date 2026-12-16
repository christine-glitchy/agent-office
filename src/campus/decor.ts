// Decorations (Phase 3 batch 3A, D42): what stands in each of the campus's decoration spots. A spot
// is the footprint of a decorative prop that's already there (a plant, the fan corner's standees,
// a flower box), and shows that prop until you choose something else, so nothing moves and nobody's
// way is ever blocked differently: only what's drawn on the footprint changes.
//
// Pure (no canvas): what a saved value means, what's available, and which props a spot swaps out.
// The world draws the result; the backend validates and saves `wardrobe.decor`.

import extras from "../game/extras.json";
import type { Prop } from "../office/layout";

/** An original extra from the shared catalogue (`src/game/extras.json`, also read by the backend). */
export interface Extra {
  id: string;
  kind: string;
  name: string;
  /** "starter", "achievement:<id>", or "season:<event>" (arrives the first time the app is open
   * during that event: D44). */
  unlock: string;
  /** How to earn it, in plain words, for anything not a starter. */
  earn?: string;
}

export const EXTRAS: Extra[] = (extras as { items: Extra[] }).items;
/** The original decorations, in catalogue order. */
export const DECORATIONS: Extra[] = EXTRAS.filter((e) => e.kind === "decoration");
export const extraById = (id: string) => EXTRAS.find((e) => e.id === id);

/** What the game knows about extras: as `GameView` has it (any of it may be missing in old data). */
export type Unlocks = { mode?: string; unlocked?: Record<string, number> | null; openAll?: boolean | null } | null | undefined;

/** Whether an extra can be chosen: a starter, earned (or arrived with its event: in `unlocked`
 * too), or everything's been opened. Earned extras stay available whatever the game mode. */
export function available(item: Extra, game: Unlocks): boolean {
  return item.unlock === "starter" || game?.unlocked?.[item.id] != null || !!game?.openAll;
}

/** Whether an extra arrives with a campus event (D44): never toasted, available once arrived. */
export const seasonal = (item: Extra) => item.unlock.startsWith("season:");

/** How to get an extra not yet yours, in plain words: "Earn it: …", or for an event's item its own
 * "Arrives with …" line (nothing to do but have the app open during the event). */
export function howToGet(item: Extra): string {
  if (seasonal(item)) return item.earn ?? "Arrives with a campus event";
  return `Earn it: ${item.earn ?? "keep playing"}`;
}

/** The decorations to list in the picker: in On and Quiet, everything (unearned ones show how to
 * earn them); with the game Off, only what's available. */
export function listed(game: Unlocks): Extra[] {
  return game?.mode === "off" ? DECORATIONS.filter((d) => available(d, game)) : DECORATIONS;
}

/** The extras an achievement unlocks that are now unlocked, for a line in that achievement's toast. */
export function unlockedBy(achievement: string, game: Unlocks): Extra[] {
  if (!game?.unlocked) return [];
  return EXTRAS.filter((e) => e.unlock === `achievement:${achievement}` && game.unlocked![e.id] != null);
}

/** The line an achievement's toast gains when it unlocked a decoration (D42), or undefined. Only
 * achievements that toast get here, so catch-up unlocks at launch (in the toasts' baseline) never do. */
export function unlockLine(achievement: string, game: Unlocks): string | undefined {
  const items = unlockedBy(achievement, game).filter((e) => e.kind === "decoration");
  if (!items.length || game?.openAll) return undefined;
  return `New decoration: ${items.map((e) => e.name).join(" and ")}. Press E at a spot on the campus, or open Characters → Places.`;
}

// ---- spots ------------------------------------------------------------------------------------

export type SpotId =
  | "cafe-fan-left"
  | "cafe-fan-plush"
  | "cafe-fan-right"
  | "cafe-fan-lightstick"
  | "exec-plant"
  | "lobby-reception-left"
  | "lobby-reception-right"
  | "lobby-waiting"
  | "lobby-fame"
  | "deck-flower-left"
  | "deck-flower-right";

/**
 * Every decoration spot, in the order the gallery lists them, with its plain name and what stands
 * there by default: `person:@you` / `person:@cos` for the fan corner's standees, otherwise
 * `prop:<kind>` (the prop already there; never saved, only "As it was").
 */
export const SPOTS: { id: SpotId; name: string; default: string }[] = [
  { id: "exec-plant", name: "Executive office · plant", default: "prop:plant-big" },
  { id: "lobby-reception-left", name: "Lobby · reception, left plant", default: "prop:plant-big" },
  { id: "lobby-reception-right", name: "Lobby · reception, right plant", default: "prop:plant-big" },
  { id: "lobby-waiting", name: "Lobby · waiting area plant", default: "prop:plant-big" },
  { id: "lobby-fame", name: "Lobby · hall of fame lightstick", default: "prop:lightstick" },
  { id: "cafe-fan-lightstick", name: "Café · fan corner lightstick", default: "prop:lightstick" },
  { id: "cafe-fan-left", name: "Café · fan corner, your standee", default: "person:@you" },
  { id: "cafe-fan-plush", name: "Café · fan corner plush", default: "prop:plush" },
  { id: "cafe-fan-right", name: "Café · fan corner, chief of staff's standee", default: "person:@cos" },
  { id: "deck-flower-left", name: "Dreamscape · left flower box", default: "prop:flower-box" },
  { id: "deck-flower-right", name: "Dreamscape · right flower box", default: "prop:flower-box" },
];
export const spotInfo = (id: string) => SPOTS.find((s) => s.id === id);

/** A spot on a particular campus: its footprint, in tiles (always an existing blocking prop's). */
export interface DecorSpot {
  id: SpotId;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  default: string;
}

/** What a saved value asks to be drawn. */
export type Shown =
  | { kind: "item"; id: string }
  | { kind: "standee" | "poster" | "plush"; char: string }
  | { kind: "person"; who: "you" | "cos" }
  | { kind: "prop"; prop: string };

/** A character id as looks save them: a bare legacy id or `<collection>:<id>`. */
const CHAR_ID = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}(:[A-Za-z0-9][A-Za-z0-9_.-]{0,63})?$/;

/** What a saved value means, or null for anything unknown or damaged (which shows the default). */
export function resolve(value: string | null | undefined): Shown | null {
  if (typeof value !== "string") return null;
  const at = value.indexOf(":");
  if (at < 1) return null;
  const kind = value.slice(0, at);
  const rest = value.slice(at + 1);
  if (kind === "item") return extraById(rest)?.kind === "decoration" ? { kind: "item", id: rest } : null;
  if (kind === "person") return rest === "@you" ? { kind: "person", who: "you" } : rest === "@cos" ? { kind: "person", who: "cos" } : null;
  if (kind === "standee" || kind === "poster" || kind === "plush") return CHAR_ID.test(rest) ? { kind, char: rest } : null;
  if (kind === "prop") return /^[a-z0-9-]{1,32}$/.test(rest) ? { kind: "prop", prop: rest } : null;
  return null;
}

/** How near you need to be to a spot's footprint for E to decorate it, in tiles. */
export const DECOR_REACH = 0.9;
/** As near, when you're also in reach of a tour stop or a trophy case: only right up against it. */
export const DECOR_REACH_CONTESTED = 0.5;

/**
 * The spot E decorates from where you stand: the nearest within reach. People always win, so this
 * is only asked when no one is in reach. `contested`: a tour stop or trophy case is in reach too;
 * the decoration wins only when you're right up against it, so a stop keeps everything within
 * (its own reach − DECOR_REACH_CONTESTED) of where you perform, and a decoration right under a stop
 * (the café fan corner's plush, 1.4 tiles in front of the showcase spot) can still be reached.
 */
export function decorNear(spots: DecorSpot[], x: number, y: number, contested = false): DecorSpot | null {
  let near = contested ? DECOR_REACH_CONTESTED : DECOR_REACH;
  let best: DecorSpot | null = null;
  for (const d of spots) {
    // How far you are from the footprint (zero inside it).
    const dist = Math.hypot(Math.max(d.x - x, 0, x - (d.x + d.w)), Math.max(d.y - y, 0, y - (d.y + d.h)));
    if (dist < near) {
      near = dist;
      best = d;
    }
  }
  return best;
}

/** A spot whose decoration replaces its prop, and what's drawn there instead. */
export interface Placed {
  spot: DecorSpot;
  value: string;
  shown: Shown;
}

/** The kind given to a spot's prop while a decoration stands there: no art has it, so the prop
 * isn't drawn, but its footprint (and whether it blocks) stays exactly as it was. */
export const hiddenKind = (spot: string) => `decor:${spot}`;

/**
 * What each spot shows, given the saved decorations. Returns the props to draw (the same list, in
 * the same order, with each decorated spot's prop renamed to a kind nothing draws) and the
 * decorations to draw in their place. A spot with no entry, its own default, or a value that
 * doesn't resolve (or that `ok` turns down, like a character whose collection isn't there) shows
 * what it always did. An original item stands in one spot at a time: the first spot (in `spots`
 * order) to have it keeps it. Never changes a footprint, a blocking flag or the input lists.
 */
export function applyDecor(
  props: Prop[],
  spots: DecorSpot[],
  decor: Record<string, string> | null | undefined,
  ok: (s: Shown) => boolean = () => true,
): { props: Prop[]; placed: Placed[] } {
  const placed: Placed[] = [];
  const items = new Set<string>();
  for (const spot of spots) {
    const value = decor?.[spot.id];
    if (value == null || value === spot.default) continue;
    const shown = resolve(value);
    if (!shown || shown.kind === "prop" || !ok(shown)) continue;
    if (shown.kind === "item") {
      if (items.has(shown.id)) continue;
      items.add(shown.id);
    }
    placed.push({ spot, value, shown });
  }
  if (!placed.length) return { props, placed };
  const out = props.map((p) => {
    const s = placed.find((d) => d.spot.x === p.x && d.spot.y === p.y && d.spot.w === p.w && d.spot.h === p.h && p.blocks);
    return s ? { ...p, kind: hiddenKind(s.spot.id) } : p;
  });
  return { props: out, placed };
}

/** A key that changes whenever what the spots show might: the saved values, in a stable order. */
export function decorKey(decor: Record<string, string> | null | undefined): string {
  if (!decor) return "";
  return Object.keys(decor)
    .sort()
    .map((k) => `${k}=${decor[k]}`)
    .join("|");
}

/** The spot an original item stands in now (each stands in one at a time), if any. */
export function whereIs(decor: Record<string, string> | null | undefined, value: string): string | null {
  if (!decor || !value.startsWith("item:")) return null;
  const known = new Set(SPOTS.map((s) => s.id as string));
  return Object.keys(decor).find((k) => known.has(k) && decor[k] === value) ?? null;
}

// The campus's weather (Phase 3 batch 3B, D42): made up on this Mac from the local date, one kind a
// day, the same all day and on every launch that day, mostly clear. No service, no location, no
// storms. Pure: the art is Agent 02's `weather-art.ts`, the drawing the world's.

import type { Scenery } from "../api";
import type { EventId, Scene, Season, Weather } from "../campus/season-art";
import { eventAt, hemisphereFor, localDate, sceneOverride, seasonAt, systemTimeZone } from "../campus/season";
import { hash } from "../characters/looks";
import { rng } from "./art";

/** Each season's weather, with how often it comes (out of 100). Clear most days. */
const MIX: Record<Season, [Weather, number][]> = {
  spring: [
    ["clear", 55],
    ["cloudy", 15],
    ["rain", 15],
    ["petals", 15],
  ],
  summer: [
    ["clear", 60],
    ["cloudy", 20],
    ["sun", 20],
  ],
  autumn: [
    ["clear", 55],
    ["cloudy", 15],
    ["rain", 15],
    ["leaves", 15],
  ],
  winter: [
    ["clear", 55],
    ["cloudy", 20],
    ["snow", 25],
  ],
};

/** The weather kinds a season can have. */
export const seasonKinds = (season: Season): Weather[] => MIX[season].map(([k]) => k);

/** The day's pick before the rain rule, from the date alone. */
function pick(date: string, season: Season): Weather {
  const r = rng(hash(`weather|${date}`));
  r();
  const roll = r() * 100;
  let acc = 0;
  for (const [kind, n] of MIX[season]) {
    acc += n;
    if (roll < acc) return kind;
  }
  return "clear";
}

/** The local date `days` days before "YYYY-MM-DD" (calendar days, so daylight saving can't skip one). */
function before(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return localDate(new Date(y, m - 1, d - days));
}

/**
 * The weather on a local day ("YYYY-MM-DD") in a season. Deterministic; never more than two rain
 * days running (a third turns cloudy); snow only in winter. Rain only comes in spring and autumn,
 * which never touch, so a run of rain is always inside one season and the days before can be
 * judged in the same one.
 */
export function weatherAt(date: string, season: Season): Weather {
  const kind = pick(date, season);
  if (kind !== "rain") return kind;
  // How many rain picks run straight before today: every third day of a run turns cloudy.
  let run = 0;
  while (run < 90 && pick(before(date, run + 1), season) === "rain") run++;
  return run % 3 === 2 ? "cloudy" : "rain";
}


/** The defaults (D42): seasonal looks on, gentle weather, the hemisphere from the time zone. */
export const SCENERY_DEFAULT: Scenery = { seasonal: true, weather: "gentle", hemisphere: "auto" };

/** How the campus looks right now. */
export interface Outlook {
  /** What the ground and props wear: null for the plain campus (looks off, or Summer). */
  scene: Scene | null;
  /** What falls, and how much; null when weather's off or it's Summer's dream house. */
  weather: Weather | null;
  density: "gentle" | "full" | null;
  /** The season it is (whether or not the campus dresses for it), and the event on. */
  season: Season;
  event: EventId | null;
  /** The local date all of this was worked out for, "YYYY-MM-DD" (what `seasonArrived` is told). */
  date: string;
}

/**
 * The campus's look at `now`: seasons and weather only on the campus themes (`campus`), and each
 * only when its setting is on. Weather can be on with the seasonal looks off: it still follows the
 * season, with nothing dressed. The preview's overrides win over the date.
 */
export function outlook(scenery: Partial<Scenery> | null | undefined, campus: boolean, now = new Date(), timeZone = systemTimeZone()): Outlook {
  const s = { ...SCENERY_DEFAULT, ...(scenery ?? {}) };
  const o = sceneOverride();
  const season = o.season ?? seasonAt(now, hemisphereFor(s.hemisphere, timeZone));
  const event = o.event !== undefined ? o.event : eventAt(now);
  const dressed = campus && s.seasonal;
  const scene: Scene | null = dressed ? { season, event } : null;
  const on = campus && (s.weather === "gentle" || s.weather === "full");
  const date = localDate(now);
  const weather = on ? ((o.weather as Weather | undefined) ?? weatherAt(date, season)) : null;
  return { scene, weather, density: on ? (s.weather as "gentle" | "full") : null, season, event, date };
}

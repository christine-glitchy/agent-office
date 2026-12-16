// Seasons and events (Phase 3 batch 3B, D42-D44): which season it is where you are, and which of
// the campus's events is on, from the Mac's own date and time zone. Pure, offline: no service, no
// location. The art for each (Agent 02's `season-art.ts`) takes the result.

import extras from "../game/extras.json";
import type { EventId, Season } from "./season-art";

export type Hemisphere = "north" | "south";
/** The hemisphere setting: guessed from the time zone, or chosen. */
export type HemisphereSetting = "auto" | Hemisphere;

/** A campus event, with fixed dates in both hemispheres: `from` and `to` are "MM-DD", inclusive,
 * and `to` may come before `from` (the Year-End Awards run over New Year). */
export interface SeasonEvent {
  id: EventId;
  name: string;
  from: string;
  to: string;
}

export const EVENTS: SeasonEvent[] = ((extras as { events?: SeasonEvent[] }).events ?? []).filter(
  (e) => /^\d\d-\d\d$/.test(e.from) && /^\d\d-\d\d$/.test(e.to),
);

// Meteorological seasons in the north, by month (January first): winter is December to February.
const NORTH: Season[] = ["winter", "winter", "spring", "spring", "spring", "summer", "summer", "summer", "autumn", "autumn", "autumn", "winter"];

/** The season on `date` (local time), in that hemisphere. The south is six months on: December is summer. */
export function seasonAt(date: Date, hemisphere: Hemisphere): Season {
  const m = date.getMonth();
  return NORTH[hemisphere === "south" ? (m + 6) % 12 : m];
}

// Time zones in the southern hemisphere (the rest of the world's are northern, or near enough the
// equator that it doesn't matter).
const SOUTH_PREFIXES = ["Australia/", "America/Argentina/", "Antarctica/"];
const SOUTH_ZONES = new Set([
  "Pacific/Auckland",
  "Pacific/Chatham",
  "America/Santiago",
  "America/Montevideo",
  "America/Asuncion",
  "Africa/Johannesburg",
  "Africa/Maputo",
  "Africa/Windhoek",
  "Indian/Mauritius",
  "Indian/Antananarivo",
  "Indian/Reunion",
  "America/Sao_Paulo",
  "America/Lima",
  "America/La_Paz",
  "America/Bahia",
  "America/Recife",
  "America/Maceio",
  "America/Cuiaba",
  "America/Campo_Grande",
  "America/Porto_Velho",
  "America/Rio_Branco",
  "America/Araguaina",
  "America/Punta_Arenas",
  "Africa/Harare",
  "Africa/Lusaka",
  "Africa/Gaborone",
  "Africa/Maseru",
  "Africa/Mbabane",
  "Africa/Lubumbashi",
  "Africa/Blantyre",
  "Africa/Luanda",
  "Africa/Dar_es_Salaam",
  "Pacific/Fiji",
  "Pacific/Noumea",
  "Pacific/Tongatapu",
  "Pacific/Apia",
  "Pacific/Tahiti",
  "Pacific/Efate",
  "Pacific/Norfolk",
  "Pacific/Rarotonga",
  "Pacific/Easter",
  "Atlantic/Stanley",
  "Atlantic/South_Georgia",
  "Atlantic/St_Helena",
  // The old names some Macs still report.
  "NZ",
  "NZ-CHAT",
  "America/Buenos_Aires",
  "Brazil/East",
  "Chile/Continental",
]);

/** The hemisphere a time zone (an IANA name, like "Australia/Sydney") is in. */
export function autoHemisphere(timeZone: string): Hemisphere {
  const tz = timeZone ?? "";
  return SOUTH_ZONES.has(tz) || SOUTH_PREFIXES.some((p) => tz.startsWith(p)) ? "south" : "north";
}

/** The Mac's time zone, read locally (never from the network). Empty if it can't be read. */
export function systemTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
  } catch {
    return "";
  }
}

/** The hemisphere a setting means: Automatic reads it from the time zone. */
export function hemisphereFor(setting: HemisphereSetting | null | undefined, timeZone = systemTimeZone()): Hemisphere {
  return setting === "north" || setting === "south" ? setting : autoHemisphere(timeZone);
}

const two = (n: number) => String(n).padStart(2, "0");

/** The local date, "YYYY-MM-DD". */
export function localDate(date: Date): string {
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** Whether "MM-DD" `md` is inside an event's window (inclusive, wrapping over New Year). */
export function inWindow(md: string, from: string, to: string): boolean {
  return from <= to ? md >= from && md <= to : md >= from || md <= to;
}

/** The event on `date` (local time), if one is on. Events never overlap. */
export function eventAt(date: Date): EventId | null {
  const md = `${two(date.getMonth() + 1)}-${two(date.getDate())}`;
  return EVENTS.find((e) => inWindow(md, e.from, e.to))?.id ?? null;
}

/** An event's catalogue entry. */
export const eventInfo = (id: string) => EVENTS.find((e) => e.id === id);

/** The ids of the extras an event brings (`unlock: "season:<event>"`). */
export function eventItems(event: string): string[] {
  const items = (extras as { items: { id: string; unlock: string }[] }).items;
  return items.filter((i) => i.unlock === `season:${event}`).map((i) => i.id);
}

/**
 * Whether the app should tell the backend an event's items have arrived: the event is on, some of
 * its items aren't in `game.unlocked` yet, and everything isn't already open. Every game mode, Off
 * included (D44), and silently.
 */
export function itemsDue(event: EventId | null, game: { unlocked?: Record<string, number> | null; openAll?: boolean | null } | null | undefined): boolean {
  if (!event || game?.openAll) return false;
  const ids = eventItems(event);
  return ids.length > 0 && ids.some((id) => game?.unlocked?.[id] == null);
}

/**
 * Asks for an event's items at most once per event (a session, in the app): returns a function to
 * call whenever the event, date or game may have changed (each snapshot, and App's 30 s tick, so
 * crossing midnight into an event is seen in an idle office too). `arrive` is the backend call.
 */
export function seasonArrivals(arrive: (event: EventId, date: string) => void) {
  const asked = new Set<string>();
  return (event: EventId | null, date: string, game: Parameters<typeof itemsDue>[1]) => {
    if (!event || asked.has(event) || !itemsDue(event, game)) return;
    asked.add(event);
    arrive(event, date);
  };
}

// ---- preview overrides --------------------------------------------------------------------------

/** What the preview forces (`&season=`, `&event=`, `&weather=`), so every look can be screenshotted.
 * Never set in the app. `event: null` forces no event. */
export interface SceneOverride {
  season?: Season;
  event?: EventId | null;
  weather?: string;
}
let override: SceneOverride = {};
export function overrideSceneForPreview(o: SceneOverride) {
  override = { ...o };
}
export const sceneOverride = (): SceneOverride => override;

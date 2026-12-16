// QA edge cases for Phase 3 batch 3B (D42-D44) beyond the developer's season/weather tests: no Intl
// time zone (fallback), the Year-End Awards over New Year at the very edges of a day, daylight-saving
// days in zones where the clocks jump at midnight, upgrade defaults, and seasonal items arriving
// without a toast in every game mode.
import { afterEach, describe, expect, it, vi } from "vitest";
import type { GameView } from "../api";
import { EVENTS, autoHemisphere, eventAt, eventItems, hemisphereFor, itemsDue, localDate, overrideSceneForPreview, seasonAt, systemTimeZone } from "./season";
import { SCENERY_DEFAULT, outlook, seasonKinds, weatherAt } from "../office/weather";
import { nextToasts } from "../game/toasts";
import { EXTRAS, available, unlockLine } from "./decor";

/** Node's environment (no Node types in the type check, so reached through globalThis). Setting TZ
 * here changes the zone Dates use from then on. */
const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;

afterEach(() => {
  vi.unstubAllGlobals();
  overrideSceneForPreview({});
});

describe("no Intl time zone (QA)", () => {
  it("falls back to an empty zone, the northern hemisphere, and still works out an outlook", () => {
    vi.stubGlobal("Intl", {
      ...Intl,
      DateTimeFormat: () => {
        throw new Error("no Intl");
      },
    });
    expect(systemTimeZone()).toBe("");
    expect(hemisphereFor("auto")).toBe("north");
    expect(hemisphereFor("south")).toBe("south");
    const o = outlook(null, true, new Date(2026, 11, 17, 12));
    expect(o.season).toBe("winter");
    expect(o.scene).toEqual({ season: "winter", event: "year-end-awards" });
  });

  it("copes with a resolvedOptions() that has no timeZone", () => {
    vi.stubGlobal("Intl", { ...Intl, DateTimeFormat: () => ({ resolvedOptions: () => ({}) }) });
    expect(systemTimeZone()).toBe("");
    expect(hemisphereFor(null)).toBe("north");
  });

  it("treats an unreadable zone as northern, never throws", () => {
    for (const tz of [undefined, null, "", "garbage", "australia/sydney"] as unknown as string[]) expect(autoHemisphere(tz)).toBe("north");
  });
});

describe("Year-End Awards over New Year (QA)", () => {
  it("is on from the first second of 15 Dec to the last second of 7 Jan, every year", () => {
    for (const y of [2025, 2026, 2027, 2028, 2099]) {
      expect(eventAt(new Date(y, 11, 14, 23, 59, 59, 999))).toBe(null);
      expect(eventAt(new Date(y, 11, 15, 0, 0, 0))).toBe("year-end-awards");
      expect(eventAt(new Date(y, 11, 31, 23, 59, 59, 999))).toBe("year-end-awards");
      expect(eventAt(new Date(y + 1, 0, 1, 0, 0, 0))).toBe("year-end-awards");
      expect(eventAt(new Date(y + 1, 0, 7, 23, 59, 59, 999))).toBe("year-end-awards");
      expect(eventAt(new Date(y + 1, 0, 8, 0, 0, 0))).toBe(null);
    }
  });

  it("gives the same event whatever the hemisphere; only the season differs", () => {
    const nye = new Date(2026, 11, 31, 23, 30);
    const n = outlook({ hemisphere: "north" }, true, nye);
    const s = outlook({ hemisphere: "south" }, true, nye);
    expect(n.event).toBe("year-end-awards");
    expect(s.event).toBe("year-end-awards");
    expect(n.season).toBe("winter");
    expect(s.season).toBe("summer");
    expect(localDate(new Date(2027, 0, 1, 0, 0))).toBe("2027-01-01");
  });

  it("keeps the weather deterministic over New Year, and winter only snows in winter", () => {
    for (const d of ["2026-12-31", "2027-01-01", "2027-01-02"]) {
      expect(weatherAt(d, "winter")).toBe(weatherAt(d, "winter"));
      expect(seasonKinds("winter")).toContain(weatherAt(d, "winter"));
      expect(weatherAt(d, "summer")).not.toBe("snow");
    }
  });

  it("only one event is on any day of a year (events never overlap)", () => {
    for (let d = new Date(2027, 0, 1, 12); d.getFullYear() === 2027; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 12)) {
      const md = localDate(d).slice(5);
      const on = EVENTS.filter((e) => (e.from <= e.to ? md >= e.from && md <= e.to : md >= e.from || md <= e.to));
      expect(on.length, md).toBeLessThanOrEqual(1);
    }
  });
});

describe("daylight-saving days (QA)", () => {
  // Zones where the clocks jump at midnight (so local midnight doesn't exist on that day) or at 2 am.
  const ZONES = ["America/Santiago", "America/Asuncion", "Australia/Sydney", "Australia/Lord_Howe", "Europe/London", "America/New_York", "Asia/Beirut", "Pacific/Chatham"];
  const saved = env.TZ;
  afterEach(() => {
    env.TZ = saved;
  });

  for (const tz of ZONES)
    it(`counts every calendar day once in ${tz} (local dates, the rain rule, seasons and events)`, () => {
      env.TZ = tz;
      const seen: string[] = [];
      for (let d = new Date(2025, 0, 1); d.getFullYear() <= 2028; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
        // Midnight local, as the weather's look-back makes it: on a midnight jump it becomes 1 am, same day.
        seen.push(localDate(d));
      }
      // No day skipped or repeated: 2025-2028 has 365*3 + 366 days.
      expect(new Set(seen).size).toBe(seen.length);
      expect(seen.length).toBe(365 * 3 + 366);
      for (let i = 1; i < seen.length; i++) {
        const [y, m, d] = seen[i - 1].split("-").map(Number);
        expect(localDate(new Date(y, m - 1, d + 1, 12)), seen[i - 1]).toBe(seen[i]);
      }
      // The weather never rains three days running here either, in either hemisphere.
      for (const hemi of ["north", "south"] as const) {
        let streak = 0;
        for (const day of seen) {
          const [y, m, d] = day.split("-").map(Number);
          const w = weatherAt(day, seasonAt(new Date(y, m - 1, d, 12), hemi));
          streak = w === "rain" ? streak + 1 : 0;
          expect(streak, `${tz} ${hemi} ${day}`).toBeLessThanOrEqual(2);
        }
      }
      // A DST day's midnight still reads as that day's season and event.
      expect(seasonAt(new Date(2026, 8, 6, 0, 0), "south")).toBe("spring"); // Santiago jumps 00:00 -> 01:00
      expect(eventAt(new Date(2026, 9, 24, 0, 0))).toBe("costume-party");
    });

  it("gives a day the same weather in every time zone (the date alone decides)", () => {
    const pick = (tz: string) => {
      env.TZ = tz;
      return ["2026-03-29", "2026-10-25", "2026-09-06", "2026-04-05"].map((d) => weatherAt(d, "spring"));
    };
    const a = pick("Europe/London");
    expect(pick("America/Santiago")).toEqual(a);
    expect(pick("Australia/Sydney")).toEqual(a);
    expect(pick("Pacific/Kiritimati")).toEqual(a);
  });
});

describe("the hemisphere from the time zone (QA)", () => {
  // Southern zones with real seasons that Automatic first read as northern (QA finding, fixed by the
  // frontend developer): now every one is southern. Equatorial and northern zones stay northern.
  const southern = ["America/Sao_Paulo", "America/Punta_Arenas", "Atlantic/Stanley", "Africa/Maseru", "Africa/Gaborone", "Africa/Mbabane", "Pacific/Fiji", "Pacific/Noumea", "Indian/Reunion", "Chile/Continental", "Brazil/East", "Pacific/Easter"];
  it("reads the southern zones with seasons as southern", () => {
    for (const tz of southern) expect(autoHemisphere(tz), tz).toBe("south");
  });
  it("keeps northern and equatorial zones northern", () => {
    for (const tz of ["America/Bogota", "Asia/Singapore", "Africa/Nairobi", "America/Manaus", "Europe/Berlin", "Asia/Seoul", "America/Los_Angeles"]) expect(autoHemisphere(tz), tz).toBe("north");
  });
});

describe("upgrade: no scenery in the snapshot (QA)", () => {
  it("reads as the defaults: seasonal looks on, Gentle, Automatic", () => {
    expect(SCENERY_DEFAULT).toEqual({ seasonal: true, weather: "gentle", hemisphere: "auto" });
    const now = new Date(2026, 11, 17, 12);
    for (const s of [undefined, null, {}]) {
      const o = outlook(s, true, now, "Europe/London");
      expect(o.scene).toEqual({ season: "winter", event: "year-end-awards" });
      expect(o.density).toBe("gentle");
    }
  });
});

describe("seasonal items arrive silently (QA, D44)", () => {
  const game = (over: Partial<GameView> = {}): GameView => ({ mode: "on", milestones: {}, tour: {}, visited: [], welcomed: true, unlocked: {}, openAll: false, ...over });

  for (const mode of ["on", "quiet", "off"] as const)
    it(`raises no toast and no unlock line when they arrive (${mode})`, () => {
      let seen: string[] | null = null;
      const before = game({ mode, milestones: { debut: 1 } });
      const items = eventItems("year-end-awards");
      const after = game({ mode, milestones: { debut: 1 }, unlocked: Object.fromEntries(items.map((i) => [i, 5])) });
      for (const g of [before, before, after, after]) {
        const step = nextToasts(seen, g, false);
        expect(step.show, mode).toEqual([]);
        seen = step.seen;
      }
      // No achievement's toast line names a seasonal item.
      for (const m of ["debut", "tour-fan-meeting", "tour-recording", "open-house", "world-tour"]) {
        const line = unlockLine(m, after) ?? "";
        for (const i of items) expect(line).not.toContain(EXTRAS.find((e) => e.id === i)!.name);
      }
      // And they're placeable once arrived, in every mode.
      for (const i of items) expect(available(EXTRAS.find((e) => e.id === i)!, after), `${mode} ${i}`).toBe(true);
    });

  it("is due only during an event, until every item is in, and never with Open everything", () => {
    for (const e of EVENTS) {
      const ids = eventItems(e.id);
      expect(itemsDue(e.id, { unlocked: {} })).toBe(true);
      expect(itemsDue(e.id, { unlocked: Object.fromEntries(ids.map((i) => [i, 0])) })).toBe(false);
      // An item's stamp of 0 still counts as arrived (== null check, not falsy).
      expect(itemsDue(e.id, { unlocked: Object.fromEntries(ids.map((i) => [i, 0])) })).toBe(false);
      expect(itemsDue(e.id, { unlocked: null, openAll: true })).toBe(false);
      // Another event's items don't count.
      const other = EVENTS.find((x) => x.id !== e.id)!;
      expect(itemsDue(e.id, { unlocked: Object.fromEntries(eventItems(other.id).map((i) => [i, 1])) })).toBe(true);
    }
    expect(itemsDue(null, { unlocked: {} })).toBe(false);
  });
});

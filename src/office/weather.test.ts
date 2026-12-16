import { afterEach, describe, expect, it, vi } from "vitest";
import { localDate, overrideSceneForPreview, seasonAt, seasonArrivals } from "../campus/season";
import { outlook, seasonKinds, weatherAt } from "./weather";

/** Every local date from the start of `from` to the end of `to`. */
function days(from: number, to: number): Date[] {
  const out: Date[] = [];
  for (let d = new Date(from, 0, 1, 12); d.getFullYear() <= to; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 12)) out.push(d);
  return out;
}
const span = days(2025, 2029);

describe("weatherAt", () => {
  for (const hemi of ["north", "south"] as const)
    describe(`in the ${hemi}`, () => {
      const run = span.map((d) => ({ date: localDate(d), season: seasonAt(d, hemi) })).map((x) => ({ ...x, w: weatherAt(x.date, x.season) }));

      it("only picks kinds the season allows, and snow only in winter", () => {
        for (const x of run) {
          expect(seasonKinds(x.season)).toContain(x.w);
          if (x.w === "snow") expect(x.season).toBe("winter");
          if (x.w === "rain") expect(["spring", "autumn"]).toContain(x.season);
          if (x.w === "petals") expect(x.season).toBe("spring");
          if (x.w === "leaves") expect(x.season).toBe("autumn");
          if (x.w === "sun") expect(x.season).toBe("summer");
        }
      });

      it("never rains more than two days running", () => {
        let streak = 0;
        let longest = 0;
        for (const x of run) {
          streak = x.w === "rain" ? streak + 1 : 0;
          longest = Math.max(longest, streak);
        }
        expect(longest).toBeLessThanOrEqual(2);
        // But it does rain, and sometimes two days together.
        expect(longest).toBe(2);
      });

      it("is mostly clear, and every kind turns up", () => {
        const clear = run.filter((x) => x.w === "clear").length / run.length;
        expect(clear).toBeGreaterThan(0.45);
        expect(clear).toBeLessThan(0.7);
        for (const k of ["clear", "cloudy", "rain", "petals", "leaves", "snow", "sun"]) expect(run.some((x) => x.w === k), k).toBe(true);
      });
    });

  it("is the same every time for a day, and changes from day to day", () => {
    expect(weatherAt("2026-12-17", "summer")).toBe(weatherAt("2026-12-17", "summer"));
    const week = span.slice(0, 60).map((d) => weatherAt(localDate(d), "spring"));
    expect(new Set(week).size).toBeGreaterThan(2);
  });

  it("works on a leap day and over New Year", () => {
    expect(seasonKinds("winter")).toContain(weatherAt("2028-02-29", "winter"));
    expect(seasonKinds("summer")).toContain(weatherAt("2028-01-01", "summer"));
  });
});

describe("outlook", () => {
  afterEach(() => overrideSceneForPreview({}));
  const awards = new Date(2026, 11, 17, 12);

  it("dresses the campus for the season and event, with the defaults", () => {
    const o = outlook(null, true, awards, "Europe/London");
    expect(o.scene).toEqual({ season: "winter", event: "year-end-awards" });
    expect(o.density).toBe("gentle");
    expect(o.date).toBe("2026-12-17");
    expect(seasonKinds("winter")).toContain(o.weather);
  });

  it("follows the hemisphere: the Awards come without winter in Australia", () => {
    const o = outlook({ hemisphere: "auto" }, true, awards, "Australia/Sydney");
    expect(o.scene).toEqual({ season: "summer", event: "year-end-awards" });
    expect(seasonKinds("summer")).toContain(o.weather);
    expect(outlook({ hemisphere: "north" }, true, awards, "Australia/Sydney").scene?.season).toBe("winter");
  });

  it("keeps weather (by the season) with the seasonal looks off", () => {
    const o = outlook({ seasonal: false, weather: "full" }, true, awards, "Europe/London");
    expect(o.scene).toBe(null);
    expect(o.density).toBe("full");
    expect(seasonKinds("winter")).toContain(o.weather);
  });

  it("has no weather when it's off, and nothing at all in Summer's dream house", () => {
    expect(outlook({ weather: "off" }, true, awards).weather).toBe(null);
    const summer = outlook({ seasonal: true, weather: "full" }, false, awards);
    expect(summer.scene).toBe(null);
    expect(summer.weather).toBe(null);
    expect(summer.density).toBe(null);
  });

  it("takes the preview's overrides", () => {
    overrideSceneForPreview({ season: "spring", event: null, weather: "petals" });
    const o = outlook(null, true, awards, "Europe/London");
    expect(o.scene).toEqual({ season: "spring", event: null });
    expect(o.weather).toBe("petals");
  });
});

describe("crossing midnight into an event in an idle office", () => {
  afterEach(() => vi.useRealTimers());

  it("brings the event's items and the new day's weather within one 30 s tick, with no snapshot", () => {
    // As App and Office do with no snapshot coming: App's 30 s tick works the outlook out again,
    // and Office hands the event and date to the arrivals.
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 14, 23, 59, 52));
    const arrive = vi.fn();
    const arrivals = seasonArrivals(arrive);
    const game = { mode: "off", unlocked: {}, openAll: false };
    const seen: ReturnType<typeof outlook>[] = [];
    const tick = () => {
      const o = outlook({ weather: "full", hemisphere: "north" }, true, new Date(), "Europe/London");
      seen.push(o);
      arrivals(o.event, o.date, game);
    };
    tick();
    expect(seen[0].event).toBe(null);
    expect(seen[0].scene).toEqual({ season: "winter", event: null });
    expect(arrive).not.toHaveBeenCalled();
    const timer = setInterval(tick, 30_000);
    vi.advanceTimersByTime(30_000);
    clearInterval(timer);
    const after = seen[seen.length - 1];
    expect(after.date).toBe("2026-12-15");
    expect(after.scene).toEqual({ season: "winter", event: "year-end-awards" });
    expect(after.weather).toBe(weatherAt("2026-12-15", "winter"));
    expect(arrive).toHaveBeenCalledTimes(1);
    expect(arrive).toHaveBeenCalledWith("year-end-awards", "2026-12-15");
    // Later ticks (and snapshots) ask nothing more this session.
    tick();
    tick();
    expect(arrive).toHaveBeenCalledTimes(1);
  });

  it("asks nothing once the items are here, or everything's open", () => {
    const arrive = vi.fn();
    const arrivals = seasonArrivals(arrive);
    arrivals("year-end-awards", "2026-12-15", { unlocked: { "trophy-display": 1, "gold-garland": 2 } });
    arrivals("year-end-awards", "2026-12-15", { openAll: true });
    arrivals(null, "2026-12-15", { unlocked: {} });
    expect(arrive).not.toHaveBeenCalled();
  });
});

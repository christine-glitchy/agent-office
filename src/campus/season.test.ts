import { describe, expect, it } from "vitest";
import { EVENTS, autoHemisphere, eventAt, eventItems, hemisphereFor, inWindow, itemsDue, localDate, seasonAt } from "./season";

const day = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h);

describe("seasonAt", () => {
  it("uses meteorological seasons in the north", () => {
    expect(seasonAt(day(2026, 12, 1), "north")).toBe("winter");
    expect(seasonAt(day(2026, 2, 28), "north")).toBe("winter");
    expect(seasonAt(day(2026, 3, 1), "north")).toBe("spring");
    expect(seasonAt(day(2026, 5, 31), "north")).toBe("spring");
    expect(seasonAt(day(2026, 6, 1), "north")).toBe("summer");
    expect(seasonAt(day(2026, 8, 31), "north")).toBe("summer");
    expect(seasonAt(day(2026, 9, 1), "north")).toBe("autumn");
    expect(seasonAt(day(2026, 11, 30), "north")).toBe("autumn");
  });

  it("is six months on in the south: December is summer", () => {
    expect(seasonAt(day(2026, 12, 17), "south")).toBe("summer");
    expect(seasonAt(day(2026, 2, 28), "south")).toBe("summer");
    expect(seasonAt(day(2026, 3, 1), "south")).toBe("autumn");
    expect(seasonAt(day(2026, 6, 1), "south")).toBe("winter");
    expect(seasonAt(day(2026, 8, 31), "south")).toBe("winter");
    expect(seasonAt(day(2026, 9, 1), "south")).toBe("spring");
    expect(seasonAt(day(2026, 11, 30), "south")).toBe("spring");
  });

  it("goes by local time, at the very edges of a day", () => {
    expect(seasonAt(new Date(2026, 1, 28, 23, 59, 59), "north")).toBe("winter");
    expect(seasonAt(new Date(2026, 2, 1, 0, 0, 0), "north")).toBe("spring");
    expect(seasonAt(new Date(2026, 10, 30, 23, 59, 59), "south")).toBe("spring");
    expect(seasonAt(new Date(2026, 11, 1, 0, 0, 0), "south")).toBe("summer");
  });

  it("keeps a leap day in February's season", () => {
    expect(seasonAt(day(2028, 2, 29), "north")).toBe("winter");
    expect(seasonAt(day(2028, 2, 29), "south")).toBe("summer");
  });

  it("gives every day of a year exactly one season, opposite in the two hemispheres", () => {
    const opposite: Record<string, string> = { winter: "summer", summer: "winter", spring: "autumn", autumn: "spring" };
    for (let d = new Date(2028, 0, 1); d.getFullYear() === 2028; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1))
      expect(seasonAt(d, "south")).toBe(opposite[seasonAt(d, "north")]);
  });
});

describe("autoHemisphere", () => {
  it("is southern for Australia, every zone", () => {
    for (const tz of [
      "Australia/Sydney",
      "Australia/Melbourne",
      "Australia/Brisbane",
      "Australia/Perth",
      "Australia/Adelaide",
      "Australia/Darwin",
      "Australia/Hobart",
      "Australia/Lord_Howe",
      "Australia/Eucla",
      "Australia/Broken_Hill",
    ])
      expect(autoHemisphere(tz), tz).toBe("south");
  });

  it("is southern for the other southern zones", () => {
    for (const tz of [
      "Pacific/Auckland",
      "Pacific/Chatham",
      "America/Argentina/Buenos_Aires",
      "America/Argentina/Cordoba",
      "America/Santiago",
      "America/Montevideo",
      "America/Asuncion",
      "Africa/Johannesburg",
      "Africa/Maputo",
      "Africa/Windhoek",
      "Indian/Mauritius",
      "Antarctica/McMurdo",
    ])
      expect(autoHemisphere(tz), tz).toBe("south");
  });

  it.each([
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
    "Indian/Antananarivo",
    "Indian/Reunion",
    "Pacific/Fiji",
    "Pacific/Noumea",
    "Pacific/Tongatapu",
    "Pacific/Apia",
    "Pacific/Tahiti",
    "Atlantic/Stanley",
    "Brazil/East",
    "Chile/Continental",
  ])("is southern for %s", (tz) => {
    expect(autoHemisphere(tz)).toBe("south");
  });

  it.each(["America/Bogota", "America/Guayaquil", "Africa/Nairobi", "Africa/Kinshasa", "Africa/Lagos", "Asia/Singapore", "Asia/Jakarta", "Pacific/Port_Moresby", "America/Manaus"])(
    "keeps the equatorial %s northern",
    (tz) => {
      expect(autoHemisphere(tz)).toBe("north");
    },
  );

  it("is northern otherwise, and for anything unreadable", () => {
    for (const tz of ["Europe/London", "America/New_York", "Asia/Seoul", "Asia/Tokyo", "UTC", "", "Austria/Vienna", "Pacific/Honolulu"])
      expect(autoHemisphere(tz), tz).toBe("north");
  });

  it("follows the setting, and the time zone when Automatic", () => {
    expect(hemisphereFor("north", "Australia/Sydney")).toBe("north");
    expect(hemisphereFor("south", "Europe/London")).toBe("south");
    expect(hemisphereFor("auto", "Australia/Sydney")).toBe("south");
    expect(hemisphereFor("auto", "Europe/London")).toBe("north");
    expect(hemisphereFor(undefined, "Australia/Perth")).toBe("south");
  });
});

describe("events", () => {
  it("are the four in the catalogue", () => {
    expect(EVENTS.map((e) => e.id)).toEqual(["year-end-awards", "fan-love-week", "campus-festival", "costume-party"]);
  });

  it("start and end on their dates, inclusive", () => {
    expect(eventAt(day(2026, 12, 14))).toBe(null);
    expect(eventAt(day(2026, 12, 15))).toBe("year-end-awards");
    expect(eventAt(day(2026, 2, 7))).toBe(null);
    expect(eventAt(day(2026, 2, 8))).toBe("fan-love-week");
    expect(eventAt(day(2026, 2, 21))).toBe("fan-love-week");
    expect(eventAt(day(2026, 2, 22))).toBe(null);
    expect(eventAt(day(2026, 5, 15))).toBe("campus-festival");
    expect(eventAt(day(2026, 5, 31))).toBe("campus-festival");
    expect(eventAt(day(2026, 6, 1))).toBe(null);
    expect(eventAt(day(2026, 10, 23))).toBe(null);
    expect(eventAt(day(2026, 10, 24))).toBe("costume-party");
    expect(eventAt(day(2026, 11, 7))).toBe("costume-party");
    expect(eventAt(day(2026, 11, 8))).toBe(null);
  });

  it("wrap over New Year", () => {
    expect(eventAt(day(2026, 12, 31))).toBe("year-end-awards");
    expect(eventAt(new Date(2027, 0, 1, 0, 0))).toBe("year-end-awards");
    expect(eventAt(day(2027, 1, 7))).toBe("year-end-awards");
    expect(eventAt(day(2027, 1, 8))).toBe(null);
    expect(inWindow("01-03", "12-15", "01-07")).toBe(true);
    expect(inWindow("06-01", "12-15", "01-07")).toBe(false);
  });

  it("leave a leap day alone", () => {
    expect(eventAt(day(2028, 2, 29))).toBe(null);
  });

  it("each bring two items, which are due until all are earned or everything's open", () => {
    for (const e of EVENTS) expect(eventItems(e.id)).toHaveLength(2);
    const [a, b] = eventItems("year-end-awards");
    expect(itemsDue("year-end-awards", { unlocked: {} })).toBe(true);
    expect(itemsDue("year-end-awards", null)).toBe(true);
    expect(itemsDue("year-end-awards", { unlocked: { [a]: 1 } })).toBe(true);
    expect(itemsDue("year-end-awards", { unlocked: { [a]: 1, [b]: 2 } })).toBe(false);
    expect(itemsDue("year-end-awards", { unlocked: {}, openAll: true })).toBe(false);
    expect(itemsDue(null, { unlocked: {} })).toBe(false);
  });
});

describe("localDate", () => {
  it("is the local calendar date, zero-padded", () => {
    expect(localDate(new Date(2027, 0, 5, 0, 0))).toBe("2027-01-05");
    expect(localDate(new Date(2026, 11, 17, 23, 59))).toBe("2026-12-17");
    expect(localDate(new Date(2028, 1, 29, 8))).toBe("2028-02-29");
  });
});

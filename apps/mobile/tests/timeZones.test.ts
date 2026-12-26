import { describe, it, expect } from "vitest";
import { groupZones, offsetLabel, utcOffsetMinutes, zoneCity, zoneItems, zoneLabel, zoneRegion } from "../src/lib/timeZones";
import { TIME_ZONES } from "../src/lib/timeZoneList";

const winter = new Date("2026-12-14T12:00:00Z");
const summer = new Date("2026-07-14T12:00:00Z");

describe("time zones", () => {
  it("the list has UTC and the IANA zones, no duplicates", () => {
    expect(TIME_ZONES[0]).toBe("UTC");
    expect(TIME_ZONES).toContain("Asia/Jerusalem");
    expect(new Set(TIME_ZONES).size).toBe(TIME_ZONES.length);
  });
  it("offsets follow daylight saving time", () => {
    expect(utcOffsetMinutes("Asia/Jerusalem", winter)).toBe(120);
    expect(utcOffsetMinutes("Asia/Jerusalem", summer)).toBe(180);
    expect(utcOffsetMinutes("Africa/Johannesburg", summer)).toBe(120);
    expect(utcOffsetMinutes("America/St_Johns", winter)).toBe(-210);
    expect(utcOffsetMinutes("Asia/Kathmandu", winter)).toBe(345);
    expect(utcOffsetMinutes("UTC", winter)).toBe(0);
  });
  it("labels", () => {
    expect(offsetLabel(120)).toBe("UTC+02:00");
    expect(offsetLabel(-210)).toBe("UTC-03:30");
    expect(offsetLabel(0)).toBe("UTC+00:00");
    expect(zoneCity("America/Argentina/Buenos_Aires")).toBe("Buenos Aires");
    expect(zoneCity("Asia/Calcutta")).toBe("Kolkata");
    expect(zoneRegion("America/Argentina/Buenos_Aires")).toBe("America, Argentina");
    expect(zoneRegion("UTC")).toBe("");
    expect(zoneLabel("Asia/Jerusalem", winter)).toBe("Jerusalem (UTC+02:00)");
    expect(zoneLabel("Not/AZone", winter)).toBe("Not/AZone");
  });
  it("groups by offset, west to east, cities A to Z", () => {
    const sections = groupZones(zoneItems([], winter));
    const offsets = sections.map((s) => s.offset);
    expect(offsets).toEqual([...offsets].sort((a, b) => a - b));
    const plus2 = sections.find((s) => s.title === "UTC+02:00")!;
    expect(plus2.data.map((z) => z.zone)).toEqual(expect.arrayContaining(["Asia/Jerusalem", "Africa/Cairo", "Africa/Johannesburg"]));
    const cities = plus2.data.map((z) => z.city);
    expect(cities).toEqual([...cities].sort((a, b) => a.localeCompare(b)));
    expect(sections.reduce((n, s) => n + s.data.length, 0)).toBe(TIME_ZONES.length);
  });
  it("searches cities, regions and offsets", () => {
    const items = zoneItems([], winter);
    const zones = (q: string) => groupZones(items, q).flatMap((s) => s.data.map((z) => z.zone));
    expect(zones("jeru")).toEqual(["Asia/Jerusalem"]);
    expect(zones("new york")).toEqual(["America/New_York"]);
    expect(zones("utc+2")).toContain("Asia/Jerusalem");
    expect(zones("+02:00")).toContain("Africa/Cairo");
    expect(zones("utc+2")).not.toContain("Asia/Dubai");
    expect(zones("zzzz")).toEqual([]);
  });
  it("adds the saved or device zone when the list spells it differently, and skips unknown ones", () => {
    const items = zoneItems(["Asia/Kolkata", "Not/AZone", ""], winter);
    expect(items.some((z) => z.zone === "Asia/Kolkata")).toBe(true);
    expect(items.some((z) => z.zone === "Not/AZone")).toBe(false);
  });
});

import { TIME_ZONES } from "./timeZoneList";

// the time zone picker's data: every zone with its current UTC offset, grouped by that offset. Grouping is only how the
// list looks: the household always stores a real IANA zone, so daylight saving time follows that zone's own rules.

// current names for the zones ICU still spells the old way (only the label changes; the stored value stays ICU's)
const DISPLAY_NAMES: Record<string, string> = {
  "Africa/Asmera": "Asmara",
  "America/Buenos_Aires": "Buenos Aires",
  "America/Coral_Harbour": "Atikokan",
  "America/Godthab": "Nuuk",
  "Asia/Calcutta": "Kolkata",
  "Asia/Katmandu": "Kathmandu",
  "Asia/Rangoon": "Yangon",
  "Asia/Saigon": "Ho Chi Minh City",
  "Atlantic/Faeroe": "Faroe",
  "Europe/Kiev": "Kyiv",
  "Pacific/Enderbury": "Kanton",
  "Pacific/Ponape": "Pohnpei",
  "Pacific/Truk": "Chuuk",
};

export type ZoneItem = { zone: string; city: string; region: string; offset: number; offsetLabel: string };
export type ZoneSection = { offset: number; title: string; data: ZoneItem[] };

// "Asia/Jerusalem" -> "Jerusalem", "America/Argentina/Buenos_Aires" -> "Buenos Aires", "UTC" -> "UTC"
export function zoneCity(zone: string): string {
  return DISPLAY_NAMES[zone] ?? zone.split("/").pop()!.replace(/_/g, " ");
}

// "Asia/Jerusalem" -> "Asia", "America/Argentina/Buenos_Aires" -> "America, Argentina", "UTC" -> ""
export function zoneRegion(zone: string): string {
  return zone.split("/").slice(0, -1).map((p) => p.replace(/_/g, " ")).join(", ");
}

// the zone's offset from UTC at `now`, in minutes (+120 for Jerusalem in winter), from the wall-clock time Intl gives
// for the zone (only the timeZone option, which every engine the app runs on supports)
export function utcOffsetMinutes(zone: string, now: Date = new Date()): number {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  });
  const parts = fmt.formatToParts(now);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  // an engine that ignores hourCycle answers in 12-hour time with AM / PM
  const period = parts.find((p) => p.type === "dayPeriod")?.value.toUpperCase();
  const hour = period ? (get("hour") % 12) + (period.startsWith("P") ? 12 : 0) : get("hour") % 24;
  const wall = Date.UTC(get("year"), get("month") - 1, get("day"), hour, get("minute"));
  const utc = Math.floor(now.getTime() / 60000) * 60000;
  return Math.round((wall - utc) / 60000);
}

// 120 -> "UTC+02:00", -210 -> "UTC-03:30", 0 -> "UTC+00:00"
export function offsetLabel(minutes: number): string {
  const sign = minutes < 0 ? "-" : "+";
  const abs = Math.abs(minutes);
  return `UTC${sign}${String(Math.floor(abs / 60)).padStart(2, "0")}:${String(abs % 60).padStart(2, "0")}`;
}

// "Jerusalem (UTC+02:00)", for the closed picker
export function zoneLabel(zone: string, now: Date = new Date()): string {
  try {
    return `${zoneCity(zone)} (${offsetLabel(utcOffsetMinutes(zone, now))})`;
  } catch {
    return zone;
  }
}

// every zone in the list, plus any extra ones (the household's saved zone or the device's, which may be a spelling the
// list doesn't have, such as Asia/Kolkata), each with its offset at `now`. A zone this engine doesn't know is left out.
export function zoneItems(extra: string[] = [], now: Date = new Date()): ZoneItem[] {
  const zones = [...new Set([...TIME_ZONES, ...extra.filter((z) => z !== "")])];
  const items: ZoneItem[] = [];
  for (const zone of zones) {
    try {
      const offset = utcOffsetMinutes(zone, now);
      items.push({ zone, city: zoneCity(zone), region: zoneRegion(zone), offset, offsetLabel: offsetLabel(offset) });
    } catch {
      // unknown to this engine's time zone data
    }
  }
  return items;
}

// lowercase, without spaces, underscores or slashes, so "new york", "New_York" and "america/new" all match
const fold = (s: string) => s.toLowerCase().replace(/[\s_/,]/g, "");

// the items whose city, region, zone name or offset contains the query ("jeru", "asia", "+02", "utc+2"), grouped by
// offset (west to east), cities A to Z inside each group; an empty query keeps everything
export function groupZones(items: ZoneItem[], query = ""): ZoneSection[] {
  const q = fold(query);
  const matches = (it: ZoneItem) => {
    if (q === "") return true;
    const hours = it.offset / 60;
    const short = `utc${it.offset < 0 ? "-" : "+"}${Number.isInteger(hours) ? Math.abs(hours) : it.offsetLabel.slice(4)}`;
    return [it.city, it.region, it.zone, it.offsetLabel, short].some((s) => fold(s).includes(q));
  };
  const byOffset = new Map<number, ZoneItem[]>();
  for (const it of items.filter(matches)) byOffset.set(it.offset, [...(byOffset.get(it.offset) ?? []), it]);
  return [...byOffset]
    .sort(([a], [b]) => a - b)
    .map(([offset, data]) => ({
      offset,
      title: offsetLabel(offset),
      data: data.sort((a, b) => a.city.localeCompare(b.city) || a.zone.localeCompare(b.zone)),
    }));
}

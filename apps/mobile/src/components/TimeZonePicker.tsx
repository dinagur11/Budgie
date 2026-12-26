import { useMemo, useState } from "react";
import { SectionList } from "react-native";
import { PickerEmpty, PickerField, PickerRow, PickerSectionTitle, PickerSheet } from "./PickerSheet";
import { deviceTimeZone } from "../lib/dates";
import { groupZones, zoneItems, zoneLabel, type ZoneSection } from "../lib/timeZones";

// The household's time zone: a field showing "Jerusalem (UTC+02:00)" that opens a searchable list grouped by UTC offset.
// The value is always a real IANA zone (Asia/Jerusalem), never a bare offset, so daylight saving time stays correct.
export function TimeZonePicker({ value, onChange, error }: { value: string; onChange: (zone: string) => void; error?: string | null }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <PickerField label="Time zone" value={zoneLabel(value)} icon="schedule" error={error} onPress={() => setOpen(true)} />
      {open && <ZoneList value={value} onPick={(z) => { onChange(z); setOpen(false); }} onClose={() => setOpen(false)} />}
    </>
  );
}

function ZoneList({ value, onPick, onClose }: { value: string; onPick: (zone: string) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const device = deviceTimeZone();
  // the offsets are computed once per opening (about 420 zones), then only filtered while typing
  const items = useMemo(() => zoneItems([value, device]), [value, device]);
  const sections: ZoneSection[] = useMemo(() => {
    const grouped = groupZones(items, query);
    const mine = items.find((it) => it.zone === device);
    // the device's zone first, while not searching
    return query.trim() === "" && mine ? [{ offset: NaN, title: "This device", data: [mine] }, ...grouped] : grouped;
  }, [items, query, device]);

  return (
    <PickerSheet title="Time zone" query={query} onQuery={setQuery} placeholder="Search a city or UTC+2" onClose={onClose}>
      <SectionList
        sections={sections}
        keyExtractor={(it, i) => `${it.zone}-${i}`}
        keyboardShouldPersistTaps="handled"
        stickySectionHeadersEnabled
        initialNumToRender={30}
        contentContainerStyle={{ paddingBottom: 16 }}
        renderSectionHeader={({ section }) => <PickerSectionTitle title={section.title} />}
        renderItem={({ item }) => (
          <PickerRow
            title={item.city}
            subtitle={item.region ? `${item.region} · ${item.offsetLabel}` : undefined}
            accessibilityLabel={`${item.city}${item.region ? `, ${item.region}` : ""}, ${item.offsetLabel}`}
            selected={item.zone === value}
            onPress={() => onPick(item.zone)}
          />
        )}
        ListEmptyComponent={<PickerEmpty query={query} />}
      />
    </PickerSheet>
  );
}

import { useState } from "react";
import { FlatList } from "react-native";
import type { Currency } from "../api/types";
import { CURRENCY_NAMES, currencyLabel, searchCurrencies } from "../lib/currencies";
import { PickerEmpty, PickerField, PickerRow, PickerSheet } from "./PickerSheet";

// a currency as a select box (the household's default currency, an expense's or a rule's currency): the closed field shows
// "ILS · Israeli new shekel" and opens a searchable list, A to Z by code
export function CurrencyPicker({ value, onChange, label = "Default currency" }: { value: Currency; onChange: (c: Currency) => void; label?: string }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const close = () => { setOpen(false); setQuery(""); };
  return (
    <>
      <PickerField label={label} value={currencyLabel(value)} icon="payments" onPress={() => setOpen(true)} />
      {open && (
        <PickerSheet title={label} query={query} onQuery={setQuery} placeholder="Search a code or name" onClose={close}>
          <FlatList
            data={searchCurrencies(query)}
            keyExtractor={(c) => c}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: 16 }}
            renderItem={({ item }) => (
              <PickerRow title={item} subtitle={CURRENCY_NAMES[item]} selected={item === value} onPress={() => { onChange(item); close(); }} />
            )}
            ListEmptyComponent={<PickerEmpty query={query} />}
          />
        </PickerSheet>
      )}
    </>
  );
}

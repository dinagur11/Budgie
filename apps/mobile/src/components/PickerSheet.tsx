import type { ReactNode } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Field } from "./Field";
import { Icon, type IconName } from "./Icon";
import { SearchField } from "./SearchField";
import { colors, fonts, MIN_TOUCH, radii, type as t } from "../theme";

// A select box: a labeled field showing the current choice, which opens a PickerSheet (the time zone, the currency).
export function PickerField({ label, value, icon, error, onPress }: { label: string; value: string; icon: IconName; error?: string | null; onPress: () => void }) {
  return (
    <Field label={label} error={error}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}
        accessibilityHint="Opens the list"
        style={({ pressed }) => [styles.field, !!error && { borderColor: colors.error }, pressed && { opacity: 0.8 }]}
      >
        <Icon name={icon} size={18} color={colors.outline} />
        <Text style={styles.fieldText} numberOfLines={1}>{value}</Text>
        <Icon name="expand-more" size={20} color={colors.outline} />
      </Pressable>
    </Field>
  );
}

// a full-screen sheet with a title, a close button and a search box above the caller's list
export function PickerSheet({ title, query, onQuery, placeholder, onClose, children }: {
  title: string; query: string; onQuery: (q: string) => void; placeholder: string; onClose: () => void; children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.sheet, { paddingTop: insets.top + 8, paddingBottom: insets.bottom }]}>
        <View style={styles.header}>
          <Text style={styles.title}>{title}</Text>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={(MIN_TOUCH - 32) / 2} style={styles.close}>
            <Icon name="close" size={22} color={colors.onSurface} />
          </Pressable>
        </View>
        <View style={styles.search}>
          <SearchField value={query} onChangeText={onQuery} placeholder={placeholder} />
        </View>
        {children}
      </View>
    </Modal>
  );
}

// one choice in a PickerSheet's list: a title, an optional second line, and a check mark when it is the current one
export function PickerRow({ title, subtitle, selected, onPress, accessibilityLabel }: {
  title: string; subtitle?: string; selected: boolean; onPress: () => void; accessibilityLabel?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={accessibilityLabel ?? (subtitle ? `${title}, ${subtitle}` : title)}
      style={({ pressed }) => [styles.row, selected && styles.rowSelected, pressed && { backgroundColor: colors.surfaceContainer }]}
    >
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle} numberOfLines={1}>{title}</Text>
        {!!subtitle && <Text style={styles.rowSubtitle} numberOfLines={1}>{subtitle}</Text>}
      </View>
      {selected && <Icon name="check" size={20} color={colors.secondary} />}
    </Pressable>
  );
}

export function PickerSectionTitle({ title }: { title: string }) {
  return <Text style={styles.sectionTitle}>{title}</Text>;
}

export function PickerEmpty({ query }: { query: string }) {
  return <Text style={styles.empty}>Nothing matches "{query.trim()}"</Text>;
}

const styles = StyleSheet.create({
  field: {
    flexDirection: "row", alignItems: "center", gap: 8, minHeight: 52, paddingHorizontal: 12, borderRadius: radii.row,
    borderWidth: 1, borderColor: colors.outlineVariant, backgroundColor: colors.surfaceContainerLowest,
  },
  fieldText: { flex: 1, fontFamily: fonts.inter400, fontSize: t.bodyLg.fontSize, color: colors.onSurface },
  sheet: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 8 },
  title: { ...t.headlineSm, color: colors.onSurface },
  close: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  search: { paddingHorizontal: 16, paddingBottom: 8 },
  sectionTitle: {
    fontFamily: fonts.jakarta700, fontSize: 12, lineHeight: 16, color: colors.secondary,
    backgroundColor: colors.background, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4,
  },
  row: { flexDirection: "row", alignItems: "center", minHeight: MIN_TOUCH + 8, paddingHorizontal: 16, paddingVertical: 6, gap: 8 },
  rowSelected: { backgroundColor: colors.secondaryFixed },
  rowTitle: { fontFamily: fonts.inter500, fontSize: 15, lineHeight: 20, color: colors.onSurface },
  rowSubtitle: { fontFamily: fonts.inter400, fontSize: 12, lineHeight: 16, color: colors.onSurfaceVariant },
  empty: { ...t.bodyMd, color: colors.onSurfaceVariant, textAlign: "center", padding: 24 },
});

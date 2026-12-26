import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { DonutChart } from "./DonutChart";
import { Icon } from "../components/Icon";
import { Card } from "../components/Card";
import { Chip } from "../components/Chip";
import { Field } from "../components/Field";
import { EmptyView, ErrorView, LoadingView } from "../components/StateViews";
import { useCalendarMonth } from "../api/hooks";
import type { Category, Currency, Household, Member } from "../api/types";
import { errorMessage } from "../api/errors";
import { currenciesByAmount, groupSpending, type GroupBy, type Slice } from "../lib/analytics";
import { categoryColor } from "../lib/categoryColors";
import { monthName } from "../lib/dates";
import { colors, fonts, MIN_TOUCH, radii, type as t } from "../theme";

// "Other" is a neutral gray, never one of the category colors
const OTHER_COLOR = colors.outline;

// the month is the analytics screen's (its picker is at the top), so the budget card follows the same month
type Props = { household: Household; categories: Category[]; members: Member[]; month: string; currentMonth: string };

// A donut of one month's real expenses (no projections), by category or by payer, in one currency at a time (DonutChart).
export function BreakdownCard({ household, categories, members, month, currentMonth }: Props) {
  const [by, setBy] = useState<GroupBy>("category");
  const [chosenCurrency, setChosenCurrency] = useState<Currency | null>(null);
  // "Other categories" / "Others" broken down into every category or payer; back to grouped when the grouping changes
  const [expanded, setExpanded] = useState(false);
  const calendar = useCalendarMonth(household.id, month);

  const categoryName = new Map(categories.map((c) => [c.id, c.name]));
  const memberById = new Map(members.map((m) => [m.userId, m]));
  const expenses = calendar.data?.expenses ?? [];
  const currencies = currenciesByAmount(expenses.map((e) => ({ currency: e.currency, amount: e.amount })), household.defaultCurrency);
  const currency = chosenCurrency && currencies.includes(chosenCurrency) ? chosenCurrency : currencies[0];
  const folded = currency ? groupSpending(expenses, by, currency) : [];
  const canExpand = folded.some((s) => s.key === null);
  const slices = canExpand && expanded && currency ? groupSpending(expenses, by, currency, false) : folded;

  // the same color a category has on the calendar; a payer gets the palette color of their user id
  const colorOf = (s: Slice) => (s.key === null ? OTHER_COLOR : categoryColor(s.key));
  const labelOf = (s: Slice) => {
    if (s.key === null) return by === "category" ? "Other categories" : "Others";
    if (by === "category") return categoryName.get(s.key) ?? "Unknown category";
    const m = memberById.get(s.key);
    return m ? (m.isActive ? m.name : `${m.name} (left)`) : "Unknown";
  };

  return (
    <Card style={styles.card}>
      <Text style={styles.title}>Spending breakdown</Text>
      <Field label="Group by">
        <View style={styles.chips} accessibilityRole="radiogroup">
          <Chip label="Category" active={by === "category"} onPress={() => { setBy("category"); setExpanded(false); }} />
          <Chip label="Payer" active={by === "payer"} onPress={() => { setBy("payer"); setExpanded(false); }} />
        </View>
      </Field>
      {currencies.length > 1 && (
        <Field label="Currency">
          <View style={styles.chips} accessibilityRole="radiogroup">
            {currencies.map((c) => <Chip key={c} label={c} active={c === currency} onPress={() => setChosenCurrency(c)} />)}
          </View>
        </Field>
      )}

      {calendar.isError ? (
        <ErrorView message={errorMessage(calendar.error)} onRetry={() => calendar.refetch()} />
      ) : !calendar.data ? (
        <LoadingView />
      ) : slices.length === 0 || !currency ? (
        <EmptyView icon="pie-chart" message={`No expenses in ${monthName(month)}`} />
      ) : (
        <>
          <DonutChart
            key={`${by}-${month}-${currency}-${expanded && canExpand}`}
            currency={currency}
            parts={slices.map((sl) => ({ key: sl.key, label: labelOf(sl), amount: sl.amount, color: colorOf(sl) }))}
          />
          {canExpand && (
            <Pressable
              onPress={() => setExpanded((v) => !v)}
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              hitSlop={(MIN_TOUCH - 32) / 2}
              style={({ pressed }) => [styles.expand, pressed && { opacity: 0.7 }]}
            >
              <Text style={styles.expandText}>{expanded ? "See less" : "See more"}</Text>
              <View style={expanded && styles.flipped}><Icon name="expand-more" size={16} color={colors.accent} /></View>
            </Pressable>
          )}
          <Text style={styles.note}>
            {month === currentMonth ? `${monthName(month)} so far. ` : ""}Recurring expenses count once they're due. Tap a slice or a row to see it alone.
          </Text>
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 12 },
  title: { ...t.headlineSm, color: colors.onSurface },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  note: { ...t.bodySm, color: colors.onSurfaceVariant },
  expand: {
    alignSelf: "center", height: 32, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 14,
    borderRadius: radii.pill, backgroundColor: colors.surfaceContainerLow,
  },
  expandText: { fontFamily: fonts.jakarta700, fontSize: 12, lineHeight: 16, color: colors.accent },
  flipped: { transform: [{ rotate: "180deg" }] },
});

import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { apiFetch } from "../../src/api";
import { colors } from "../../src/theme";
import {
  Button,
  Card,
  Empty,
  ErrorNotice,
  Loading,
  PageTitle,
  Screen,
} from "../../src/ui-legacy";
import {
  Budget,
  BudgetList,
  errorText,
  formatMoney,
  periodParams,
} from "../../src/wallet";
import {
  PeriodBar,
  Progress,
  Stat,
  usePeriod,
  useWalletRefs,
} from "../../src/wallet-ui-legacy";

export default function Budgets() {
  const { refs, error: refsError, reload } = useWalletRefs();
  const { period, previous, next } = usePeriod(
    refs?.settings.month_start_day ?? 1,
  );
  const [list, setList] = useState<BudgetList>();
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const { from, to } = periodParams(period);
      setList(
        await apiFetch<BudgetList>(
          `/api/v1/budgets?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
        ),
      );
    } catch (cause) {
      setError(errorText(cause, "Could not load budgets."));
    }
  }, [period]);

  useFocusEffect(
    useCallback(() => {
      void reload();
      void load();
    }, [reload, load]),
  );

  const categories = useMemo(
    () => Object.fromEntries((refs?.categories ?? []).map((c) => [c.id, c])),
    [refs],
  );
  const over = (list?.data ?? []).filter((b) => b.spent > b.amount);
  const overBy = over.reduce((sum, b) => sum + (b.spent - b.amount), 0);

  return (
    <Screen>
      <PageTitle
        back
        eyebrow="WALLET"
        title="Budgets"
        description="Spending limits per category, reset every month."
        action={
          <Button
            label="New"
            icon="plus"
            onPress={() => router.push("/wallet/budget-edit")}
            testID="budget-new"
          />
        }
      />
      {refsError ? (
        <ErrorNotice message={refsError} retry={() => void reload()} />
      ) : null}
      {error ? <ErrorNotice message={error} retry={() => void load()} /> : null}
      <PeriodBar period={period} onPrevious={previous} onNext={next} />
      {list ? (
        <View style={s.stats}>
          <Stat
            label="Budgeted"
            value={formatMoney(list.total_amount, list.currency)}
          />
          <Stat
            label="Spent"
            value={formatMoney(list.total_spent, list.currency)}
            tone={over.length ? "coral" : "ink"}
            hint={
              over.length
                ? `${over.length} of ${list.data.length} over · ${formatMoney(overBy, list.currency)} over`
                : list.data.length
                  ? `${formatMoney(list.total_remaining, list.currency)} left`
                  : undefined
            }
          />
        </View>
      ) : null}
      <Card>
        {!list && !error ? <Loading /> : null}
        {list && !list.data.length ? (
          <Empty
            icon="pie-chart"
            title="No budgets yet"
            text="Set a monthly limit for groceries, eating out or anything else."
          />
        ) : null}
        {list?.data.map((budget) => (
          <BudgetRow
            key={budget.id}
            budget={budget}
            categoryNames={budget.category_ids
              .map((id) => categories[id]?.name)
              .filter(Boolean)
              .join(", ")}
            onPress={() => router.push(`/wallet/budget-edit?id=${budget.id}`)}
          />
        ))}
      </Card>
    </Screen>
  );
}

function BudgetRow({
  budget,
  categoryNames,
  onPress,
}: {
  budget: Budget;
  categoryNames: string;
  onPress: () => void;
}) {
  const over = budget.spent > budget.amount;
  const near = !over && budget.percent >= 80;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${budget.name}, ${budget.percent}% used`}
      style={s.row}
      testID={`budget-${budget.id}`}
    >
      <View style={s.rowHead}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={s.title} numberOfLines={1}>
            {budget.name}
          </Text>
          <Text style={s.meta} numberOfLines={1}>
            {categoryNames || "All categories"}
          </Text>
        </View>
        <Text style={[s.amount, over && { color: colors.coral }]}>
          {over
            ? `${formatMoney(budget.spent - budget.amount, budget.currency)} over`
            : `${formatMoney(budget.remaining, budget.currency)} left`}
        </Text>
      </View>
      <Progress
        percent={budget.percent}
        tone={over ? "coral" : near ? "gold" : "teal"}
      />
      <Text style={s.meta}>
        {formatMoney(budget.spent, budget.currency)} of{" "}
        {formatMoney(budget.amount, budget.currency)} ·{" "}
        {Math.round(budget.percent)}%
      </Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  stats: { flexDirection: "row", gap: 8 },
  row: {
    gap: 6,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  rowHead: { flexDirection: "row", alignItems: "center", gap: 10 },
  title: { fontSize: 13, fontWeight: "700", color: colors.ink },
  meta: { fontSize: 11, color: colors.muted },
  amount: { fontSize: 12, fontWeight: "800", color: colors.ink },
});

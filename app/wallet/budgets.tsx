import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo } from "react";
import { apiFetch } from "../../src/api";
import { useScreenData } from "../../src/screenData";
import {
  Amount,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorNotice,
  ErrorState,
  Header,
  Screen,
  SkeletonRows,
  Stack,
  Stat,
} from "../../src/ui";
import {
  BudgetList,
  errorText,
  formatMoney,
  periodParams,
} from "../../src/wallet";
import { usePeriod, useWalletRefs } from "../../src/wallet/data";
import { PeriodBar, ProgressRow } from "../../src/wallet/ui";

export default function Budgets() {
  const { refs, error: refsError, reload } = useWalletRefs();
  const { period, previous, next } = usePeriod(
    refs?.settings.month_start_day ?? 1,
  );
  const {
    data: list,
    loading,
    error,
    reload: load,
  } = useScreenData(
    () => {
      const { from, to } = periodParams(period);
      return apiFetch<BudgetList>(
        `/api/v1/budgets?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
      );
    },
    [period],
    "Could not load budgets.",
  );

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const categories = useMemo(
    () => Object.fromEntries((refs?.categories ?? []).map((c) => [c.id, c])),
    [refs],
  );
  const over = (list?.data ?? []).filter((b) => b.spent > b.amount);
  const overBy = over.reduce((sum, b) => sum + (b.spent - b.amount), 0);

  return (
    <Screen onRefresh={() => Promise.all([reload(), load()]).then(() => {})}>
      <Header
        back
        eyebrow="WALLET"
        title="Budgets"
        description="Spending limits per category, reset every month."
        action={
          <Button
            label="New"
            icon="plus"
            size="sm"
            variant="primary"
            onPress={() => router.push("/wallet/budget-edit")}
            testID="budget-new"
          />
        }
      />
      {refsError ? (
        <ErrorNotice message={refsError} retry={() => void reload()} />
      ) : null}
      {error && list ? (
        <ErrorNotice message={error} retry={() => void load()} />
      ) : null}
      <PeriodBar period={period} onPrevious={previous} onNext={next} />
      {list ? (
        <Card>
          <Stack row gap={4}>
            <Stat
              label="Budgeted"
              style={{ flex: 1 }}
              value={
                <Amount
                  minor={list.total_amount}
                  currency={list.currency}
                  size="title"
                />
              }
            />
            <Stat
              label="Spent"
              style={{ flex: 1 }}
              value={
                <Amount
                  minor={list.total_spent}
                  currency={list.currency}
                  size="title"
                  tone={over.length ? "out" : "neutral"}
                />
              }
              hint={
                over.length
                  ? `${over.length} of ${list.data.length} over · ${formatMoney(overBy, list.currency)} over`
                  : list.data.length
                    ? `${formatMoney(list.total_remaining, list.currency)} left`
                    : undefined
              }
            />
          </Stack>
        </Card>
      ) : null}
      {error && !list ? (
        <ErrorState message={error} retry={() => void load()} />
      ) : (
        <Card flush>
          {loading ? <SkeletonRows count={3} /> : null}
          {list && !list.data.length ? (
            <EmptyState
              icon="pie-chart"
              title="No budgets yet"
              text="Set a monthly limit for groceries, eating out or anything else."
              action={
                <Button
                  label="New budget"
                  variant="primary"
                  onPress={() => router.push("/wallet/budget-edit")}
                />
              }
            />
          ) : null}
          {list?.data.map((budget, i) => {
            const isOver = budget.spent > budget.amount;
            const names = budget.category_ids
              .map((id) => categories[id]?.name)
              .filter(Boolean)
              .join(", ");
            return (
              <ProgressRow
                key={budget.id}
                title={budget.name}
                meta={names || "All categories"}
                trailing={
                  <Stack gap={1} align="flex-end">
                    <Amount
                      minor={
                        isOver ? budget.spent - budget.amount : budget.remaining
                      }
                      currency={budget.currency}
                      tone={isOver ? "out" : "neutral"}
                    />
                    <Badge tone={isOver ? "negative" : "neutral"}>
                      {isOver ? "Over" : "Left"}
                    </Badge>
                  </Stack>
                }
                value={budget.spent}
                max={budget.amount}
                foot={`${formatMoney(budget.spent, budget.currency)} of ${formatMoney(budget.amount, budget.currency)} · ${Math.round(budget.percent)}%`}
                onPress={() =>
                  router.push(`/wallet/budget-edit?id=${budget.id}`)
                }
                accessibilityLabel={`${budget.name}, ${budget.percent}% used`}
                testID={`budget-${budget.id}`}
                last={i === list.data.length - 1}
              />
            );
          })}
        </Card>
      )}
    </Screen>
  );
}

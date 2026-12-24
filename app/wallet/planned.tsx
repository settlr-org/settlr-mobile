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
  Overview,
  PayResult,
  PlannedPayment,
  buildLedgerQuery,
  cadenceLabel,
  dueLabel,
  errorText,
  formatMoney,
  walletWrite,
} from "../../src/wallet";
import {
  PlannedRow,
  Section,
  byId,
  labelType,
  usePeriod,
  useWalletRefs,
} from "../../src/wallet-ui-legacy";

export default function Planned() {
  const { refs, error: refsError, reload } = useWalletRefs();
  const { period } = usePeriod(refs?.settings.month_start_day ?? 1);
  const [plans, setPlans] = useState<PlannedPayment[]>();
  const [overview, setOverview] = useState<Overview>();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const [p, o] = await Promise.all([
        apiFetch<{ data: PlannedPayment[] }>("/api/v1/planned"),
        apiFetch<Overview>(`/api/v1/overview${buildLedgerQuery({ period })}`),
      ]);
      setPlans(p.data);
      setOverview(o);
    } catch (cause) {
      setError(errorText(cause, "Could not load planned payments."));
    }
  }, [period]);

  useFocusEffect(
    useCallback(() => {
      void reload();
      void load();
    }, [reload, load]),
  );

  const act = async (id: string, action: "pay" | "skip", title: string) => {
    setBusyId(id);
    setError("");
    try {
      await walletWrite<PayResult>(
        `/api/v1/transactions/${id}/${action}`,
        "POST",
        action === "pay" ? {} : undefined,
      );
      setNotice(action === "pay" ? `Paid “${title}”.` : `Skipped “${title}”.`);
      await load();
    } catch (cause) {
      setError(errorText(cause, `Could not ${action} “${title}”.`));
    } finally {
      setBusyId("");
    }
  };

  const skipOverdue = async () => {
    setBusyId("all");
    try {
      const { skipped } = await walletWrite<{ skipped: number }>(
        "/api/v1/transactions/skip-overdue",
        "POST",
      );
      setNotice(
        `Skipped ${skipped} overdue ${skipped === 1 ? "payment" : "payments"}.`,
      );
      await load();
    } catch (cause) {
      setError(errorText(cause, "Could not skip overdue payments."));
    } finally {
      setBusyId("");
    }
  };

  const accounts = useMemo(() => byId(refs?.accounts ?? []), [refs]);
  const hidden = refs?.settings.hide_balance;
  const overdue = overview?.overdue ?? [];
  const upcoming = overview?.upcoming ?? [];

  return (
    <Screen>
      <PageTitle
        back
        eyebrow="WALLET"
        title="Planned payments"
        description="Bills, salary and subscriptions that repeat."
        action={
          <Button
            label="New"
            icon="plus"
            onPress={() => router.push("/wallet/planned-edit")}
            testID="planned-new"
          />
        }
      />
      {refsError ? (
        <ErrorNotice message={refsError} retry={() => void reload()} />
      ) : null}
      {error ? <ErrorNotice message={error} retry={() => void load()} /> : null}
      {notice ? (
        <Text style={s.notice} accessibilityRole="alert">
          {notice}
        </Text>
      ) : null}
      {overdue.length ? (
        <Card>
          <Section
            title={`Overdue · ${overdue.length}`}
            action={
              <Pressable
                onPress={() => void skipOverdue()}
                disabled={busyId === "all"}
                accessibilityRole="button"
                hitSlop={6}
              >
                <Text style={s.link}>Skip all</Text>
              </Pressable>
            }
          >
            {overdue.map((item) => (
              <PlannedRow
                key={item.id}
                item={item}
                accounts={accounts}
                busy={busyId === item.id}
                hidden={hidden}
                onPay={() => void act(item.id, "pay", item.title)}
                onSkip={() => void act(item.id, "skip", item.title)}
              />
            ))}
          </Section>
        </Card>
      ) : null}
      {upcoming.length ? (
        <Card>
          <Section title={`Due this month · ${upcoming.length}`}>
            {upcoming.map((item) => (
              <PlannedRow
                key={item.id}
                item={item}
                accounts={accounts}
                busy={busyId === item.id}
                hidden={hidden}
                onPay={() => void act(item.id, "pay", item.title)}
                onSkip={() => void act(item.id, "skip", item.title)}
              />
            ))}
          </Section>
        </Card>
      ) : null}
      <Card>
        <Section title="All schedules">
          {!plans && !error ? <Loading /> : null}
          {plans && !plans.length ? (
            <Empty
              icon="calendar"
              title="Nothing planned"
              text="Add rent, salary or a subscription and Settlr will remind you when it is due."
            />
          ) : null}
          {plans?.map((plan) => {
            const account = plan.account_id
              ? accounts[plan.account_id]
              : undefined;
            return (
              <Pressable
                key={plan.id}
                onPress={() =>
                  router.push(`/wallet/planned-edit?id=${plan.id}`)
                }
                accessibilityRole="button"
                accessibilityLabel={`${plan.title}, ${cadenceLabel(plan)}`}
                style={s.row}
                testID={`plan-${plan.id}`}
              >
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text
                    style={[s.title, !plan.active && s.paused]}
                    numberOfLines={1}
                  >
                    {plan.title || labelType(plan.type)}
                  </Text>
                  <Text style={s.meta} numberOfLines={1}>
                    {cadenceLabel(plan)}
                    {plan.next_due_at ? ` · ${dueLabel(plan.next_due_at)}` : ""}
                    {account ? ` · ${account.name}` : ""}
                    {!plan.active ? " · Paused" : ""}
                  </Text>
                </View>
                <Text style={s.amount}>
                  {formatMoney(plan.amount, plan.currency, {
                    sign:
                      plan.type === "INCOME"
                        ? "+"
                        : plan.type === "EXPENSE"
                          ? "-"
                          : "auto",
                    hidden,
                  })}
                </Text>
              </Pressable>
            );
          })}
        </Section>
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  notice: {
    color: colors.teal,
    fontSize: 12,
    fontWeight: "700",
    backgroundColor: colors.unread,
    padding: 10,
    borderRadius: 10,
  },
  link: { color: colors.teal, fontSize: 12, fontWeight: "800" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 52,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  title: { fontSize: 13, fontWeight: "700", color: colors.ink },
  paused: { color: colors.muted },
  meta: { fontSize: 11, color: colors.muted, marginTop: 2 },
  amount: { fontSize: 13, fontWeight: "800", color: colors.ink },
});

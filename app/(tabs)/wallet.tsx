import AntDesign from "@expo/vector-icons/AntDesign";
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
  buildLedgerQuery,
  errorText,
  formatMoney,
  missingRatesText,
  walletWrite,
} from "../../src/wallet";
import {
  AccountTile,
  LinkText,
  NavRow,
  PeriodBar,
  PlannedRow,
  Section,
  Stat,
  byId,
  usePeriod,
  useWalletRefs,
} from "../../src/wallet-ui-legacy";

export default function Wallet() {
  const { refs, error: refsError, reload } = useWalletRefs();
  const startDay = refs?.settings.month_start_day ?? 1;
  const { period, previous, next } = usePeriod(startDay);
  const [overview, setOverview] = useState<Overview>();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState("");

  const loadOverview = useCallback(async () => {
    setError("");
    try {
      setOverview(
        await apiFetch<Overview>(
          `/api/v1/overview${buildLedgerQuery({ period })}`,
        ),
      );
    } catch (cause) {
      setError(errorText(cause, "Could not load the overview."));
    }
  }, [period]);

  useFocusEffect(
    useCallback(() => {
      void reload();
      void loadOverview();
    }, [reload, loadOverview]),
  );

  const refresh = async () => {
    await Promise.all([reload(), loadOverview()]);
  };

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
      await refresh();
    } catch (cause) {
      setError(errorText(cause, `Could not ${action} “${title}”.`));
    } finally {
      setBusyId("");
    }
  };

  const accounts = useMemo(() => byId(refs?.accounts ?? []), [refs]);
  const active = (refs?.accounts ?? []).filter((a) => !a.archived);
  const hidden = refs?.settings.hide_balance;
  const hideIncome = refs?.settings.hide_income;
  const currency =
    overview?.currency || refs?.accounts[0]?.base_currency || "NPR";
  const overdue = overview?.overdue ?? [];
  const upcoming = overview?.upcoming ?? [];

  return (
    <Screen onRefresh={refresh}>
      <PageTitle
        eyebrow="WALLET"
        title="Wallet"
        description="Accounts, spending and plans in one place."
        action={
          <Pressable
            onPress={() => router.push("/wallet/settings")}
            accessibilityRole="button"
            accessibilityLabel="Wallet settings"
            style={s.iconButton}
            testID="wallet-settings"
          >
            <AntDesign name="setting" size={18} color={colors.ink} />
          </Pressable>
        }
      />
      {refsError ? (
        <ErrorNotice message={refsError} retry={() => void refresh()} />
      ) : null}
      {error ? (
        <ErrorNotice message={error} retry={() => void refresh()} />
      ) : null}
      {notice ? (
        <Text style={s.notice} accessibilityRole="alert">
          {notice}
        </Text>
      ) : null}
      <PeriodBar period={period} onPrevious={previous} onNext={next} />
      {!refs && !refsError ? <Loading /> : null}
      {overview ? (
        <>
          <View style={s.stats}>
            <Stat
              label="Balance"
              value={formatMoney(overview.balance, currency, { hidden })}
              tone={overview.balance < 0 ? "coral" : "teal"}
              hint={
                overview.projected_balance != null &&
                overview.projected_balance !== overview.balance
                  ? `Projected ${formatMoney(overview.projected_balance, currency, { hidden })}`
                  : "Across accounts in total"
              }
              testID="wallet-balance"
            />
          </View>
          <View style={s.stats}>
            <Stat
              label="Income"
              value={formatMoney(overview.income, currency, {
                sign: "+",
                hidden: hideIncome,
              })}
              tone="teal"
              testID="wallet-income"
            />
            <Stat
              label="Spent"
              value={formatMoney(overview.expense, currency, { sign: "-" })}
              tone={overview.expense > overview.income ? "coral" : "ink"}
              testID="wallet-expense"
            />
          </View>
          {overview.missing_rates?.length ? (
            <Text style={s.warning}>
              No exchange rate for {missingRatesText(overview.missing_rates)};
              those amounts are left out of the totals.
            </Text>
          ) : null}
        </>
      ) : null}

      <View style={s.actions}>
        <View style={{ flex: 1 }}>
          <Button
            label="Add transaction"
            icon="plus"
            onPress={() => router.push("/wallet/transaction")}
            testID="wallet-add-transaction"
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            label="Transfer"
            icon="swap"
            secondary
            onPress={() => router.push("/wallet/transaction?type=TRANSFER")}
            testID="wallet-transfer"
          />
        </View>
      </View>

      {refs ? (
        <Card>
          <Section
            title="Accounts"
            action={
              <LinkText
                label="New account"
                onPress={() => router.push("/wallet/account-edit")}
                testID="wallet-new-account"
              />
            }
          >
            {active.length ? (
              active.map((account) => (
                <AccountTile
                  key={account.id}
                  account={account}
                  hidden={hidden}
                  onPress={() => router.push(`/wallet/account/${account.id}`)}
                />
              ))
            ) : (
              <Empty
                icon="wallet"
                title="No accounts yet"
                text="Add your bank, cash or card to start tracking balances."
              />
            )}
            {refs.accounts.some((a) => a.archived) ? (
              <LinkText
                label="Show archived accounts"
                onPress={() => router.push("/wallet/accounts-archived")}
              />
            ) : null}
          </Section>
        </Card>
      ) : null}

      {overdue.length || upcoming.length ? (
        <Card>
          <Section
            title="Planned"
            action={
              <LinkText
                label="All plans"
                onPress={() => router.push("/wallet/planned")}
              />
            }
          >
            {overdue.length ? (
              <Text style={s.subhead}>Overdue · {overdue.length}</Text>
            ) : null}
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
            {upcoming.length ? (
              <Text style={s.subhead}>Upcoming · {upcoming.length}</Text>
            ) : null}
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
        <Section title="Plan & organise">
          <NavRow
            icon="profile"
            label="Ledger"
            hint="Every transaction, share and settlement"
            href="/wallet/ledger"
            testID="wallet-nav-ledger"
          />
          <NavRow
            icon="pie-chart"
            label="Budgets"
            hint="Spending limits per category"
            href="/wallet/budgets"
            testID="wallet-nav-budgets"
          />
          <NavRow
            icon="calendar"
            label="Planned payments"
            hint="Bills, salary and subscriptions"
            href="/wallet/planned"
            testID="wallet-nav-planned"
          />
          <NavRow
            icon="swap"
            label="Loans"
            hint="Money lent and borrowed"
            href="/wallet/loans"
            testID="wallet-nav-loans"
          />
          <NavRow
            icon="bar-chart"
            label="Reports"
            hint="Where the money went"
            href="/wallet/reports"
            testID="wallet-nav-reports"
          />
          <NavRow
            icon="tags"
            label="Tags"
            hint="Label transactions across categories"
            href="/wallet/tags"
            testID="wallet-nav-tags"
          />
        </Section>
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paper,
    alignItems: "center",
    justifyContent: "center",
  },
  stats: { flexDirection: "row", gap: 8 },
  actions: { flexDirection: "row", gap: 8 },
  notice: {
    color: colors.teal,
    fontSize: 12,
    fontWeight: "700",
    backgroundColor: colors.unread,
    padding: 10,
    borderRadius: 10,
  },
  warning: {
    color: colors.ink,
    fontSize: 11,
    backgroundColor: colors.goldSoft,
    padding: 10,
    borderRadius: 10,
    lineHeight: 15,
  },
  subhead: {
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    fontWeight: "800",
    color: colors.muted,
    marginTop: 4,
  },
});

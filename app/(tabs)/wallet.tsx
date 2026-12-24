import AntDesign from "@expo/vector-icons/AntDesign";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { ScrollView } from "react-native";
import { apiFetch } from "../../src/api";
import { useScreenData } from "../../src/screenData";
import {
  Amount,
  Button,
  Card,
  EmptyState,
  ErrorNotice,
  ErrorState,
  Header,
  IconButton,
  LinkText,
  ListRow,
  Screen,
  Section,
  Skeleton,
  SkeletonRows,
  Stack,
  Stat,
  space,
  useTheme,
  useToast,
} from "../../src/ui";
import {
  LedgerEntry,
  Overview,
  Page,
  PayResult,
  buildLedgerQuery,
  errorText,
  formatMoney,
  missingRatesText,
  walletWrite,
} from "../../src/wallet";
import { byId, usePeriod, useWalletRefs } from "../../src/wallet/data";
import {
  AccountTile,
  EntryRow,
  PeriodBar,
  PlannedRow,
  Subhead,
  WarningNotice,
} from "../../src/wallet/ui";

const NAV = [
  {
    icon: "profile",
    label: "Ledger",
    hint: "Every transaction, share and settlement",
    href: "/wallet/ledger",
    testID: "wallet-nav-ledger",
  },
  {
    icon: "pie-chart",
    label: "Budgets",
    hint: "Spending limits per category",
    href: "/wallet/budgets",
    testID: "wallet-nav-budgets",
  },
  {
    icon: "calendar",
    label: "Planned payments",
    hint: "Bills, salary and subscriptions",
    href: "/wallet/planned",
    testID: "wallet-nav-planned",
  },
  {
    icon: "swap",
    label: "Loans",
    hint: "Money lent and borrowed",
    href: "/wallet/loans",
    testID: "wallet-nav-loans",
  },
  {
    icon: "bar-chart",
    label: "Reports",
    hint: "Where the money went",
    href: "/wallet/reports",
    testID: "wallet-nav-reports",
  },
  {
    icon: "tags",
    label: "Tags",
    hint: "Label transactions across categories",
    href: "/wallet/tags",
    testID: "wallet-nav-tags",
  },
] as const;

export default function Wallet() {
  const { colors } = useTheme();
  const toast = useToast();
  const { refs, error: refsError, reload } = useWalletRefs();
  const startDay = refs?.settings.month_start_day ?? 1;
  const { period, previous, next } = usePeriod(startDay);
  const {
    data,
    loading,
    error,
    reload: reloadOverview,
  } = useScreenData(
    async () => {
      const query = buildLedgerQuery({ period });
      const [overview, recent] = await Promise.all([
        apiFetch<Overview>(`/api/v1/overview${query}`),
        apiFetch<Page<LedgerEntry>>(
          `/api/v1/ledger${buildLedgerQuery({ period, limit: 5 })}`,
        ),
      ]);
      return { overview, recent: recent.data };
    },
    [period],
    "Could not load the overview.",
  );
  const [actionError, setActionError] = useState("");
  const [busyId, setBusyId] = useState("");

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const refresh = async () => {
    await Promise.all([reload(), reloadOverview()]);
  };

  const act = async (id: string, action: "pay" | "skip", title: string) => {
    setBusyId(id);
    setActionError("");
    try {
      await walletWrite<PayResult>(
        `/api/v1/transactions/${id}/${action}`,
        "POST",
        action === "pay" ? {} : undefined,
      );
      toast({
        message: action === "pay" ? `Paid “${title}”.` : `Skipped “${title}”.`,
      });
      await refresh();
    } catch (cause) {
      setActionError(errorText(cause, `Could not ${action} “${title}”.`));
    } finally {
      setBusyId("");
    }
  };

  const overview = data?.overview;
  const recent = data?.recent ?? [];
  const accounts = useMemo(() => byId(refs?.accounts ?? []), [refs]);
  const categories = useMemo(() => byId(refs?.categories ?? []), [refs]);
  const active = (refs?.accounts ?? []).filter((a) => !a.archived);
  const hidden = refs?.settings.hide_balance;
  const hideIncome = refs?.settings.hide_income;
  const currency =
    overview?.currency || refs?.accounts[0]?.base_currency || "NPR";
  const overdue = overview?.overdue ?? [];
  const upcoming = overview?.upcoming ?? [];

  const openEntry = (entry: LedgerEntry) => {
    if (entry.kind === "TRANSACTION" && !entry.read_only)
      router.push(`/wallet/transaction?id=${entry.id}`);
    else if (entry.kind === "GROUP_EXPENSE" && entry.expense_id)
      router.push(`/expenses/${entry.expense_id}`);
    else if (entry.group_id) router.push(`/groups/${entry.group_id}`);
  };

  return (
    <Screen onRefresh={refresh}>
      <Header
        eyebrow="WALLET"
        title="Wallet"
        description="Accounts, spending and plans in one place."
        action={
          <IconButton
            label="Wallet settings"
            icon="setting"
            onPress={() => router.push("/wallet/settings")}
            testID="wallet-settings"
          />
        }
      />
      {refsError ? (
        <ErrorNotice message={refsError} retry={() => void refresh()} />
      ) : null}
      {actionError ? (
        <ErrorNotice message={actionError} retry={() => void refresh()} />
      ) : null}
      <PeriodBar period={period} onPrevious={previous} onNext={next} />

      {overview ? (
        <Card tone="band" hero>
          <Stack gap={4}>
            <Stat
              label="Balance"
              onBand
              value={
                <Amount
                  minor={overview.balance}
                  currency={currency}
                  sign="auto"
                  size="display"
                  onBand
                  hidden={hidden}
                  testID="wallet-balance"
                />
              }
              hint={
                overview.projected_balance != null &&
                overview.projected_balance !== overview.balance
                  ? `Projected ${formatMoney(overview.projected_balance, currency, { hidden })}`
                  : "Across accounts in total"
              }
            />
            <Stack row gap={4}>
              <Stat
                label="Income"
                onBand
                style={{ flex: 1 }}
                value={
                  <Amount
                    minor={overview.income}
                    currency={currency}
                    sign="always"
                    size="title"
                    onBand
                    hidden={hideIncome}
                    testID="wallet-income"
                  />
                }
              />
              <Stat
                label="Spent"
                onBand
                style={{ flex: 1 }}
                value={
                  <Amount
                    minor={-Math.abs(overview.expense)}
                    currency={currency}
                    sign="auto"
                    size="title"
                    onBand
                    testID="wallet-expense"
                  />
                }
              />
            </Stack>
          </Stack>
        </Card>
      ) : loading ? (
        <Card tone="band" hero>
          <Stack gap={4}>
            <Skeleton width="40%" height={14} />
            <Skeleton width="70%" height={32} />
            <Stack row gap={4}>
              <Skeleton width="40%" height={24} />
              <Skeleton width="40%" height={24} />
            </Stack>
          </Stack>
        </Card>
      ) : error ? (
        <ErrorState message={error} retry={() => void reloadOverview()} />
      ) : null}
      {overview && error ? (
        <ErrorNotice message={error} retry={() => void reloadOverview()} />
      ) : null}
      {overview?.missing_rates?.length ? (
        <WarningNotice>
          {`No exchange rate for ${missingRatesText(overview.missing_rates)}; those amounts are left out of the totals.`}
        </WarningNotice>
      ) : null}

      <Stack row gap={2}>
        <Button
          label="Add transaction"
          icon="plus"
          variant="primary"
          onPress={() => router.push("/wallet/transaction")}
          testID="wallet-add-transaction"
          style={{ flex: 1 }}
        />
        <Button
          label="Transfer"
          icon="swap"
          onPress={() => router.push("/wallet/transaction?type=TRANSFER")}
          testID="wallet-transfer"
          style={{ flex: 1 }}
        />
      </Stack>

      <Section
        title="Accounts"
        action={
          active.length ? (
            <LinkText
              label="New account"
              onPress={() => router.push("/wallet/account-edit")}
              testID="wallet-new-account"
            />
          ) : undefined
        }
      >
        {!refs && !refsError ? (
          <Card flush>
            <SkeletonRows count={2} />
          </Card>
        ) : null}
        {refs && !active.length ? (
          <Card>
            <EmptyState
              icon="wallet"
              title="No accounts yet"
              text="Add your bank, cash or card to start tracking balances."
              action={
                <Button
                  label="New account"
                  variant="primary"
                  onPress={() => router.push("/wallet/account-edit")}
                  testID="wallet-new-account"
                />
              }
            />
          </Card>
        ) : null}
        {active.length ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: space[3], paddingRight: space[4] }}
          >
            {active.map((account) => (
              <AccountTile
                key={account.id}
                account={account}
                hidden={hidden}
                onPress={() => router.push(`/wallet/account/${account.id}`)}
              />
            ))}
          </ScrollView>
        ) : null}
        {refs?.accounts.some((a) => a.archived) ? (
          <LinkText
            label="Show archived accounts"
            onPress={() => router.push("/wallet/accounts-archived")}
          />
        ) : null}
      </Section>

      {overdue.length || upcoming.length ? (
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
            <Stack gap={2}>
              <Subhead>{`Overdue · ${overdue.length}`}</Subhead>
              <Card flush>
                {overdue.map((item, i) => (
                  <PlannedRow
                    key={item.id}
                    item={item}
                    accounts={accounts}
                    busy={busyId === item.id}
                    hidden={hidden}
                    onPay={() => void act(item.id, "pay", item.title)}
                    onSkip={() => void act(item.id, "skip", item.title)}
                    last={i === overdue.length - 1}
                  />
                ))}
              </Card>
            </Stack>
          ) : null}
          {upcoming.length ? (
            <Stack gap={2}>
              <Subhead>{`Upcoming · ${upcoming.length}`}</Subhead>
              <Card flush>
                {upcoming.map((item, i) => (
                  <PlannedRow
                    key={item.id}
                    item={item}
                    accounts={accounts}
                    busy={busyId === item.id}
                    hidden={hidden}
                    onPay={() => void act(item.id, "pay", item.title)}
                    onSkip={() => void act(item.id, "skip", item.title)}
                    last={i === upcoming.length - 1}
                  />
                ))}
              </Card>
            </Stack>
          ) : null}
        </Section>
      ) : null}

      <Section
        title="Recent"
        action={
          <LinkText
            label="Full ledger"
            onPress={() => router.push("/wallet/ledger")}
          />
        }
      >
        <Card flush>
          {loading ? <SkeletonRows count={3} /> : null}
          {data && !recent.length ? (
            <EmptyState
              icon="profile"
              title="Nothing this month"
              text="Transactions, shares and settlements show up here."
            />
          ) : null}
          {recent.map((entry, i) => (
            <EntryRow
              key={entry.id}
              entry={entry}
              accounts={accounts}
              categories={categories}
              hidden={hidden}
              onPress={
                entry.kind === "TRANSACTION" && entry.read_only
                  ? undefined
                  : () => openEntry(entry)
              }
              last={i === recent.length - 1}
            />
          ))}
        </Card>
      </Section>

      <Section title="Plan & organise">
        <Card flush>
          {NAV.map((item, i) => (
            <ListRow
              key={item.href}
              leading={
                <AntDesign
                  name={item.icon}
                  size={18}
                  color={colors.primaryStrong}
                />
              }
              title={item.label}
              meta={item.hint}
              onPress={() => router.push(item.href)}
              testID={item.testID}
              last={i === NAV.length - 1}
            />
          ))}
        </Card>
      </Section>
    </Screen>
  );
}

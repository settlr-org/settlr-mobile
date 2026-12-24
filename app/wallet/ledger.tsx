import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";
import { apiFetch } from "../../src/api";
import { colors } from "../../src/theme";
import {
  Button,
  Empty,
  ErrorNotice,
  Field,
  Loading,
  PageTitle,
  Screen,
} from "../../src/ui-legacy";
import {
  LedgerEntry,
  LedgerType,
  Page,
  buildLedgerQuery,
  errorText,
} from "../../src/wallet";
import {
  ChipRow,
  EntryRow,
  PeriodBar,
  byId,
  usePeriod,
  useWalletRefs,
} from "../../src/wallet-ui-legacy";

const TYPES: { value: LedgerType; label: string }[] = [
  { value: "EXPENSE", label: "Expenses" },
  { value: "INCOME", label: "Income" },
  { value: "TRANSFER", label: "Transfers" },
  { value: "SETTLEMENT", label: "Settlements" },
];

export default function Ledger() {
  const params = useLocalSearchParams<{ account?: string }>();
  const { refs, error: refsError, reload } = useWalletRefs();
  const { period, previous, next } = usePeriod(
    refs?.settings.month_start_day ?? 1,
  );
  const [type, setType] = useState<LedgerType | "">("");
  const [accountId, setAccountId] = useState(params.account || "");
  const [q, setQ] = useState("");
  const [entries, setEntries] = useState<LedgerEntry[]>();
  const [cursor, setCursor] = useState<string>();
  const [error, setError] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const filters = useMemo(
    () => ({
      period,
      types: type ? [type] : undefined,
      accounts: accountId ? [accountId] : undefined,
      q,
      limit: 30,
    }),
    [period, type, accountId, q],
  );

  const load = useCallback(async () => {
    setError("");
    try {
      const page = await apiFetch<Page<LedgerEntry>>(
        `/api/v1/ledger${buildLedgerQuery(filters)}`,
      );
      setEntries(page.data);
      setCursor(page.next_cursor);
    } catch (cause) {
      setError(errorText(cause, "Could not load the ledger."));
    }
  }, [filters]);

  useFocusEffect(
    useCallback(() => {
      void reload();
      void load();
    }, [reload, load]),
  );

  const loadMore = async () => {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await apiFetch<Page<LedgerEntry>>(
        `/api/v1/ledger${buildLedgerQuery({ ...filters, cursor })}`,
      );
      setEntries((list) => [...(list ?? []), ...page.data]);
      setCursor(page.next_cursor);
    } catch (cause) {
      setError(errorText(cause, "Could not load more."));
    } finally {
      setLoadingMore(false);
    }
  };

  const accounts = useMemo(() => byId(refs?.accounts ?? []), [refs]);
  const categories = useMemo(() => byId(refs?.categories ?? []), [refs]);
  const hidden = refs?.settings.hide_balance;

  const open = useCallback((entry: LedgerEntry) => {
    if (entry.kind === "TRANSACTION" && !entry.read_only)
      router.push(`/wallet/transaction?id=${entry.id}`);
    else if (entry.kind === "GROUP_EXPENSE" && entry.expense_id)
      router.push(`/expenses/${entry.expense_id}`);
    else if (entry.group_id) router.push(`/groups/${entry.group_id}`);
  }, []);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([reload(), load()]);
    } finally {
      setRefreshing(false);
    }
  };

  // Rows are memoised so a page of 30 entries does not re-render on every keystroke.
  const renderItem = useCallback(
    ({ item }: { item: LedgerEntry }) => (
      <View style={s.rowWrap}>
        <EntryRow
          entry={item}
          accounts={accounts}
          categories={categories}
          accountId={accountId || undefined}
          hidden={hidden}
          onPress={
            item.kind === "TRANSACTION" && item.read_only
              ? undefined
              : () => open(item)
          }
        />
      </View>
    ),
    [accounts, categories, accountId, hidden, open],
  );

  const header = (
    <View style={s.header}>
      <PageTitle
        back
        eyebrow="WALLET"
        title="Ledger"
        description="Every transaction, group share and settlement in one list."
      />
      {refsError ? (
        <ErrorNotice message={refsError} retry={() => void reload()} />
      ) : null}
      {error ? <ErrorNotice message={error} retry={() => void load()} /> : null}
      <PeriodBar period={period} onPrevious={previous} onNext={next} />
      <ChipRow
        options={TYPES}
        value={type}
        onChange={setType}
        allowNone="All"
        testID="ledger-type"
      />
      {refs && refs.accounts.length > 1 ? (
        <ChipRow
          options={refs.accounts
            .filter((a) => !a.archived || a.id === accountId)
            .map((a) => ({ value: a.id, label: a.name, color: a.color }))}
          value={accountId}
          onChange={setAccountId}
          allowNone="All accounts"
          testID="ledger-account"
        />
      ) : null}
      <Field
        label="Search"
        testID="ledger-search"
        value={q}
        onChangeText={setQ}
        placeholder="Title or notes"
        returnKeyType="search"
      />
      <View style={s.capTop} />
    </View>
  );

  const footer = (
    <View style={s.capBottom}>
      {cursor ? (
        <Button
          label={loadingMore ? "Loading…" : "Load more"}
          secondary
          disabled={loadingMore}
          onPress={() => void loadMore()}
          testID="ledger-more"
        />
      ) : null}
      {entries?.length ? (
        <Text style={s.count}>
          {entries.length} {entries.length === 1 ? "entry" : "entries"} shown
        </Text>
      ) : null}
    </View>
  );

  return (
    <Screen scroll={false}>
      <FlatList
        data={entries ?? []}
        keyExtractor={(entry) => entry.id}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        ListEmptyComponent={
          <View style={s.rowWrap}>
            {!entries ? (
              <Loading />
            ) : (
              <Empty
                icon="profile"
                title="Nothing here"
                text="No entries match this month and filter."
              />
            )}
          </View>
        }
        onEndReached={() => void loadMore()}
        onEndReachedThreshold={0.4}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh()}
            tintColor={colors.teal}
            colors={[colors.teal]}
          />
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.list}
        testID="ledger-list"
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  header: { gap: 8 },
  list: { paddingBottom: 24 },
  rowWrap: {
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: colors.line,
  },
  capTop: {
    height: 10,
    marginTop: 4,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: colors.line,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  capBottom: {
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 12,
    gap: 8,
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: colors.line,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
  },
  count: {
    color: colors.muted,
    fontSize: 11,
    textAlign: "center",
    marginTop: 6,
  },
});

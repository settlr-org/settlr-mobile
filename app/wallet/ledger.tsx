import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { FlatList, RefreshControl, Text, View } from "react-native";
import { apiFetch } from "../../src/api";
import {
  Button,
  Chip,
  ChipRow,
  EmptyState,
  ErrorNotice,
  ErrorState,
  Header,
  Input,
  Screen,
  SkeletonRows,
  Stack,
  createStyles,
  radius,
  space,
  type,
  useTheme,
} from "../../src/ui";
import {
  LedgerEntry,
  LedgerType,
  Page,
  buildLedgerQuery,
  errorText,
} from "../../src/wallet";
import { byId, usePeriod, useWalletRefs } from "../../src/wallet/data";
import { ColorDot, EntryRow, PeriodBar } from "../../src/wallet/ui";

const TYPES: { value: LedgerType; label: string }[] = [
  { value: "EXPENSE", label: "Expenses" },
  { value: "INCOME", label: "Income" },
  { value: "TRANSFER", label: "Transfers" },
  { value: "SETTLEMENT", label: "Settlements" },
];

export default function Ledger() {
  const params = useLocalSearchParams<{ account?: string }>();
  const { colors } = useTheme();
  const s = useStyles();
  const { refs, error: refsError, reload } = useWalletRefs();
  const { period, previous, next } = usePeriod(
    refs?.settings.month_start_day ?? 1,
  );
  const [typeFilter, setTypeFilter] = useState<LedgerType | "">("");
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
      types: typeFilter ? [typeFilter] : undefined,
      accounts: accountId ? [accountId] : undefined,
      q,
      limit: 30,
    }),
    [period, typeFilter, accountId, q],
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

  const count = entries?.length ?? 0;
  // Rows are memoised so a page of 30 entries does not re-render on every keystroke.
  const renderItem = useCallback(
    ({ item, index }: { item: LedgerEntry; index: number }) => (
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
          last={index === count - 1}
        />
      </View>
    ),
    [accounts, categories, accountId, hidden, open, count, s],
  );

  const header = (
    <Stack gap={4}>
      <Header
        back
        eyebrow="WALLET"
        title="Ledger"
        description="Every transaction, group share and settlement in one list."
      />
      {refsError ? (
        <ErrorNotice message={refsError} retry={() => void reload()} />
      ) : null}
      {error && entries ? (
        <ErrorNotice message={error} retry={() => void load()} />
      ) : null}
      <PeriodBar period={period} onPrevious={previous} onNext={next} />
      <View testID="ledger-type">
        <ChipRow label="Type">
          <Chip
            label="All"
            selected={!typeFilter}
            onPress={() => setTypeFilter("")}
          />
          {TYPES.map((o) => (
            <Chip
              key={o.value}
              label={o.label}
              selected={typeFilter === o.value}
              onPress={() => setTypeFilter(o.value)}
              testID={`ledger-type-${o.value.toLowerCase()}`}
            />
          ))}
        </ChipRow>
      </View>
      {refs && refs.accounts.length > 1 ? (
        <View testID="ledger-account">
          <ChipRow label="Account">
            <Chip
              label="All accounts"
              selected={!accountId}
              onPress={() => setAccountId("")}
            />
            {refs.accounts
              .filter((a) => !a.archived || a.id === accountId)
              .map((a) => (
                <Chip
                  key={a.id}
                  label={a.name}
                  leading={<ColorDot color={a.color} />}
                  selected={accountId === a.id}
                  onPress={() => setAccountId(a.id)}
                  testID={`ledger-account-${a.id}`}
                />
              ))}
          </ChipRow>
        </View>
      ) : null}
      <Input
        label="Search"
        testID="ledger-search"
        value={q}
        onChangeText={setQ}
        placeholder="Title or notes"
        returnKeyType="search"
      />
      <View style={s.capTop} />
    </Stack>
  );

  const footer = (
    <Stack gap={2} style={s.capBottom}>
      {cursor ? (
        <Button
          label={loadingMore ? "Loading…" : "Load more"}
          loading={loadingMore}
          disabled={loadingMore}
          onPress={() => void loadMore()}
          testID="ledger-more"
        />
      ) : null}
      {entries?.length ? (
        <Text style={[type.meta, { color: colors.muted, textAlign: "center" }]}>
          {entries.length} {entries.length === 1 ? "entry" : "entries"} shown
        </Text>
      ) : null}
    </Stack>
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
            {!entries && !error ? (
              <SkeletonRows count={6} />
            ) : !entries && error ? (
              <ErrorState message={error} retry={() => void load()} />
            ) : (
              <EmptyState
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
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: space[6] }}
        testID="ledger-list"
      />
    </Screen>
  );
}

// The rows virtualise inside the FlatList, so the card around them is drawn
// in three parts: a top cap after the filters, a wrapper per row, a bottom cap.
const useStyles = createStyles((c) => ({
  rowWrap: {
    backgroundColor: c.surface,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: c.border,
  },
  capTop: {
    height: space[2],
    backgroundColor: c.surface,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: c.border,
    borderTopLeftRadius: radius.md,
    borderTopRightRadius: radius.md,
  },
  capBottom: {
    backgroundColor: c.surface,
    paddingHorizontal: space[4],
    paddingTop: space[2],
    paddingBottom: space[3],
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: c.border,
    borderBottomLeftRadius: radius.md,
    borderBottomRightRadius: radius.md,
  },
}));

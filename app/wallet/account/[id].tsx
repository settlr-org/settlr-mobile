import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { apiFetch } from "../../../src/api";
import { colors } from "../../../src/theme";
import {
  Button,
  Card,
  ConfirmAction,
  Empty,
  ErrorNotice,
  Field,
  Loading,
  PageTitle,
  Screen,
} from "../../../src/ui-legacy";
import {
  Account,
  AccountSummary,
  buildLedgerQuery,
  errorText,
  formatMoney,
  minorToInput,
  missingRatesText,
  parseAmount,
  toMinor,
  walletWrite,
  evaluateExpression,
} from "../../../src/wallet";
import {
  EntryRow,
  LinkText,
  PeriodBar,
  Section,
  Stat,
  byId,
  usePeriod,
  useWalletRefs,
} from "../../../src/wallet-ui-legacy";

export default function AccountDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { refs, error: refsError, reload } = useWalletRefs();
  const { period, previous, next } = usePeriod(
    refs?.settings.month_start_day ?? 1,
  );
  const [account, setAccount] = useState<Account>();
  const [summary, setSummary] = useState<AccountSummary>();
  const [error, setError] = useState("");
  const [adjusting, setAdjusting] = useState(false);
  const [balanceText, setBalanceText] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const [a, sum] = await Promise.all([
        apiFetch<Account>(`/api/v1/accounts/${id}`),
        apiFetch<AccountSummary>(
          `/api/v1/accounts/${id}/summary${buildLedgerQuery({ period, limit: 30 })}`,
        ),
      ]);
      setAccount(a);
      setSummary(sum);
    } catch (cause) {
      setError(errorText(cause, "Could not load the account."));
    }
  }, [id, period]);

  useFocusEffect(
    useCallback(() => {
      void reload();
      void load();
    }, [reload, load]),
  );

  const accounts = useMemo(() => byId(refs?.accounts ?? []), [refs]);
  const categories = useMemo(() => byId(refs?.categories ?? []), [refs]);
  const hidden = refs?.settings.hide_balance;

  const adjust = async () => {
    if (!account) return;
    const value = evaluateExpression(balanceText);
    if (value === null) {
      setError("Enter the new balance as a number.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await walletWrite(`/api/v1/accounts/${account.id}/adjust`, "POST", {
        balance: toMinor(value),
      });
      setAdjusting(false);
      await load();
    } catch (cause) {
      setError(errorText(cause, "Could not adjust the balance."));
    } finally {
      setBusy(false);
    }
  };

  const setArchived = async (archived: boolean) => {
    if (!account) return;
    setBusy(true);
    setError("");
    try {
      await walletWrite(`/api/v1/accounts/${account.id}`, "PATCH", {
        archived,
      });
      await load();
    } catch (cause) {
      setError(errorText(cause, "Could not update the account."));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!account) return;
    setBusy(true);
    try {
      await walletWrite(`/api/v1/accounts/${account.id}`, "DELETE");
      router.back();
    } catch (cause) {
      setError(errorText(cause, "Could not delete the account."));
      setBusy(false);
    }
  };

  if (!account && !error)
    return (
      <Screen>
        <Loading />
      </Screen>
    );

  return (
    <Screen>
      <PageTitle
        back
        eyebrow={account?.archived ? "ARCHIVED ACCOUNT" : "ACCOUNT"}
        title={account?.name || "Account"}
        description={
          account
            ? `${account.currency}${account.is_default ? " · Default" : ""}${
                account.include_in_balance ? "" : " · Not counted in total"
              }`
            : undefined
        }
        action={
          account ? (
            <Button
              label="Edit"
              secondary
              icon="edit"
              onPress={() =>
                router.push(`/wallet/account-edit?id=${account.id}`)
              }
              testID="account-edit"
            />
          ) : undefined
        }
      />
      {refsError ? (
        <ErrorNotice message={refsError} retry={() => void reload()} />
      ) : null}
      {error ? <ErrorNotice message={error} retry={() => void load()} /> : null}
      {account ? (
        <View style={s.stats}>
          <Stat
            label="Balance"
            value={formatMoney(account.balance, account.currency, { hidden })}
            tone={account.balance < 0 ? "coral" : "teal"}
            testID="account-balance"
          />
        </View>
      ) : null}
      <PeriodBar period={period} onPrevious={previous} onNext={next} />
      {summary ? (
        <View style={s.stats}>
          <Stat
            label="In"
            value={formatMoney(summary.inflow, summary.currency, { sign: "+" })}
            tone="teal"
          />
          <Stat
            label="Out"
            value={formatMoney(summary.outflow, summary.currency, {
              sign: "-",
            })}
          />
        </View>
      ) : null}
      {summary?.missing_rates?.length ? (
        <Text style={s.warning}>
          No exchange rate for {missingRatesText(summary.missing_rates)}.
        </Text>
      ) : null}
      {account ? (
        <View style={s.actions}>
          <View style={{ flex: 1 }}>
            <Button
              label="Add transaction"
              icon="plus"
              onPress={() =>
                router.push(`/wallet/transaction?account=${account.id}`)
              }
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              label="Set balance"
              secondary
              onPress={() => {
                setBalanceText(minorToInput(account.balance));
                setAdjusting((v) => !v);
              }}
              testID="account-adjust"
            />
          </View>
        </View>
      ) : null}
      {adjusting && account ? (
        <Card>
          <Text style={s.help}>
            Settlr records the difference as an adjustment so your history stays
            intact.
          </Text>
          <Field
            label={`New balance (${account.currency})`}
            testID="account-balance-input"
            value={balanceText}
            onChangeText={setBalanceText}
            keyboardType="numbers-and-punctuation"
          />
          {parseAmount(balanceText) !== null ||
          balanceText.trim() === "0" ? null : (
            <Text style={s.help}>
              Negative balances are allowed, e.g. -250.
            </Text>
          )}
          <Button
            label={busy ? "Saving…" : "Save balance"}
            disabled={busy}
            onPress={() => void adjust()}
            testID="account-adjust-submit"
          />
        </Card>
      ) : null}
      <Card>
        <Section
          title="This month"
          action={
            <LinkText
              label="Full ledger"
              onPress={() => router.push(`/wallet/ledger?account=${id}`)}
            />
          }
        >
          {!summary ? <Loading /> : null}
          {summary && !summary.entries.length ? (
            <Empty
              icon="profile"
              title="No activity"
              text="Nothing was booked to this account in this period."
            />
          ) : null}
          {summary?.entries.map((entry) => (
            <EntryRow
              key={entry.id}
              entry={entry}
              accounts={accounts}
              categories={categories}
              accountId={id}
              hidden={hidden}
              onPress={
                entry.kind === "TRANSACTION" && !entry.read_only
                  ? () => router.push(`/wallet/transaction?id=${entry.id}`)
                  : undefined
              }
            />
          ))}
        </Section>
      </Card>
      {account ? (
        <Card>
          <Section title="Manage">
            <Button
              label={account.archived ? "Restore account" : "Archive account"}
              secondary
              disabled={busy}
              onPress={() => void setArchived(!account.archived)}
              testID="account-archive"
            />
            <Text style={s.help}>
              Archived accounts keep their history but leave the overview.
            </Text>
            <ConfirmAction
              title="Delete account?"
              description={`“${account.name}” and every transaction booked to it will be removed. Archive it instead to keep the history.`}
              label="Delete account"
              danger
              onConfirm={remove}
            >
              {(open) => (
                <Button
                  label="Delete account"
                  danger
                  disabled={busy}
                  onPress={open}
                  testID="account-delete"
                />
              )}
            </ConfirmAction>
          </Section>
        </Card>
      ) : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  stats: { flexDirection: "row", gap: 8 },
  actions: { flexDirection: "row", gap: 8 },
  help: { color: colors.muted, fontSize: 11, lineHeight: 15 },
  warning: {
    color: colors.ink,
    fontSize: 11,
    backgroundColor: colors.goldSoft,
    padding: 10,
    borderRadius: 10,
  },
});

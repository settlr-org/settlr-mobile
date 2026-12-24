import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { apiFetch } from "../../../src/api";
import { useScreenData } from "../../../src/screenData";
import {
  Amount,
  Button,
  Card,
  ConfirmAction,
  EmptyState,
  ErrorNotice,
  ErrorState,
  FormActions,
  Header,
  Input,
  LinkText,
  Screen,
  Section,
  Sheet,
  Skeleton,
  SkeletonRows,
  Stack,
  Stat,
  useToast,
} from "../../../src/ui";
import {
  Account,
  AccountSummary,
  buildLedgerQuery,
  errorText,
  evaluateExpression,
  minorToInput,
  missingRatesText,
  parseAmount,
  toMinor,
  walletWrite,
} from "../../../src/wallet";
import { byId, usePeriod, useWalletRefs } from "../../../src/wallet/data";
import {
  EntryRow,
  Help,
  PeriodBar,
  WarningNotice,
} from "../../../src/wallet/ui";

export default function AccountDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const { refs, error: refsError, reload } = useWalletRefs();
  const { period, previous, next } = usePeriod(
    refs?.settings.month_start_day ?? 1,
  );
  const {
    data,
    loading,
    error,
    reload: load,
  } = useScreenData(
    async () => {
      const [account, summary] = await Promise.all([
        apiFetch<Account>(`/api/v1/accounts/${id}`),
        apiFetch<AccountSummary>(
          `/api/v1/accounts/${id}/summary${buildLedgerQuery({ period, limit: 30 })}`,
        ),
      ]);
      return { account, summary };
    },
    [id, period],
    "Could not load the account.",
  );
  const [actionError, setActionError] = useState("");
  const [adjusting, setAdjusting] = useState(false);
  const [balanceText, setBalanceText] = useState("");
  const [balanceError, setBalanceError] = useState("");
  const [busy, setBusy] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const account = data?.account;
  const summary = data?.summary;
  const accounts = useMemo(() => byId(refs?.accounts ?? []), [refs]);
  const categories = useMemo(() => byId(refs?.categories ?? []), [refs]);
  const hidden = refs?.settings.hide_balance;

  const refresh = async () => {
    await Promise.all([reload(), load()]);
  };

  const adjust = async () => {
    if (!account) return;
    const value = evaluateExpression(balanceText);
    if (value === null) {
      setBalanceError("Enter the new balance as a number.");
      return;
    }
    setBusy(true);
    setActionError("");
    try {
      await walletWrite(`/api/v1/accounts/${account.id}/adjust`, "POST", {
        balance: toMinor(value),
      });
      setAdjusting(false);
      toast({ message: "Balance updated." });
      await load();
    } catch (cause) {
      setActionError(errorText(cause, "Could not adjust the balance."));
    } finally {
      setBusy(false);
    }
  };

  const setArchived = async (archived: boolean) => {
    if (!account) return;
    setBusy(true);
    setActionError("");
    try {
      await walletWrite(`/api/v1/accounts/${account.id}`, "PATCH", {
        archived,
      });
      toast({ message: archived ? "Account archived." : "Account restored." });
      await load();
    } catch (cause) {
      setActionError(errorText(cause, "Could not update the account."));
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
      setActionError(errorText(cause, "Could not delete the account."));
      setBusy(false);
    }
  };

  return (
    <Screen onRefresh={refresh}>
      <Header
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
              icon="edit"
              size="sm"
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
      {error && data ? (
        <ErrorNotice message={error} retry={() => void load()} />
      ) : null}
      {actionError ? <ErrorNotice message={actionError} /> : null}
      {error && !data ? (
        <ErrorState
          message={error}
          retry={() => void load()}
          back={{ label: "Back to wallet", onPress: () => router.back() }}
        />
      ) : null}

      {loading ? (
        <Card tone="band" hero>
          <Stack gap={3}>
            <Skeleton width="30%" height={14} />
            <Skeleton width="60%" height={32} />
          </Stack>
        </Card>
      ) : account ? (
        <Card tone="band" hero>
          <Stat
            label="Balance"
            onBand
            value={
              <Amount
                minor={account.balance}
                currency={account.currency}
                sign="auto"
                size="display"
                onBand
                hidden={hidden}
                testID="account-balance"
              />
            }
          />
        </Card>
      ) : null}
      <PeriodBar period={period} onPrevious={previous} onNext={next} />
      {summary ? (
        <Card>
          <Stack row gap={4}>
            <Stat
              label="In"
              style={{ flex: 1 }}
              value={
                <Amount
                  minor={summary.inflow}
                  currency={summary.currency}
                  sign="always"
                  tone="in"
                  size="title"
                />
              }
            />
            <Stat
              label="Out"
              style={{ flex: 1 }}
              value={
                <Amount
                  minor={-Math.abs(summary.outflow)}
                  currency={summary.currency}
                  sign="auto"
                  size="title"
                />
              }
            />
          </Stack>
        </Card>
      ) : null}
      {summary?.missing_rates?.length ? (
        <WarningNotice>
          {`No exchange rate for ${missingRatesText(summary.missing_rates)}.`}
        </WarningNotice>
      ) : null}
      {account ? (
        <Stack row gap={2}>
          <Button
            label="Add transaction"
            icon="plus"
            variant="primary"
            onPress={() =>
              router.push(`/wallet/transaction?account=${account.id}`)
            }
            style={{ flex: 1 }}
          />
          <Button
            label="Set balance"
            onPress={() => {
              setBalanceText(minorToInput(account.balance));
              setBalanceError("");
              setAdjusting(true);
            }}
            testID="account-adjust"
            style={{ flex: 1 }}
          />
        </Stack>
      ) : null}

      <Section
        title="This month"
        action={
          <LinkText
            label="Full ledger"
            onPress={() => router.push(`/wallet/ledger?account=${id}`)}
          />
        }
      >
        <Card flush>
          {!summary && loading ? <SkeletonRows count={4} /> : null}
          {summary && !summary.entries.length ? (
            <EmptyState
              icon="profile"
              title="No activity"
              text="Nothing was booked to this account in this period."
            />
          ) : null}
          {summary?.entries.map((entry, i) => (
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
              last={i === summary.entries.length - 1}
            />
          ))}
        </Card>
      </Section>

      {account ? (
        <Section title="Manage">
          <Card>
            <Stack gap={3}>
              <Button
                label={account.archived ? "Restore account" : "Archive account"}
                disabled={busy}
                onPress={() => void setArchived(!account.archived)}
                testID="account-archive"
              />
              <Help>
                Archived accounts keep their history but leave the overview.
              </Help>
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
                    variant="danger"
                    disabled={busy}
                    onPress={open}
                    testID="account-delete"
                  />
                )}
              </ConfirmAction>
            </Stack>
          </Card>
        </Section>
      ) : null}

      {account ? (
        <Sheet
          visible={adjusting}
          title="Set balance"
          description="Settlr records the difference as an adjustment so your history stays intact."
          onClose={() => !busy && setAdjusting(false)}
          testID="account-adjust-sheet"
          footer={
            <FormActions
              onCancel={() => setAdjusting(false)}
              primary={
                <Button
                  label={busy ? "Saving…" : "Save balance"}
                  variant="primary"
                  loading={busy}
                  onPress={() => void adjust()}
                  testID="account-adjust-submit"
                />
              }
            />
          }
        >
          <Input
            label={`New balance (${account.currency})`}
            testID="account-balance-input"
            value={balanceText}
            onChangeText={(v) => {
              setBalanceText(v);
              if (balanceError) setBalanceError("");
            }}
            keyboardType="numbers-and-punctuation"
            autoFocus
            error={balanceError}
            hint={
              parseAmount(balanceText) !== null || balanceText.trim() === "0"
                ? undefined
                : "Negative balances are allowed, e.g. -250."
            }
          />
        </Sheet>
      ) : null}
    </Screen>
  );
}

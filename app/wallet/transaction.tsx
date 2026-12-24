import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { apiFetch } from "../../src/api";
import { colors } from "../../src/theme";
import {
  Button,
  Card,
  ConfirmAction,
  ErrorNotice,
  Field,
  FormActions,
  Loading,
  PageTitle,
  Screen,
} from "../../src/ui-legacy";
import {
  Transaction,
  TxnType,
  dateInput,
  dateToInstant,
  errorText,
  formatMoney,
  isDateInput,
  minorToInput,
  parseAmount,
  walletWrite,
} from "../../src/wallet";
import {
  Chip,
  ChipRow,
  Label,
  Segment,
  useWalletRefs,
} from "../../src/wallet-ui-legacy";

const TYPES: { value: TxnType; label: string }[] = [
  { value: "EXPENSE", label: "Expense" },
  { value: "INCOME", label: "Income" },
  { value: "TRANSFER", label: "Transfer" },
];

export default function TransactionEditor() {
  const params = useLocalSearchParams<{
    id?: string;
    type?: string;
    account?: string;
  }>();
  const id = params.id || "";
  const { refs, error: refsError, reload } = useWalletRefs();
  const [original, setOriginal] = useState<Transaction>();
  const [type, setType] = useState<TxnType>(
    params.type === "INCOME" || params.type === "TRANSFER"
      ? params.type
      : "EXPENSE",
  );
  const [amountText, setAmountText] = useState("");
  const [accountId, setAccountId] = useState(params.account || "");
  const [toAccountId, setToAccountId] = useState("");
  const [toAmountText, setToAmountText] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(dateInput(new Date()));
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(Boolean(id));

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    apiFetch<Transaction>(`/api/v1/transactions/${id}`)
      .then((t) => {
        if (cancelled) return;
        setOriginal(t);
        setType(t.type);
        setAmountText(minorToInput(t.amount));
        setAccountId(t.account_id || "");
        setToAccountId(t.to_account_id || "");
        setToAmountText(t.to_amount ? minorToInput(t.to_amount) : "");
        setCategoryId(t.category_id || "");
        setTitle(t.title || "");
        setDescription(t.description || "");
        if (t.occurred_at) setDate(dateInput(new Date(t.occurred_at)));
        setTagIds((t.tags ?? []).map((tag) => tag.id));
      })
      .catch((cause) =>
        setError(errorText(cause, "Could not load the transaction.")),
      )
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [id]);

  const accounts = useMemo(
    () => (refs?.accounts ?? []).filter((a) => !a.archived),
    [refs],
  );
  useEffect(() => {
    if (!accountId && accounts.length) {
      const preferred = accounts.find((a) => a.is_default) || accounts[0];
      setAccountId(preferred.id);
    }
  }, [accounts, accountId]);

  const account = accounts.find((a) => a.id === accountId);
  const toAccount = accounts.find((a) => a.id === toAccountId);
  const crossCurrency =
    type === "TRANSFER" &&
    !!account &&
    !!toAccount &&
    account.currency !== toAccount.currency;
  const amountMinor = parseAmount(amountText);

  const save = async () => {
    if (busy) return;
    if (!amountMinor) {
      setError("Enter an amount greater than zero.");
      return;
    }
    if (!account) {
      setError("Choose an account.");
      return;
    }
    if (!isDateInput(date)) {
      setError("Enter the date as YYYY-MM-DD.");
      return;
    }
    let toAmount: number | null = null;
    if (type === "TRANSFER") {
      if (!toAccount || toAccount.id === account.id) {
        setError("Choose a different account to transfer to.");
        return;
      }
      if (crossCurrency) {
        toAmount = parseAmount(toAmountText);
        if (!toAmount) {
          setError(`Enter the amount received in ${toAccount.currency}.`);
          return;
        }
      }
    }
    const body = {
      type,
      account_id: account.id,
      amount: amountMinor,
      currency: account.currency,
      to_account_id: type === "TRANSFER" ? toAccount!.id : null,
      to_amount: toAmount,
      category_id: type === "TRANSFER" ? null : categoryId || null,
      title: title.trim(),
      description: description.trim(),
      tag_ids: tagIds,
      occurred_at: dateToInstant(date),
    };
    setBusy(true);
    setError("");
    try {
      await walletWrite(
        id ? `/api/v1/transactions/${id}` : "/api/v1/transactions",
        id ? "PATCH" : "POST",
        body,
      );
      router.back();
    } catch (cause) {
      setError(errorText(cause, "Could not save the transaction."));
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await walletWrite(`/api/v1/transactions/${id}`, "DELETE");
      router.back();
    } catch (cause) {
      setError(errorText(cause, "Could not delete the transaction."));
      setBusy(false);
    }
  };

  const duplicate = async () => {
    setBusy(true);
    try {
      await walletWrite(`/api/v1/transactions/${id}/duplicate`, "POST");
      router.back();
    } catch (cause) {
      setError(errorText(cause, "Could not duplicate the transaction."));
      setBusy(false);
    }
  };

  const toggleTag = (tagId: string) =>
    setTagIds((ids) =>
      ids.includes(tagId) ? ids.filter((i) => i !== tagId) : [...ids, tagId],
    );

  if (loading || (!refs && !refsError))
    return (
      <Screen>
        <Loading />
      </Screen>
    );

  const categories = (refs?.categories ?? []).map((c) => ({
    value: c.id,
    label: c.name,
    color: c.color,
  }));

  return (
    <Screen
      footer={
        <FormActions
          error={error}
          onCancel={() => router.back()}
          primary={
            <Button
              label={
                busy ? "Saving…" : id ? "Save changes" : "Save transaction"
              }
              disabled={busy || !accounts.length}
              onPress={() => void save()}
              testID="txn-submit"
            />
          }
        />
      }
    >
      <PageTitle
        back
        eyebrow="WALLET"
        title={id ? "Edit transaction" : "New transaction"}
        description={
          id && original?.occurred_at
            ? `Recorded ${original.occurred_at.slice(0, 10)}`
            : "Money in, money out or a move between accounts."
        }
      />
      {refsError ? (
        <ErrorNotice message={refsError} retry={() => void reload()} />
      ) : null}
      {!accounts.length && refs ? (
        <ErrorNotice
          message="Create an account first so the transaction has somewhere to live."
          retry={() => router.replace("/wallet/account-edit")}
        />
      ) : null}
      <Card>
        <Segment
          options={TYPES}
          value={type}
          onChange={(value) => {
            setType(value);
            if (value === "TRANSFER") setCategoryId("");
          }}
          testID="txn-type"
        />
        <Field
          label={`Amount${account ? ` (${account.currency})` : ""}`}
          testID="txn-amount"
          value={amountText}
          onChangeText={setAmountText}
          keyboardType="decimal-pad"
          placeholder="0.00"
          autoFocus={!id}
        />
        {amountMinor && account ? (
          <Text style={s.preview}>
            {formatMoney(amountMinor, account.currency)}
          </Text>
        ) : null}
        <Label>{type === "TRANSFER" ? "From account" : "Account"}</Label>
        <ChipRow
          options={accounts.map((a) => ({
            value: a.id,
            label: `${a.name} · ${a.currency}`,
            color: a.color,
          }))}
          value={accountId}
          onChange={setAccountId}
          testID="txn-account"
        />
        {type === "TRANSFER" ? (
          <>
            <Label>To account</Label>
            <ChipRow
              options={accounts
                .filter((a) => a.id !== accountId)
                .map((a) => ({
                  value: a.id,
                  label: `${a.name} · ${a.currency}`,
                  color: a.color,
                }))}
              value={toAccountId}
              onChange={setToAccountId}
              testID="txn-to-account"
            />
            {crossCurrency ? (
              <Field
                label={`Amount received (${toAccount!.currency})`}
                testID="txn-to-amount"
                value={toAmountText}
                onChangeText={setToAmountText}
                keyboardType="decimal-pad"
                placeholder="0.00"
              />
            ) : null}
          </>
        ) : (
          <>
            <Label>Category</Label>
            <ChipRow
              options={categories}
              value={categoryId}
              onChange={setCategoryId}
              allowNone="None"
              testID="txn-category"
            />
          </>
        )}
        <Field
          label="Title"
          testID="txn-title"
          value={title}
          onChangeText={setTitle}
          placeholder={
            type === "INCOME"
              ? "Salary, refund…"
              : type === "TRANSFER"
                ? "Top-up, savings…"
                : "Groceries, rent…"
          }
          maxLength={120}
        />
        <Field
          label="Date"
          testID="txn-date"
          value={date}
          onChangeText={setDate}
          placeholder="YYYY-MM-DD"
          autoCapitalize="none"
        />
        <Field
          label="Notes"
          testID="txn-notes"
          value={description}
          onChangeText={setDescription}
          placeholder="Optional"
          multiline
        />
        {refs?.tags.length ? (
          <>
            <Label>Tags</Label>
            <View style={s.tags}>
              {refs.tags.map((tag) => (
                <Chip
                  key={tag.id}
                  label={tag.name}
                  color={tag.color}
                  active={tagIds.includes(tag.id)}
                  onPress={() => toggleTag(tag.id)}
                />
              ))}
            </View>
          </>
        ) : null}
      </Card>
      {id ? (
        <Card>
          <View style={s.actions}>
            <View style={{ flex: 1 }}>
              <Button
                label="Duplicate"
                secondary
                icon="copy"
                disabled={busy}
                onPress={() => void duplicate()}
              />
            </View>
            <View style={{ flex: 1 }}>
              <ConfirmAction
                title="Delete transaction?"
                description="The account balance will change accordingly. This cannot be undone."
                label="Delete"
                danger
                onConfirm={remove}
              >
                {(open) => (
                  <Button
                    label="Delete"
                    danger
                    disabled={busy}
                    onPress={open}
                    testID="txn-delete"
                  />
                )}
              </ConfirmAction>
            </View>
          </View>
        </Card>
      ) : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  preview: { color: colors.muted, fontSize: 11, marginTop: -4 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  actions: { flexDirection: "row", gap: 8 },
});

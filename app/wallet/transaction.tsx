import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { apiFetch } from "../../src/api";
import {
  AmountInput,
  Button,
  Card,
  Chip,
  ChipRow,
  ConfirmAction,
  ErrorNotice,
  Field,
  FormActions,
  Header,
  Input,
  PickerField,
  Screen,
  Segmented,
  SkeletonRows,
  Stack,
} from "../../src/ui";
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
import { useWalletRefs } from "../../src/wallet/data";
import { ColorDot, OptionSheet } from "../../src/wallet/ui";

const TYPES: { value: TxnType; label: string; testID: string }[] = [
  { value: "EXPENSE", label: "Expense", testID: "txn-type-expense" },
  { value: "INCOME", label: "Income", testID: "txn-type-income" },
  { value: "TRANSFER", label: "Transfer", testID: "txn-type-transfer" },
];

type Errors = {
  amount?: string;
  account?: string;
  toAccount?: string;
  toAmount?: string;
  date?: string;
};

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
  const [fieldErrors, setFieldErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(Boolean(id));
  const [categoryOpen, setCategoryOpen] = useState(false);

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

  const fail = (field: keyof Errors, message: string) =>
    setFieldErrors({ [field]: message });

  const save = async () => {
    if (busy) return;
    setFieldErrors({});
    if (!amountMinor) {
      fail("amount", "Enter an amount greater than zero.");
      return;
    }
    if (!account) {
      fail("account", "Choose an account.");
      return;
    }
    if (!isDateInput(date)) {
      fail("date", "Enter the date as YYYY-MM-DD.");
      return;
    }
    let toAmount: number | null = null;
    if (type === "TRANSFER") {
      if (!toAccount || toAccount.id === account.id) {
        fail("toAccount", "Choose a different account to transfer to.");
        return;
      }
      if (crossCurrency) {
        toAmount = parseAmount(toAmountText);
        if (!toAmount) {
          fail(
            "toAmount",
            `Enter the amount received in ${toAccount.currency}.`,
          );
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

  const header = (
    <Header
      back
      eyebrow="WALLET"
      title={id ? "Edit transaction" : "New transaction"}
      description={
        id && original?.occurred_at
          ? `Recorded ${original.occurred_at.slice(0, 10)}`
          : "Money in, money out or a move between accounts."
      }
    />
  );

  if (loading || (!refs && !refsError))
    return (
      <Screen>
        {header}
        <Card flush>
          <SkeletonRows count={5} />
        </Card>
      </Screen>
    );

  const categories = (refs?.categories ?? []).map((c) => ({
    value: c.id,
    label: c.name,
    color: c.color,
  }));
  const category = refs?.categories.find((c) => c.id === categoryId);
  const accountChips = (
    list: typeof accounts,
    value: string,
    onChange: (id: string) => void,
    testID: string,
  ) => (
    <View testID={testID}>
      <ChipRow label={testID}>
        {list.map((a) => (
          <Chip
            key={a.id}
            label={`${a.name} · ${a.currency}`}
            leading={<ColorDot color={a.color} />}
            selected={value === a.id}
            onPress={() => onChange(a.id)}
            testID={`${testID}-${a.id}`}
          />
        ))}
      </ChipRow>
    </View>
  );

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
              variant="primary"
              loading={busy}
              disabled={busy || !accounts.length}
              onPress={() => void save()}
              testID="txn-submit"
            />
          }
        />
      }
    >
      {header}
      {refsError ? (
        <ErrorNotice message={refsError} retry={() => void reload()} />
      ) : null}
      {!accounts.length && refs ? (
        <ErrorNotice
          message="Create an account first so the transaction has somewhere to live."
          retryLabel="New account"
          retry={() => router.replace("/wallet/account-edit")}
        />
      ) : null}
      <Card>
        <Stack gap={4}>
          <AmountInput
            label="Amount"
            currency={account?.currency ?? "NPR"}
            testID="txn-amount"
            value={amountText}
            onChangeText={setAmountText}
            autoFocus={!id}
            error={fieldErrors.amount}
            hint={
              amountMinor && account
                ? formatMoney(amountMinor, account.currency)
                : undefined
            }
          />
          <Segmented
            options={TYPES}
            value={type}
            onChange={(value) => {
              setType(value);
              if (value === "TRANSFER") setCategoryId("");
            }}
            label="Type"
            testID="txn-type"
          />
          <Field
            label={type === "TRANSFER" ? "From account" : "Account"}
            error={fieldErrors.account}
          >
            {accountChips(accounts, accountId, setAccountId, "txn-account")}
          </Field>
          {type === "TRANSFER" ? (
            <>
              <Field label="To account" error={fieldErrors.toAccount}>
                {accountChips(
                  accounts.filter((a) => a.id !== accountId),
                  toAccountId,
                  setToAccountId,
                  "txn-to-account",
                )}
              </Field>
              {crossCurrency ? (
                <AmountInput
                  label="Amount received"
                  currency={toAccount!.currency}
                  testID="txn-to-amount"
                  value={toAmountText}
                  onChangeText={setToAmountText}
                  error={fieldErrors.toAmount}
                />
              ) : null}
            </>
          ) : (
            <PickerField
              label="Category"
              value={category?.name}
              placeholder="None"
              optional
              onPress={() => setCategoryOpen(true)}
              testID="txn-category"
            />
          )}
          <Input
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
          <Input
            label="Date"
            testID="txn-date"
            value={date}
            onChangeText={setDate}
            placeholder="YYYY-MM-DD"
            autoCapitalize="none"
            error={fieldErrors.date}
          />
          <Input
            label="Notes"
            testID="txn-notes"
            value={description}
            onChangeText={setDescription}
            placeholder="Optional"
            multiline
            optional
          />
          {refs?.tags.length ? (
            <Field label="Tags" optional>
              <ChipRow wrap label="Tags">
                {refs.tags.map((tag) => (
                  <Chip
                    key={tag.id}
                    label={tag.name}
                    leading={<ColorDot color={tag.color} />}
                    selected={tagIds.includes(tag.id)}
                    onPress={() => toggleTag(tag.id)}
                  />
                ))}
              </ChipRow>
            </Field>
          ) : null}
        </Stack>
      </Card>
      {id ? (
        <Card>
          <Stack row gap={2}>
            <Button
              label="Duplicate"
              icon="copy"
              disabled={busy}
              onPress={() => void duplicate()}
              style={{ flex: 1 }}
            />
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
                  variant="danger"
                  disabled={busy}
                  onPress={open}
                  testID="txn-delete"
                  style={{ flex: 1 }}
                />
              )}
            </ConfirmAction>
          </Stack>
        </Card>
      ) : null}
      <OptionSheet
        visible={categoryOpen}
        title="Category"
        options={categories}
        value={categoryId}
        onChange={setCategoryId}
        onClose={() => setCategoryOpen(false)}
        allowNone="None"
        testID="txn-category-sheet"
      />
    </Screen>
  );
}

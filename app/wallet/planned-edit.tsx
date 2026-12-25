import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "../../src/api";
import {
  AmountInput,
  Button,
  Card,
  ConfirmAction,
  ErrorNotice,
  Field,
  FieldRow,
  FormActions,
  Header,
  Input,
  PickerField,
  Screen,
  Segmented,
  SkeletonRows,
  Stack,
  Switch,
} from "../../src/ui";
import {
  INTERVAL_UNITS,
  IntervalUnit,
  PlannedPayment,
  TxnType,
  dateInput,
  errorText,
  minorToInput,
  parseAmount,
  scheduleFields,
  walletWrite,
} from "../../src/wallet";
import { useWalletRefs } from "../../src/wallet/data";
import { OptionSheet } from "../../src/wallet/ui";

const TYPES: { value: TxnType; label: string; testID: string }[] = [
  { value: "EXPENSE", label: "Expense", testID: "plan-type-expense" },
  { value: "INCOME", label: "Income", testID: "plan-type-income" },
  { value: "TRANSFER", label: "Transfer", testID: "plan-type-transfer" },
];

const UNIT_LABEL: Record<IntervalUnit, string> = {
  DAY: "days",
  WEEK: "weeks",
  MONTH: "months",
  YEAR: "years",
};

type Errors = {
  title?: string;
  amount?: string;
  account?: string;
  toAccount?: string;
  toAmount?: string;
  schedule?: string;
};

export default function PlannedEdit() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { refs, error: refsError, reload } = useWalletRefs();
  const [type, setType] = useState<TxnType>("EXPENSE");
  const [amount, setAmount] = useState("");
  const [accountId, setAccountId] = useState("");
  const [toAccountId, setToAccountId] = useState("");
  const [toAmount, setToAmount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [start, setStart] = useState(dateInput(new Date()));
  const [oneTime, setOneTime] = useState(false);
  const [n, setN] = useState("1");
  const [unit, setUnit] = useState<IntervalUnit>("MONTH");
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(Boolean(id));
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Errors>({});
  const [chooser, setChooser] = useState<
    "account" | "toAccount" | "category" | null
  >(null);

  useEffect(() => {
    if (!id) return;
    apiFetch<PlannedPayment>(`/api/v1/planned/${id}`)
      .then((p) => {
        setType(p.type);
        setAmount(minorToInput(p.amount));
        setAccountId(p.account_id || "");
        setToAccountId(p.to_account_id || "");
        setToAmount(p.to_amount ? minorToInput(p.to_amount) : "");
        setCategoryId(p.category_id || "");
        setTitle(p.title);
        setDescription(p.description || "");
        setStart(p.start_at.slice(0, 10));
        setOneTime(p.one_time);
        setN(String(p.interval_n ?? 1));
        setUnit(p.interval_unit ?? "MONTH");
        setActive(p.active);
      })
      .catch((cause) => setError(errorText(cause, "Could not load the plan.")))
      .finally(() => setLoading(false));
  }, [id]);

  const accounts = useMemo(
    () => (refs?.accounts ?? []).filter((a) => !a.archived),
    [refs],
  );
  useEffect(() => {
    if (!accountId && accounts.length)
      setAccountId((accounts.find((a) => a.is_default) || accounts[0]).id);
  }, [accounts, accountId]);
  const account = accounts.find((a) => a.id === accountId);
  const toAccount = accounts.find((a) => a.id === toAccountId);
  const category = refs?.categories.find((c) => c.id === categoryId);
  const crossCurrency =
    type === "TRANSFER" &&
    !!account &&
    !!toAccount &&
    account.currency !== toAccount.currency;

  const fail = (field: keyof Errors, message: string) =>
    setFieldErrors({ [field]: message });

  const save = async () => {
    if (busy) return;
    setFieldErrors({});
    const minor = parseAmount(amount);
    if (!title.trim()) {
      fail("title", "Give the plan a title, like “Rent”.");
      return;
    }
    if (!minor) {
      fail("amount", "Enter an amount greater than zero.");
      return;
    }
    if (!account) {
      fail("account", "Choose an account.");
      return;
    }
    let to: number | null = null;
    if (type === "TRANSFER") {
      if (!toAccount || toAccount.id === account.id) {
        fail("toAccount", "Choose a different account to transfer to.");
        return;
      }
      if (crossCurrency) {
        to = parseAmount(toAmount);
        if (!to) {
          fail(
            "toAmount",
            `Enter the amount received in ${toAccount.currency}.`,
          );
          return;
        }
      }
    }
    const schedule = scheduleFields({ oneTime, n, unit, start });
    if (!schedule.ok) {
      fail("schedule", schedule.error);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await walletWrite(
        id ? `/api/v1/planned/${id}` : "/api/v1/planned",
        id ? "PATCH" : "POST",
        {
          type,
          account_id: account.id,
          to_account_id: type === "TRANSFER" ? toAccount!.id : null,
          amount: minor,
          to_amount: to,
          currency: account.currency,
          category_id: type === "TRANSFER" ? null : categoryId || null,
          title: title.trim(),
          description: description.trim(),
          active,
          ...schedule.value,
        },
      );
      router.back();
    } catch (cause) {
      setError(errorText(cause, "Could not save the plan."));
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await walletWrite(`/api/v1/planned/${id}`, "DELETE");
      router.back();
    } catch (cause) {
      setError(errorText(cause, "Could not delete the plan."));
      setBusy(false);
    }
  };

  const header = (
    <Header
      back
      eyebrow="WALLET"
      title={id ? "Edit plan" : "New planned payment"}
      description="Settlr reminds you when it is due; paying it books the transaction."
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

  const accountOptions = (list: typeof accounts) =>
    list.map((a) => ({
      value: a.id,
      label: a.name,
      meta: a.currency,
      color: a.color,
    }));

  return (
    <Screen
      footer={
        <FormActions
          error={error}
          onCancel={() => router.back()}
          primary={
            <Button
              label={busy ? "Saving…" : id ? "Save changes" : "Create plan"}
              variant="primary"
              loading={busy}
              disabled={busy || !accounts.length}
              onPress={() => void save()}
              testID="plan-submit"
            />
          }
        />
      }
    >
      {header}
      {refsError ? (
        <ErrorNotice message={refsError} retry={() => void reload()} />
      ) : null}
      <Card>
        <Stack gap={4}>
          <AmountInput
            label="Amount"
            currency={account?.currency ?? "NPR"}
            testID="plan-amount"
            value={amount}
            onChangeText={setAmount}
            autoFocus={!id}
            error={fieldErrors.amount}
          />
          <Segmented
            options={TYPES}
            value={type}
            onChange={setType}
            label="Type"
            testID="plan-type"
          />
          <Input
            label="Title"
            testID="plan-title"
            value={title}
            onChangeText={setTitle}
            placeholder={type === "INCOME" ? "Salary" : "Rent"}
            maxLength={120}
            error={fieldErrors.title}
          />
          <PickerField
            label={type === "TRANSFER" ? "From account" : "Account"}
            value={
              account ? `${account.name} · ${account.currency}` : undefined
            }
            onPress={() => setChooser("account")}
            error={fieldErrors.account}
            testID="plan-account"
          />
          {type === "TRANSFER" ? (
            <>
              <PickerField
                label="To account"
                value={
                  toAccount
                    ? `${toAccount.name} · ${toAccount.currency}`
                    : undefined
                }
                onPress={() => setChooser("toAccount")}
                error={fieldErrors.toAccount}
                testID="plan-to-account"
              />
              {crossCurrency ? (
                <AmountInput
                  label="Amount received"
                  currency={toAccount!.currency}
                  testID="plan-to-amount"
                  value={toAmount}
                  onChangeText={setToAmount}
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
              onPress={() => setChooser("category")}
              testID="plan-category"
            />
          )}
          <Input
            label={oneTime ? "Due date" : "First due date"}
            testID="plan-start"
            value={start}
            onChangeText={setStart}
            placeholder="YYYY-MM-DD"
            autoCapitalize="none"
            error={fieldErrors.schedule}
          />
          <Switch
            label="Repeats"
            description="Turn off for a single upcoming payment."
            value={!oneTime}
            onChange={(v) => setOneTime(!v)}
            testID="plan-repeats"
          />
          {!oneTime ? (
            <FieldRow>
              <Input
                label="Every"
                testID="plan-interval"
                value={n}
                onChangeText={setN}
                keyboardType="number-pad"
              />
              <Field label="Unit">
                <Segmented
                  options={INTERVAL_UNITS.map((u) => ({
                    value: u,
                    label: UNIT_LABEL[u],
                  }))}
                  value={unit}
                  onChange={setUnit}
                  label="Unit"
                  testID="plan-unit"
                />
              </Field>
            </FieldRow>
          ) : null}
          <Input
            label="Notes"
            testID="plan-notes"
            value={description}
            onChangeText={setDescription}
            placeholder="Optional"
            multiline
            optional
          />
          {id ? (
            <Switch
              label="Active"
              description="Paused plans stop generating due payments."
              value={active}
              onChange={setActive}
              testID="plan-active"
            />
          ) : null}
        </Stack>
      </Card>
      {id ? (
        <Card>
          <ConfirmAction
            title="Delete plan?"
            description="Payments already booked stay in the ledger."
            label="Delete plan"
            danger
            onConfirm={remove}
          >
            {(open) => (
              <Button
                label="Delete plan"
                variant="danger"
                disabled={busy}
                onPress={open}
                testID="plan-delete"
              />
            )}
          </ConfirmAction>
        </Card>
      ) : null}
      <OptionSheet
        visible={chooser === "account"}
        title={type === "TRANSFER" ? "From account" : "Account"}
        options={accountOptions(accounts)}
        value={accountId}
        onChange={(v) => v && setAccountId(v)}
        onClose={() => setChooser(null)}
        testID="plan-account-sheet"
      />
      <OptionSheet
        visible={chooser === "toAccount"}
        title="To account"
        options={accountOptions(accounts.filter((a) => a.id !== accountId))}
        value={toAccountId}
        onChange={(v) => v && setToAccountId(v)}
        onClose={() => setChooser(null)}
        testID="plan-to-account-sheet"
      />
      <OptionSheet
        visible={chooser === "category"}
        title="Category"
        options={(refs?.categories ?? []).map((c) => ({
          value: c.id,
          label: c.name,
          color: c.color,
        }))}
        value={categoryId}
        onChange={setCategoryId}
        onClose={() => setChooser(null)}
        allowNone="None"
        testID="plan-category-sheet"
      />
    </Screen>
  );
}

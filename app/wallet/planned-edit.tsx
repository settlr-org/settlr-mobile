import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, Switch, Text, View } from "react-native";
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
import { ChipRow, Label, Segment, useWalletRefs } from "../../src/wallet-ui-legacy";

const TYPES: { value: TxnType; label: string }[] = [
  { value: "EXPENSE", label: "Expense" },
  { value: "INCOME", label: "Income" },
  { value: "TRANSFER", label: "Transfer" },
];

const UNIT_LABEL: Record<IntervalUnit, string> = {
  DAY: "days",
  WEEK: "weeks",
  MONTH: "months",
  YEAR: "years",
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
  const crossCurrency =
    type === "TRANSFER" &&
    !!account &&
    !!toAccount &&
    account.currency !== toAccount.currency;

  const save = async () => {
    if (busy) return;
    const minor = parseAmount(amount);
    if (!title.trim()) {
      setError("Give the plan a title, like “Rent”.");
      return;
    }
    if (!minor) {
      setError("Enter an amount greater than zero.");
      return;
    }
    if (!account) {
      setError("Choose an account.");
      return;
    }
    let to: number | null = null;
    if (type === "TRANSFER") {
      if (!toAccount || toAccount.id === account.id) {
        setError("Choose a different account to transfer to.");
        return;
      }
      if (crossCurrency) {
        to = parseAmount(toAmount);
        if (!to) {
          setError(`Enter the amount received in ${toAccount.currency}.`);
          return;
        }
      }
    }
    const schedule = scheduleFields({ oneTime, n, unit, start });
    if (!schedule.ok) {
      setError(schedule.error);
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

  if (loading || (!refs && !refsError))
    return (
      <Screen>
        <Loading />
      </Screen>
    );

  return (
    <Screen
      footer={
        <FormActions
          error={error}
          onCancel={() => router.back()}
          primary={
            <Button
              label={busy ? "Saving…" : id ? "Save changes" : "Create plan"}
              disabled={busy || !accounts.length}
              onPress={() => void save()}
              testID="plan-submit"
            />
          }
        />
      }
    >
      <PageTitle
        back
        eyebrow="WALLET"
        title={id ? "Edit plan" : "New planned payment"}
        description="Settlr reminds you when it is due; paying it books the transaction."
      />
      {refsError ? (
        <ErrorNotice message={refsError} retry={() => void reload()} />
      ) : null}
      <Card>
        <Segment
          options={TYPES}
          value={type}
          onChange={setType}
          testID="plan-type"
        />
        <Field
          label="Title"
          testID="plan-title"
          value={title}
          onChangeText={setTitle}
          placeholder={type === "INCOME" ? "Salary" : "Rent"}
          maxLength={120}
          autoFocus={!id}
        />
        <Field
          label={`Amount${account ? ` (${account.currency})` : ""}`}
          testID="plan-amount"
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          placeholder="0.00"
        />
        <Label>{type === "TRANSFER" ? "From account" : "Account"}</Label>
        <ChipRow
          options={accounts.map((a) => ({
            value: a.id,
            label: `${a.name} · ${a.currency}`,
            color: a.color,
          }))}
          value={accountId}
          onChange={setAccountId}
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
            />
            {crossCurrency ? (
              <Field
                label={`Amount received (${toAccount!.currency})`}
                value={toAmount}
                onChangeText={setToAmount}
                keyboardType="decimal-pad"
              />
            ) : null}
          </>
        ) : (
          <>
            <Label>Category</Label>
            <ChipRow
              options={(refs?.categories ?? []).map((c) => ({
                value: c.id,
                label: c.name,
                color: c.color,
              }))}
              value={categoryId}
              onChange={setCategoryId}
              allowNone="None"
            />
          </>
        )}
        <Field
          label={oneTime ? "Due date" : "First due date"}
          testID="plan-start"
          value={start}
          onChangeText={setStart}
          placeholder="YYYY-MM-DD"
          autoCapitalize="none"
        />
        <View style={s.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.switchLabel}>Repeats</Text>
            <Text style={s.help}>Turn off for a single upcoming payment.</Text>
          </View>
          <Switch
            value={!oneTime}
            onValueChange={(v) => setOneTime(!v)}
            trackColor={{ true: colors.teal, false: colors.line }}
            testID="plan-repeats"
          />
        </View>
        {!oneTime ? (
          <View style={s.cadence}>
            <View style={{ width: 90 }}>
              <Field
                label="Every"
                testID="plan-interval"
                value={n}
                onChangeText={setN}
                keyboardType="number-pad"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Label>Unit</Label>
              <Segment
                options={INTERVAL_UNITS.map((u) => ({
                  value: u,
                  label: UNIT_LABEL[u],
                }))}
                value={unit}
                onChange={setUnit}
              />
            </View>
          </View>
        ) : null}
        <Field
          label="Notes"
          value={description}
          onChangeText={setDescription}
          placeholder="Optional"
          multiline
        />
        {id ? (
          <View style={s.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={s.switchLabel}>Active</Text>
              <Text style={s.help}>
                Paused plans stop generating due payments.
              </Text>
            </View>
            <Switch
              value={active}
              onValueChange={setActive}
              trackColor={{ true: colors.teal, false: colors.line }}
            />
          </View>
        ) : null}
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
                danger
                disabled={busy}
                onPress={open}
              />
            )}
          </ConfirmAction>
        </Card>
      ) : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  help: { color: colors.muted, fontSize: 11, lineHeight: 15 },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 6,
  },
  switchLabel: { fontSize: 13, fontWeight: "700", color: colors.ink },
  cadence: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
});

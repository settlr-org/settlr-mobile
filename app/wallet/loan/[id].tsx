import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { apiFetch } from "../../../src/api";
import { colors } from "../../../src/theme";
import { shortDate } from "../../../src/types";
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
  Loan,
  LoanRecord,
  LoanRecordType,
  dateInput,
  dateToInstant,
  errorText,
  formatMoney,
  isDateInput,
  loanProgress,
  parseAmount,
  walletWrite,
} from "../../../src/wallet";
import {
  ChipRow,
  Label,
  Progress,
  Section,
  Segment,
  Stat,
  useWalletRefs,
} from "../../../src/wallet-ui-legacy";

export default function LoanDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { refs } = useWalletRefs();
  const [loan, setLoan] = useState<Loan>();
  const [records, setRecords] = useState<LoanRecord[]>();
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [recordType, setRecordType] = useState<LoanRecordType>("DECREASE");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(dateInput(new Date()));
  const [accountId, setAccountId] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const [l, r] = await Promise.all([
        apiFetch<Loan>(`/api/v1/loans/${id}`),
        apiFetch<{ data: LoanRecord[] }>(`/api/v1/loans/${id}/records`),
      ]);
      setLoan(l);
      setRecords(r.data);
    } catch (cause) {
      setError(errorText(cause, "Could not load the loan."));
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const addRecord = async () => {
    if (!loan || busy) return;
    const minor = parseAmount(amount);
    if (!minor) {
      setError("Enter an amount greater than zero.");
      return;
    }
    if (!isDateInput(date)) {
      setError("Enter the date as YYYY-MM-DD.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await walletWrite(`/api/v1/loans/${loan.id}/records`, "POST", {
        type: recordType,
        amount: minor,
        note: note.trim(),
        occurred_at: dateToInstant(date),
        account_id: accountId || null,
      });
      setAdding(false);
      setAmount("");
      setNote("");
      await load();
    } catch (cause) {
      setError(errorText(cause, "Could not add the record."));
    } finally {
      setBusy(false);
    }
  };

  const removeRecord = async (record: LoanRecord) => {
    setBusy(true);
    try {
      await walletWrite(`/api/v1/loan-records/${record.id}`, "DELETE");
      await load();
    } catch (cause) {
      setError(errorText(cause, "Could not delete the record."));
    } finally {
      setBusy(false);
    }
  };

  const removeLoan = async () => {
    setBusy(true);
    try {
      await walletWrite(`/api/v1/loans/${id}`, "DELETE");
      router.back();
    } catch (cause) {
      setError(errorText(cause, "Could not delete the loan."));
      setBusy(false);
    }
  };

  if (!loan && !error)
    return (
      <Screen>
        <Loading />
      </Screen>
    );

  const progress = loan ? loanProgress(loan) : { width: 0, percent: 0 };
  const lend = loan?.type === "LEND";
  const accounts = (refs?.accounts ?? []).filter((a) => !a.archived);
  const hidden = refs?.settings.hide_balance;

  return (
    <Screen>
      <PageTitle
        back
        eyebrow={lend ? "YOU LENT" : "YOU BORROWED"}
        title={loan?.name || "Loan"}
        description={
          loan
            ? `Since ${shortDate(loan.occurred_at)}${loan.note ? ` · ${loan.note}` : ""}`
            : undefined
        }
        action={
          loan ? (
            <Button
              label="Edit"
              secondary
              icon="edit"
              onPress={() => router.push(`/wallet/loan-edit?id=${loan.id}`)}
            />
          ) : undefined
        }
      />
      {error ? <ErrorNotice message={error} retry={() => void load()} /> : null}
      {loan ? (
        <>
          <View style={s.stats}>
            <Stat
              label="Total"
              value={formatMoney(loan.total, loan.currency, { hidden })}
            />
            <Stat
              label={lend ? "Repaid to you" : "You repaid"}
              value={formatMoney(loan.paid, loan.currency, { hidden })}
              tone="teal"
            />
            <Stat
              label="Left"
              value={formatMoney(loan.remaining, loan.currency, { hidden })}
              tone={loan.paid_off ? "muted" : lend ? "ink" : "coral"}
            />
          </View>
          <Card>
            <Progress
              percent={progress.width}
              tone={loan.paid_off ? "teal" : lend ? "teal" : "gold"}
            />
            <Text style={s.help}>
              {loan.paid_off ? "Paid off." : `${progress.percent}% repaid`}
            </Text>
            <Button
              label={
                adding
                  ? "Close"
                  : lend
                    ? "Record a repayment"
                    : "Record a payment"
              }
              icon={adding ? "close" : "plus"}
              secondary={adding}
              onPress={() => setAdding((v) => !v)}
              testID="loan-record-toggle"
            />
          </Card>
        </>
      ) : null}
      {adding && loan ? (
        <Card>
          <Segment
            options={[
              {
                value: "DECREASE",
                label: lend ? "They paid back" : "You paid back",
              },
              {
                value: "INCREASE",
                label: lend ? "You lent more" : "You borrowed more",
              },
            ]}
            value={recordType}
            onChange={setRecordType}
          />
          <Field
            label={`Amount (${loan.currency})`}
            testID="loan-record-amount"
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="0.00"
            autoFocus
          />
          <Field
            label="Date"
            value={date}
            onChangeText={setDate}
            placeholder="YYYY-MM-DD"
            autoCapitalize="none"
          />
          {accounts.length ? (
            <>
              <Label>Book to account</Label>
              <ChipRow
                options={accounts.map((a) => ({
                  value: a.id,
                  label: a.name,
                  color: a.color,
                }))}
                value={accountId}
                onChange={setAccountId}
                allowNone="No account"
              />
            </>
          ) : null}
          <Field
            label="Note"
            value={note}
            onChangeText={setNote}
            placeholder="Optional"
          />
          <Button
            label={busy ? "Saving…" : "Save record"}
            disabled={busy}
            onPress={() => void addRecord()}
            testID="loan-record-submit"
          />
        </Card>
      ) : null}
      <Card>
        <Section title="History">
          {!records ? <Loading /> : null}
          {records && !records.length ? (
            <Empty icon="profile" title="No records yet" />
          ) : null}
          {records?.map((record) => (
            <View key={record.id} style={s.row}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={s.title}>
                  {record.type === "DECREASE"
                    ? lend
                      ? "Repayment received"
                      : "Repayment made"
                    : lend
                      ? "Lent more"
                      : "Borrowed more"}
                </Text>
                <Text style={s.meta} numberOfLines={1}>
                  {shortDate(record.occurred_at)}
                  {record.note ? ` · ${record.note}` : ""}
                </Text>
              </View>
              <Text
                style={[
                  s.amount,
                  record.type === "DECREASE" && { color: colors.positive },
                ]}
              >
                {formatMoney(record.amount, loan?.currency, {
                  sign: record.type === "DECREASE" ? "-" : "+",
                  hidden,
                })}
              </Text>
              <ConfirmAction
                title="Delete record?"
                description="The remaining balance will be recalculated."
                label="Delete"
                danger
                onConfirm={() => removeRecord(record)}
              >
                {(open) => (
                  <Button
                    label="Delete"
                    danger
                    secondary
                    onPress={open}
                    disabled={busy}
                  />
                )}
              </ConfirmAction>
            </View>
          ))}
        </Section>
      </Card>
      {loan ? (
        <Card>
          <ConfirmAction
            title="Delete loan?"
            description={`“${loan.name}” and its records will be removed.`}
            label="Delete loan"
            danger
            onConfirm={removeLoan}
          >
            {(open) => (
              <Button
                label="Delete loan"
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
  stats: { flexDirection: "row", gap: 8 },
  help: { color: colors.muted, fontSize: 11, lineHeight: 15 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  title: { fontSize: 13, fontWeight: "700", color: colors.ink },
  meta: { fontSize: 11, color: colors.muted, marginTop: 2 },
  amount: { fontSize: 13, fontWeight: "800", color: colors.ink },
});

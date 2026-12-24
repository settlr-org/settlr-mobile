import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { apiFetch } from "../../../src/api";
import { useScreenData } from "../../../src/screenData";
import { shortDate } from "../../../src/types";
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
  IconButton,
  Input,
  ListRow,
  PickerField,
  Progress,
  Screen,
  Section,
  Segmented,
  Sheet,
  Skeleton,
  SkeletonRows,
  Stack,
  Stat,
  AmountInput,
  useToast,
} from "../../../src/ui";
import {
  Loan,
  LoanRecord,
  LoanRecordType,
  dateInput,
  dateToInstant,
  errorText,
  isDateInput,
  loanProgress,
  parseAmount,
  walletWrite,
} from "../../../src/wallet";
import { useWalletRefs } from "../../../src/wallet/data";
import { Help, OptionSheet } from "../../../src/wallet/ui";

export default function LoanDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const { refs } = useWalletRefs();
  const {
    data,
    loading,
    error,
    reload: load,
  } = useScreenData(
    async () => {
      const [loan, records] = await Promise.all([
        apiFetch<Loan>(`/api/v1/loans/${id}`),
        apiFetch<{ data: LoanRecord[] }>(`/api/v1/loans/${id}/records`),
      ]);
      return { loan, records: records.data };
    },
    [id],
    "Could not load the loan.",
  );
  const [actionError, setActionError] = useState("");
  const [adding, setAdding] = useState(false);
  const [recordType, setRecordType] = useState<LoanRecordType>("DECREASE");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(dateInput(new Date()));
  const [accountId, setAccountId] = useState("");
  const [accountOpen, setAccountOpen] = useState(false);
  const [recordErrors, setRecordErrors] = useState<{
    amount?: string;
    date?: string;
  }>({});
  const [recordError, setRecordError] = useState("");
  const [busy, setBusy] = useState(false);

  const loan = data?.loan;
  const records = data?.records;

  const addRecord = async () => {
    if (!loan || busy) return;
    setRecordErrors({});
    const minor = parseAmount(amount);
    if (!minor) {
      setRecordErrors({ amount: "Enter an amount greater than zero." });
      return;
    }
    if (!isDateInput(date)) {
      setRecordErrors({ date: "Enter the date as YYYY-MM-DD." });
      return;
    }
    setBusy(true);
    setRecordError("");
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
      toast({ message: "Record added." });
      await load();
    } catch (cause) {
      setRecordError(errorText(cause, "Could not add the record."));
    } finally {
      setBusy(false);
    }
  };

  const removeRecord = async (record: LoanRecord) => {
    setBusy(true);
    setActionError("");
    try {
      await walletWrite(`/api/v1/loan-records/${record.id}`, "DELETE");
      await load();
    } catch (cause) {
      setActionError(errorText(cause, "Could not delete the record."));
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
      setActionError(errorText(cause, "Could not delete the loan."));
      setBusy(false);
    }
  };

  const progress = loan ? loanProgress(loan) : { width: 0, percent: 0 };
  const lend = loan?.type === "LEND";
  const accounts = (refs?.accounts ?? []).filter((a) => !a.archived);
  const account = accounts.find((a) => a.id === accountId);
  const hidden = refs?.settings.hide_balance;

  return (
    <Screen onRefresh={load}>
      <Header
        back
        eyebrow={loan ? (lend ? "YOU LENT" : "YOU BORROWED") : "LOAN"}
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
              icon="edit"
              size="sm"
              onPress={() => router.push(`/wallet/loan-edit?id=${loan.id}`)}
              testID="loan-edit"
            />
          ) : undefined
        }
      />
      {error && data ? (
        <ErrorNotice message={error} retry={() => void load()} />
      ) : null}
      {actionError ? <ErrorNotice message={actionError} /> : null}
      {error && !data ? (
        <ErrorState
          message={error}
          retry={() => void load()}
          back={{ label: "Back to loans", onPress: () => router.back() }}
        />
      ) : null}
      {loading ? (
        <Card tone="band" hero>
          <Stack row gap={4}>
            <Skeleton width="30%" height={28} />
            <Skeleton width="30%" height={28} />
            <Skeleton width="30%" height={28} />
          </Stack>
        </Card>
      ) : null}
      {loan ? (
        <>
          <Card tone="band" hero>
            <Stack gap={4}>
              <Stack row gap={3}>
                <Stat
                  label="Total"
                  onBand
                  style={{ flex: 1 }}
                  value={
                    <Amount
                      minor={loan.total}
                      currency={loan.currency}
                      onBand
                      size="title"
                      hidden={hidden}
                    />
                  }
                />
                <Stat
                  label={lend ? "Repaid to you" : "You repaid"}
                  onBand
                  style={{ flex: 1 }}
                  value={
                    <Amount
                      minor={loan.paid}
                      currency={loan.currency}
                      onBand
                      size="title"
                      hidden={hidden}
                    />
                  }
                />
                <Stat
                  label="Left"
                  onBand
                  style={{ flex: 1 }}
                  value={
                    <Amount
                      minor={loan.remaining}
                      currency={loan.currency}
                      onBand
                      size="title"
                      hidden={hidden}
                    />
                  }
                />
              </Stack>
            </Stack>
          </Card>
          <Card>
            <Stack gap={3}>
              <Progress
                value={progress.width}
                max={100}
                label={`${progress.percent}% repaid`}
              />
              <Help>
                {loan.paid_off ? "Paid off." : `${progress.percent}% repaid`}
              </Help>
              <Button
                label={lend ? "Record a repayment" : "Record a payment"}
                icon="plus"
                variant="primary"
                onPress={() => {
                  setRecordErrors({});
                  setRecordError("");
                  setAdding(true);
                }}
                testID="loan-record-toggle"
              />
            </Stack>
          </Card>
        </>
      ) : null}
      <Section title="History">
        <Card flush>
          {!records && loading ? <SkeletonRows count={3} /> : null}
          {records && !records.length ? (
            <EmptyState icon="profile" title="No records yet" />
          ) : null}
          {records?.map((record, i) => (
            <ListRow
              key={record.id}
              title={
                record.type === "DECREASE"
                  ? lend
                    ? "Repayment received"
                    : "Repayment made"
                  : lend
                    ? "Lent more"
                    : "Borrowed more"
              }
              meta={`${shortDate(record.occurred_at)}${
                record.note ? ` · ${record.note}` : ""
              }`}
              trailing={
                <Stack row align="center" gap={1}>
                  <Amount
                    minor={
                      record.type === "DECREASE"
                        ? -Math.abs(record.amount)
                        : record.amount
                    }
                    currency={loan?.currency ?? "NPR"}
                    tone={record.type === "DECREASE" ? "in" : "neutral"}
                    sign={record.type === "DECREASE" ? "auto" : "always"}
                    hidden={hidden}
                  />
                  <ConfirmAction
                    title="Delete record?"
                    description="The remaining balance will be recalculated."
                    label="Delete"
                    danger
                    onConfirm={() => removeRecord(record)}
                  >
                    {(open) => (
                      <IconButton
                        label="Delete record"
                        icon="delete"
                        tone="danger"
                        onPress={open}
                        testID={`loan-record-delete-${record.id}`}
                      />
                    )}
                  </ConfirmAction>
                </Stack>
              }
              testID={`loan-record-${record.id}`}
              last={i === records.length - 1}
            />
          ))}
        </Card>
      </Section>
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
                variant="danger"
                disabled={busy}
                onPress={open}
                testID="loan-delete"
              />
            )}
          </ConfirmAction>
        </Card>
      ) : null}
      {loan ? (
        <Sheet
          visible={adding}
          title={lend ? "Record a repayment" : "Record a payment"}
          onClose={() => !busy && setAdding(false)}
          testID="loan-record-sheet"
          footer={
            <FormActions
              error={recordError}
              onCancel={() => setAdding(false)}
              primary={
                <Button
                  label={busy ? "Saving…" : "Save record"}
                  variant="primary"
                  loading={busy}
                  onPress={() => void addRecord()}
                  testID="loan-record-submit"
                />
              }
            />
          }
        >
          <Segmented
            options={[
              {
                value: "DECREASE",
                label: lend ? "They paid back" : "You paid back",
                testID: "loan-record-type-decrease",
              },
              {
                value: "INCREASE",
                label: lend ? "You lent more" : "You borrowed more",
                testID: "loan-record-type-increase",
              },
            ]}
            value={recordType}
            onChange={setRecordType}
            label="Record type"
            testID="loan-record-type"
          />
          <AmountInput
            label="Amount"
            currency={loan.currency}
            testID="loan-record-amount"
            value={amount}
            onChangeText={setAmount}
            autoFocus
            error={recordErrors.amount}
          />
          <Input
            label="Date"
            testID="loan-record-date"
            value={date}
            onChangeText={setDate}
            placeholder="YYYY-MM-DD"
            autoCapitalize="none"
            error={recordErrors.date}
          />
          {accounts.length ? (
            <PickerField
              label="Book to account"
              value={account?.name}
              placeholder="No account"
              optional
              onPress={() => setAccountOpen(true)}
              testID="loan-record-account"
            />
          ) : null}
          <Input
            label="Note"
            testID="loan-record-note"
            value={note}
            onChangeText={setNote}
            placeholder="Optional"
            optional
          />
          <OptionSheet
            visible={accountOpen}
            title="Book to account"
            options={accounts.map((a) => ({
              value: a.id,
              label: a.name,
              meta: a.currency,
              color: a.color,
            }))}
            value={accountId}
            onChange={setAccountId}
            onClose={() => setAccountOpen(false)}
            allowNone="No account"
            testID="loan-record-account-sheet"
          />
        </Sheet>
      ) : null}
    </Screen>
  );
}

import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { apiFetch } from "../../src/api";
import { useSession } from "../../src/session";
import {
  AmountInput,
  Button,
  Card,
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
  CURRENCIES,
  Loan,
  LoanType,
  PALETTE,
  dateInput,
  dateToInstant,
  errorText,
  isDateInput,
  minorToInput,
  parseAmount,
  walletWrite,
} from "../../src/wallet";
import { useWalletRefs } from "../../src/wallet/data";
import { ColourPicker, OptionSheet } from "../../src/wallet/ui";

type Errors = { name?: string; amount?: string; date?: string };

export default function LoanEdit() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { user } = useSession();
  const { refs } = useWalletRefs();
  const [name, setName] = useState("");
  const [type, setType] = useState<LoanType>("LEND");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState(user?.default_currency || "NPR");
  const [color, setColor] = useState(PALETTE[3]);
  const [note, setNote] = useState("");
  const [date, setDate] = useState(dateInput(new Date()));
  const [accountId, setAccountId] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(Boolean(id));
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Errors>({});
  const [chooser, setChooser] = useState<"currency" | "account" | null>(null);

  useEffect(() => {
    if (!id) return;
    apiFetch<Loan>(`/api/v1/loans/${id}`)
      .then((l) => {
        setName(l.name);
        setType(l.type);
        setAmount(minorToInput(l.amount));
        setCurrency(l.currency);
        setColor(l.color || PALETTE[3]);
        setNote(l.note || "");
        setDate(dateInput(new Date(l.occurred_at)));
        setAccountId(l.account_id || "");
      })
      .catch((cause) => setError(errorText(cause, "Could not load the loan.")))
      .finally(() => setLoading(false));
  }, [id]);

  const save = async () => {
    if (busy) return;
    setFieldErrors({});
    const minor = parseAmount(amount);
    if (!name.trim()) {
      setFieldErrors({ name: "Who is this loan with? Give it a name." });
      return;
    }
    if (!minor) {
      setFieldErrors({ amount: "Enter an amount greater than zero." });
      return;
    }
    if (!isDateInput(date)) {
      setFieldErrors({ date: "Enter the date as YYYY-MM-DD." });
      return;
    }
    setBusy(true);
    setError("");
    try {
      await walletWrite<Loan>(
        id ? `/api/v1/loans/${id}` : "/api/v1/loans",
        id ? "PATCH" : "POST",
        {
          name: name.trim(),
          type,
          amount: minor,
          currency,
          color,
          icon: "swap",
          note: note.trim(),
          account_id: accountId || null,
          occurred_at: dateToInstant(date),
        },
      );
      router.back();
    } catch (cause) {
      setError(errorText(cause, "Could not save the loan."));
      setBusy(false);
    }
  };

  const header = (
    <Header
      back
      eyebrow="WALLET"
      title={id ? "Edit loan" : "New loan"}
      description="For money lent to or borrowed from anyone. Money shared with friends lives under Friends."
    />
  );

  if (loading)
    return (
      <Screen>
        {header}
        <Card flush>
          <SkeletonRows count={4} />
        </Card>
      </Screen>
    );

  const accounts = (refs?.accounts ?? []).filter((a) => !a.archived);
  const account = accounts.find((a) => a.id === accountId);

  return (
    <Screen
      footer={
        <FormActions
          error={error}
          onCancel={() => router.back()}
          primary={
            <Button
              label={busy ? "Saving…" : id ? "Save changes" : "Create loan"}
              variant="primary"
              loading={busy}
              onPress={() => void save()}
              testID="loan-submit"
            />
          }
        />
      }
    >
      {header}
      <Card>
        <Stack gap={4}>
          <AmountInput
            label="Amount"
            currency={currency}
            testID="loan-amount"
            value={amount}
            onChangeText={setAmount}
            autoFocus={!id}
            error={fieldErrors.amount}
          />
          <Segmented
            options={[
              {
                value: "LEND",
                label: "I lent money",
                testID: "loan-type-lend",
              },
              {
                value: "BORROW",
                label: "I borrowed money",
                testID: "loan-type-borrow",
              },
            ]}
            value={type}
            onChange={setType}
            label="Type"
            testID="loan-type"
          />
          <Input
            label="Name"
            testID="loan-name"
            value={name}
            onChangeText={setName}
            placeholder={type === "LEND" ? "Loan to Bikash" : "Loan from Mum"}
            maxLength={80}
            error={fieldErrors.name}
          />
          <PickerField
            label="Currency"
            value={currency}
            onPress={() => setChooser("currency")}
            testID="loan-currency"
          />
          <Input
            label="Date"
            testID="loan-date"
            value={date}
            onChangeText={setDate}
            placeholder="YYYY-MM-DD"
            autoCapitalize="none"
            error={fieldErrors.date}
          />
          {!id && accounts.length ? (
            <PickerField
              label="Book the money to an account"
              value={account?.name}
              placeholder="Not tracked"
              optional
              hint={
                type === "LEND"
                  ? "The amount leaves this account."
                  : "The amount arrives in this account."
              }
              onPress={() => setChooser("account")}
              testID="loan-account"
            />
          ) : null}
          <ColourPicker options={PALETTE} value={color} onChange={setColor} />
          <Input
            label="Note"
            testID="loan-note"
            value={note}
            onChangeText={setNote}
            placeholder="Optional"
            multiline
            optional
          />
        </Stack>
      </Card>
      <OptionSheet
        visible={chooser === "currency"}
        title="Currency"
        options={CURRENCIES.map((c) => ({ value: c, label: c }))}
        value={currency}
        onChange={(c) => c && setCurrency(c)}
        onClose={() => setChooser(null)}
        testID="loan-currency-sheet"
      />
      <OptionSheet
        visible={chooser === "account"}
        title="Book to account"
        options={accounts.map((a) => ({
          value: a.id,
          label: a.name,
          meta: a.currency,
          color: a.color,
        }))}
        value={accountId}
        onChange={setAccountId}
        onClose={() => setChooser(null)}
        allowNone="Not tracked"
        testID="loan-account-sheet"
      />
    </Screen>
  );
}

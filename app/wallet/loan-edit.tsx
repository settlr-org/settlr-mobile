import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import AntDesign from "@expo/vector-icons/AntDesign";
import { apiFetch } from "../../src/api";
import { useSession } from "../../src/session";
import { colors } from "../../src/theme";
import {
  Button,
  Card,
  Field,
  FormActions,
  Loading,
  PageTitle,
  Screen,
} from "../../src/ui-legacy";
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
import { ChipRow, Label, Segment, useWalletRefs } from "../../src/wallet-ui-legacy";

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
    const minor = parseAmount(amount);
    if (!name.trim()) {
      setError("Who is this loan with? Give it a name.");
      return;
    }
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

  if (loading)
    return (
      <Screen>
        <Loading />
      </Screen>
    );

  const accounts = (refs?.accounts ?? []).filter((a) => !a.archived);

  return (
    <Screen
      footer={
        <FormActions
          error={error}
          onCancel={() => router.back()}
          primary={
            <Button
              label={busy ? "Saving…" : id ? "Save changes" : "Create loan"}
              disabled={busy}
              onPress={() => void save()}
              testID="loan-submit"
            />
          }
        />
      }
    >
      <PageTitle
        back
        eyebrow="WALLET"
        title={id ? "Edit loan" : "New loan"}
        description="For money lent to or borrowed from anyone. Money shared with friends lives under Friends."
      />
      <Card>
        <Segment
          options={[
            { value: "LEND", label: "I lent money" },
            { value: "BORROW", label: "I borrowed money" },
          ]}
          value={type}
          onChange={setType}
          testID="loan-type"
        />
        <Field
          label="Name"
          testID="loan-name"
          value={name}
          onChangeText={setName}
          placeholder={type === "LEND" ? "Loan to Bikash" : "Loan from Mum"}
          maxLength={80}
          autoFocus={!id}
        />
        <Field
          label={`Amount (${currency})`}
          testID="loan-amount"
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          placeholder="0.00"
        />
        <Label>Currency</Label>
        <ChipRow
          options={CURRENCIES.map((c) => ({ value: c, label: c }))}
          value={currency}
          onChange={(c) => c && setCurrency(c)}
        />
        <Field
          label="Date"
          value={date}
          onChangeText={setDate}
          placeholder="YYYY-MM-DD"
          autoCapitalize="none"
        />
        {!id && accounts.length ? (
          <>
            <Label>Book the money to an account</Label>
            <Text style={s.help}>
              {type === "LEND"
                ? "The amount leaves this account."
                : "The amount arrives in this account."}
            </Text>
            <ChipRow
              options={accounts.map((a) => ({
                value: a.id,
                label: a.name,
                color: a.color,
              }))}
              value={accountId}
              onChange={setAccountId}
              allowNone="Not tracked"
            />
          </>
        ) : null}
        <Label>Colour</Label>
        <View style={s.swatches}>
          {PALETTE.map((value) => (
            <Pressable
              key={value}
              onPress={() => setColor(value)}
              accessibilityRole="button"
              accessibilityLabel={`Colour ${value}`}
              accessibilityState={{ selected: color === value }}
              style={[
                s.swatch,
                { backgroundColor: value },
                color === value && s.swatchActive,
              ]}
            >
              {color === value ? (
                <AntDesign name="check" size={14} color={colors.white} />
              ) : null}
            </Pressable>
          ))}
        </View>
        <Field
          label="Note"
          value={note}
          onChangeText={setNote}
          placeholder="Optional"
          multiline
        />
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  help: { color: colors.muted, fontSize: 11, lineHeight: 15 },
  swatches: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  swatch: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  swatchActive: { borderWidth: 2, borderColor: colors.ink },
});

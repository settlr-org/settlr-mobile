import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { apiFetch } from "../../src/api";
import { useSession } from "../../src/session";
import {
  Button,
  Card,
  FormActions,
  Header,
  Input,
  PickerField,
  Screen,
  SkeletonRows,
  Stack,
  Switch,
} from "../../src/ui";
import {
  ACCOUNT_ICONS,
  Account,
  CURRENCIES,
  PALETTE,
  errorText,
  evaluateExpression,
  toMinor,
  walletWrite,
} from "../../src/wallet";
import { ColourPicker, IconPicker, OptionSheet } from "../../src/wallet/ui";

export default function AccountEdit() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { user } = useSession();
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState(user?.default_currency || "NPR");
  const [color, setColor] = useState(PALETTE[0]);
  const [icon, setIcon] = useState(ACCOUNT_ICONS[0]);
  const [includeInBalance, setIncludeInBalance] = useState(true);
  const [isDefault, setIsDefault] = useState(false);
  const [initialBalance, setInitialBalance] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(Boolean(id));
  const [error, setError] = useState("");
  const [nameError, setNameError] = useState("");
  const [initialError, setInitialError] = useState("");
  const [currencyOpen, setCurrencyOpen] = useState(false);

  useEffect(() => {
    if (!id) return;
    apiFetch<Account>(`/api/v1/accounts/${id}`)
      .then((a) => {
        setName(a.name);
        setCurrency(a.currency);
        setColor(a.color || PALETTE[0]);
        setIcon(a.icon || ACCOUNT_ICONS[0]);
        setIncludeInBalance(a.include_in_balance);
        setIsDefault(a.is_default);
      })
      .catch((cause) =>
        setError(errorText(cause, "Could not load the account.")),
      )
      .finally(() => setLoading(false));
  }, [id]);

  const save = async () => {
    if (busy) return;
    setNameError("");
    setInitialError("");
    if (!name.trim()) {
      setNameError("Give the account a name.");
      return;
    }
    let initial = 0;
    if (!id && initialBalance.trim()) {
      const value = evaluateExpression(initialBalance);
      if (value === null) {
        setInitialError("Enter the opening balance as a number.");
        return;
      }
      initial = toMinor(value);
    }
    setBusy(true);
    setError("");
    try {
      await walletWrite<Account>(
        id ? `/api/v1/accounts/${id}` : "/api/v1/accounts",
        id ? "PATCH" : "POST",
        {
          name: name.trim(),
          currency,
          color,
          icon,
          include_in_balance: includeInBalance,
          is_default: isDefault,
          ...(id ? {} : { initial_balance: initial }),
        },
      );
      router.back();
    } catch (cause) {
      setError(errorText(cause, "Could not save the account."));
      setBusy(false);
    }
  };

  const header = (
    <Header
      back
      eyebrow="WALLET"
      title={id ? "Edit account" : "New account"}
      description="A bank, cash, card or savings pot."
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

  return (
    <Screen
      footer={
        <FormActions
          error={error}
          onCancel={() => router.back()}
          primary={
            <Button
              label={busy ? "Saving…" : id ? "Save changes" : "Create account"}
              variant="primary"
              loading={busy}
              onPress={() => void save()}
              testID="account-submit"
            />
          }
        />
      }
    >
      {header}
      <Card>
        <Stack gap={4}>
          <Input
            label="Name"
            testID="account-name"
            value={name}
            onChangeText={(v) => {
              setName(v);
              if (nameError) setNameError("");
            }}
            placeholder="Everyday bank"
            maxLength={60}
            autoFocus={!id}
            error={nameError}
          />
          <PickerField
            label="Currency"
            value={currency}
            onPress={() => setCurrencyOpen(true)}
            testID="account-currency"
            hint={
              id
                ? "Changing the currency relabels the balance; it does not convert it."
                : undefined
            }
          />
          {id ? null : (
            <Input
              label={`Opening balance (${currency})`}
              testID="account-initial"
              value={initialBalance}
              onChangeText={(v) => {
                setInitialBalance(v);
                if (initialError) setInitialError("");
              }}
              keyboardType="numbers-and-punctuation"
              placeholder="0.00"
              optional
              error={initialError}
            />
          )}
          <ColourPicker options={PALETTE} value={color} onChange={setColor} />
          <IconPicker options={ACCOUNT_ICONS} value={icon} onChange={setIcon} />
          <Switch
            label="Count in total balance"
            description="Turn off for credit cards or savings you keep apart."
            value={includeInBalance}
            onChange={setIncludeInBalance}
            testID="account-include"
          />
          <Switch
            label="Default account"
            description="Pre-selected when you add a transaction."
            value={isDefault}
            onChange={setIsDefault}
            testID="account-default"
          />
        </Stack>
      </Card>
      <OptionSheet
        visible={currencyOpen}
        title="Currency"
        options={CURRENCIES.map((c) => ({ value: c, label: c }))}
        value={currency}
        onChange={(c) => c && setCurrency(c)}
        onClose={() => setCurrencyOpen(false)}
        testID="account-currency-sheet"
      />
    </Screen>
  );
}

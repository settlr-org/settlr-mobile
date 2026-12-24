import AntDesign from "@expo/vector-icons/AntDesign";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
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
  ACCOUNT_ICONS,
  Account,
  CURRENCIES,
  PALETTE,
  errorText,
  evaluateExpression,
  toMinor,
  walletWrite,
} from "../../src/wallet";
import { ChipRow, Label } from "../../src/wallet-ui-legacy";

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
    if (!name.trim()) {
      setError("Give the account a name.");
      return;
    }
    let initial = 0;
    if (!id && initialBalance.trim()) {
      const value = evaluateExpression(initialBalance);
      if (value === null) {
        setError("Enter the opening balance as a number.");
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

  if (loading)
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
              label={busy ? "Saving…" : id ? "Save changes" : "Create account"}
              disabled={busy}
              onPress={() => void save()}
              testID="account-submit"
            />
          }
        />
      }
    >
      <PageTitle
        back
        eyebrow="WALLET"
        title={id ? "Edit account" : "New account"}
        description="A bank, cash, card or savings pot."
      />
      <Card>
        <Field
          label="Name"
          testID="account-name"
          value={name}
          onChangeText={setName}
          placeholder="Everyday bank"
          maxLength={60}
          autoFocus={!id}
        />
        <Label>Currency</Label>
        <ChipRow
          options={CURRENCIES.map((c) => ({ value: c, label: c }))}
          value={currency}
          onChange={(c) => c && setCurrency(c)}
          testID="account-currency"
        />
        {id ? (
          <Text style={s.help}>
            Changing the currency relabels the balance; it does not convert it.
          </Text>
        ) : (
          <Field
            label={`Opening balance (${currency})`}
            testID="account-initial"
            value={initialBalance}
            onChangeText={setInitialBalance}
            keyboardType="numbers-and-punctuation"
            placeholder="0.00"
          />
        )}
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
        <Label>Icon</Label>
        <View style={s.swatches}>
          {ACCOUNT_ICONS.map((value) => (
            <Pressable
              key={value}
              onPress={() => setIcon(value)}
              accessibilityRole="button"
              accessibilityLabel={`Icon ${value}`}
              accessibilityState={{ selected: icon === value }}
              style={[s.iconChoice, icon === value && s.iconChoiceActive]}
            >
              <AntDesign
                name={value as never}
                size={18}
                color={icon === value ? colors.white : colors.ink}
              />
            </Pressable>
          ))}
        </View>
        <View style={s.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.switchLabel}>Count in total balance</Text>
            <Text style={s.help}>
              Turn off for credit cards or savings you keep apart.
            </Text>
          </View>
          <Switch
            value={includeInBalance}
            onValueChange={setIncludeInBalance}
            trackColor={{ true: colors.teal, false: colors.line }}
            testID="account-include"
          />
        </View>
        <View style={s.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.switchLabel}>Default account</Text>
            <Text style={s.help}>Pre-selected when you add a transaction.</Text>
          </View>
          <Switch
            value={isDefault}
            onValueChange={setIsDefault}
            trackColor={{ true: colors.teal, false: colors.line }}
            testID="account-default"
          />
        </View>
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
  iconChoice: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paper,
    alignItems: "center",
    justifyContent: "center",
  },
  iconChoiceActive: { backgroundColor: colors.teal, borderColor: colors.teal },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 6,
  },
  switchLabel: { fontSize: 13, fontWeight: "700", color: colors.ink },
});

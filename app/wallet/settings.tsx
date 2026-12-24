import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Switch, Text, View } from "react-native";
import { colors } from "../../src/theme";
import {
  Button,
  Card,
  ErrorNotice,
  Field,
  Loading,
  PageTitle,
  Screen,
} from "../../src/ui-legacy";
import { WalletSettings, errorText, walletWrite } from "../../src/wallet";
import { useWalletRefs } from "../../src/wallet-ui-legacy";

export default function WalletSettingsScreen() {
  const { refs, error: refsError, reload } = useWalletRefs();
  const [settings, setSettings] = useState<WalletSettings>();
  const [startDay, setStartDay] = useState("1");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );
  useEffect(() => {
    if (refs && !settings) {
      setSettings(refs.settings);
      setStartDay(String(refs.settings.month_start_day));
    }
  }, [refs, settings]);

  const patch = async (change: Partial<WalletSettings>) => {
    if (!settings) return;
    const next = { ...settings, ...change };
    setSettings(next);
    setError("");
    setSaved("");
    try {
      const result = await walletWrite<WalletSettings>(
        "/api/v1/me/settings",
        "PATCH",
        change,
      );
      setSettings({ ...next, ...result });
      setSaved("Saved.");
    } catch (cause) {
      setError(errorText(cause, "Could not save the setting."));
      setSettings(settings);
    }
  };

  const saveStartDay = async () => {
    const day = Number(startDay);
    if (!Number.isInteger(day) || day < 1 || day > 28) {
      setError("The month can start on day 1 to 28.");
      return;
    }
    setBusy(true);
    await patch({ month_start_day: day });
    setBusy(false);
  };

  return (
    <Screen>
      <PageTitle
        back
        eyebrow="WALLET"
        title="Wallet settings"
        description="How months and amounts are shown."
      />
      {refsError ? (
        <ErrorNotice message={refsError} retry={() => void reload()} />
      ) : null}
      {error ? <ErrorNotice message={error} /> : null}
      {saved ? <Text style={s.saved}>{saved}</Text> : null}
      {!settings ? <Loading /> : null}
      {settings ? (
        <>
          <Card>
            <Text style={s.section}>Budget month</Text>
            <Field
              label="Month starts on day"
              testID="wallet-start-day"
              value={startDay}
              onChangeText={setStartDay}
              keyboardType="number-pad"
              maxLength={2}
            />
            <Text style={s.help}>
              Paid on the 25th? Start your month there so budgets line up with
              your salary.
            </Text>
            <Button
              label={busy ? "Saving…" : "Save"}
              disabled={busy}
              onPress={() => void saveStartDay()}
              testID="wallet-start-day-submit"
            />
          </Card>
          <Card>
            <Text style={s.section}>Privacy</Text>
            <Row
              label="Hide balances"
              hint="Mask account and total balances until you tap them on the web."
              value={settings.hide_balance}
              onChange={(v) => void patch({ hide_balance: v })}
              testID="wallet-hide-balance"
            />
            <Row
              label="Hide income"
              hint="Keep income figures off the overview and reports."
              value={settings.hide_income}
              onChange={(v) => void patch({ hide_income: v })}
              testID="wallet-hide-income"
            />
          </Card>
          <Card>
            <Text style={s.section}>Reports</Text>
            <Row
              label="Count transfers as income and spending"
              hint="Off by default: moving money between your own accounts is not a flow."
              value={settings.treat_transfers_as_flow}
              onChange={(v) => void patch({ treat_transfers_as_flow: v })}
              testID="wallet-transfers-flow"
            />
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

function Row({
  label,
  hint,
  value,
  onChange,
  testID,
}: {
  label: string;
  hint: string;
  value: boolean;
  onChange: (value: boolean) => void;
  testID?: string;
}) {
  return (
    <View style={s.row}>
      <View style={{ flex: 1 }}>
        <Text style={s.label}>{label}</Text>
        <Text style={s.help}>{hint}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.teal, false: colors.line }}
        testID={testID}
      />
    </View>
  );
}

const s = StyleSheet.create({
  section: { fontSize: 15, fontWeight: "800", color: colors.ink },
  help: { color: colors.muted, fontSize: 11, lineHeight: 15 },
  saved: {
    color: colors.teal,
    fontSize: 12,
    fontWeight: "700",
    backgroundColor: colors.unread,
    padding: 10,
    borderRadius: 10,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 6,
  },
  label: { fontSize: 13, fontWeight: "700", color: colors.ink },
});

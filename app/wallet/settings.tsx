import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  Button,
  Card,
  ErrorNotice,
  ErrorState,
  Header,
  Input,
  Screen,
  Section,
  SkeletonRows,
  Stack,
  Switch,
  useToast,
} from "../../src/ui";
import { WalletSettings, errorText, walletWrite } from "../../src/wallet";
import { useWalletRefs } from "../../src/wallet/data";

export default function WalletSettingsScreen() {
  const toast = useToast();
  const { refs, error: refsError, reload } = useWalletRefs();
  const [settings, setSettings] = useState<WalletSettings>();
  const [startDay, setStartDay] = useState("1");
  const [error, setError] = useState("");
  const [startDayError, setStartDayError] = useState("");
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
    try {
      const result = await walletWrite<WalletSettings>(
        "/api/v1/me/settings",
        "PATCH",
        change,
      );
      setSettings({ ...next, ...result });
      toast({ message: "Saved." });
    } catch (cause) {
      setError(errorText(cause, "Could not save the setting."));
      setSettings(settings);
    }
  };

  const saveStartDay = async () => {
    const day = Number(startDay);
    if (!Number.isInteger(day) || day < 1 || day > 28) {
      setStartDayError("The month can start on day 1 to 28.");
      return;
    }
    setStartDayError("");
    setBusy(true);
    await patch({ month_start_day: day });
    setBusy(false);
  };

  return (
    <Screen
      onRefresh={async () => {
        await reload();
      }}
    >
      <Header
        back
        eyebrow="WALLET"
        title="Wallet settings"
        description="How months and amounts are shown."
      />
      {refsError && settings ? (
        <ErrorNotice message={refsError} retry={() => void reload()} />
      ) : null}
      {refsError && !settings ? (
        <ErrorState message={refsError} retry={() => void reload()} />
      ) : null}
      {error ? <ErrorNotice message={error} /> : null}
      {!settings && !refsError ? (
        <Card flush>
          <SkeletonRows count={4} />
        </Card>
      ) : null}
      {settings ? (
        <>
          <Section title="Budget month">
            <Card>
              <Stack gap={3}>
                <Input
                  label="Month starts on day"
                  testID="wallet-start-day"
                  value={startDay}
                  onChangeText={(v) => {
                    setStartDay(v);
                    if (startDayError) setStartDayError("");
                  }}
                  keyboardType="number-pad"
                  maxLength={2}
                  error={startDayError}
                  hint="Paid on the 25th? Start your month there so budgets line up with your salary."
                />
                <Button
                  label={busy ? "Saving…" : "Save"}
                  variant="primary"
                  loading={busy}
                  onPress={() => void saveStartDay()}
                  testID="wallet-start-day-submit"
                />
              </Stack>
            </Card>
          </Section>
          <Section title="Privacy">
            <Card>
              <Stack gap={3}>
                <Switch
                  label="Hide balances"
                  description="Mask account and total balances until you tap them on the web."
                  value={settings.hide_balance}
                  onChange={(v) => void patch({ hide_balance: v })}
                  testID="wallet-hide-balance"
                />
                <Switch
                  label="Hide income"
                  description="Keep income figures off the overview and reports."
                  value={settings.hide_income}
                  onChange={(v) => void patch({ hide_income: v })}
                  testID="wallet-hide-income"
                />
              </Stack>
            </Card>
          </Section>
          <Section title="Reports">
            <Card>
              <Switch
                label="Count transfers as income and spending"
                description="Off by default: moving money between your own accounts is not a flow."
                value={settings.treat_transfers_as_flow}
                onChange={(v) => void patch({ treat_transfers_as_flow: v })}
                testID="wallet-transfers-flow"
              />
            </Card>
          </Section>
        </>
      ) : null}
    </Screen>
  );
}

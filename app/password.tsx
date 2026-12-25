import { router } from "expo-router";
import { useState } from "react";
import { apiFetch } from "../src/api";
import { useSession } from "../src/session";
import {
  Button,
  Card,
  FormActions,
  Header,
  Input,
  Screen,
  Stack,
  useToast,
} from "../src/ui";

export default function PasswordSettings() {
  const { user, refresh } = useSession();
  const toast = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const settingPassword = !user?.has_password;
  const ready = next.length >= 8 && (settingPassword || Boolean(current));
  const save = async () => {
    if (busy || !ready) return;
    setBusy(true);
    setError("");
    try {
      await apiFetch("/api/v1/me/password", {
        method: "PATCH",
        body: JSON.stringify({ current_password: current, new_password: next }),
      });
      await refresh();
      setCurrent("");
      setNext("");
      toast({
        message: user?.has_password
          ? "Password updated."
          : "Password set. You can now use email and password too.",
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save password.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen
      footer={
        <FormActions
          error={error}
          onCancel={() =>
            router.canGoBack() ? router.back() : router.replace("/settings")
          }
          primary={
            <Button
              label={settingPassword ? "Set password" : "Update password"}
              variant="primary"
              full
              loading={busy}
              disabled={!ready}
              onPress={() => void save()}
            />
          }
        />
      }
    >
      <Header
        back
        small
        eyebrow="Security"
        title={settingPassword ? "Set a password" : "Change password"}
        description={
          settingPassword
            ? "Add an email-and-password sign-in to this Google account."
            : "Choose a new password for your Settlr account."
        }
      />
      <Card>
        <Stack gap={3}>
          {!settingPassword ? (
            <Input
              testID="current-password"
              label="Current password"
              value={current}
              onChangeText={setCurrent}
              secureTextEntry
              autoComplete="current-password"
              textContentType="password"
            />
          ) : null}
          <Input
            testID="new-password"
            label="New password"
            value={next}
            onChangeText={setNext}
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            hint="At least 8 characters"
            returnKeyType="done"
            onSubmitEditing={() => void save()}
          />
        </Stack>
      </Card>
    </Screen>
  );
}

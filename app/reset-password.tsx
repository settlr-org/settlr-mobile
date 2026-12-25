import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { apiFetch } from "../src/api";
import {
  Button,
  Card,
  ErrorNotice,
  Input,
  Screen,
  Stack,
  createStyles,
  space,
  type,
} from "../src/ui";

const useStyles = createStyles((c) => ({
  center: {
    flexGrow: 1,
    justifyContent: "center",
    paddingVertical: space[5],
    gap: space[5],
  },
  brand: { ...type.display, color: c.ink, textAlign: "center" },
  eyebrow: { ...type.caption, color: c.muted, textTransform: "uppercase" },
  title: { ...type.title, color: c.ink },
  text: { ...type.meta, color: c.muted },
}));

export default function ResetPassword() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  const s = useStyles();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const reset = async () => {
    if (busy || password.length < 8) return;
    if (!token) {
      setError("This reset link is missing its token.");
      return;
    }
    setBusy(true);
    try {
      await apiFetch("/api/v1/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, new_password: password }),
      });
      setDone(true);
      setError("");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not reset password.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen scroll={false}>
      <ScrollView
        contentContainerStyle={s.center}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={s.brand} accessibilityRole="header">
          Settlr
        </Text>
        <Card hero>
          <Stack gap={4}>
            <View>
              <Text style={s.eyebrow}>Account recovery</Text>
              <Text style={s.title} accessibilityRole="header">
                {done ? "Password changed" : "Choose a new password"}
              </Text>
            </View>
            <Text style={s.text}>
              {done
                ? "Sign in using your new password."
                : "Choose a password with at least eight characters."}
            </Text>
            {done ? (
              <Button
                label="Go to sign in"
                variant="primary"
                size="lg"
                full
                onPress={() => router.replace("/login")}
              />
            ) : (
              <>
                <Input
                  testID="auth-password"
                  label="New password"
                  value={password}
                  onChangeText={setPassword}
                  placeholder="At least 8 characters"
                  secureTextEntry
                  autoComplete="new-password"
                  textContentType="newPassword"
                  returnKeyType="done"
                  onSubmitEditing={() => void reset()}
                />
                {error ? <ErrorNotice message={error} /> : null}
                <Button
                  testID="auth-submit"
                  label="Reset password"
                  variant="primary"
                  size="lg"
                  full
                  loading={busy}
                  disabled={password.length < 8}
                  onPress={() => void reset()}
                />
              </>
            )}
          </Stack>
        </Card>
      </ScrollView>
    </Screen>
  );
}

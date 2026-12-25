import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { apiFetch } from "../src/api";
import {
  Button,
  Card,
  ErrorNotice,
  Input,
  LinkText,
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

export default function ForgotPassword() {
  const s = useStyles();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await apiFetch("/api/v1/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setSent(true);
      setError("");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not request a reset link.",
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
                {sent ? "Check your inbox" : "Reset your password"}
              </Text>
            </View>
            <Text style={s.text}>
              {sent
                ? "If that address has an account, a reset link is on its way."
                : "Enter the email address you use for Settlr."}
            </Text>
            {sent ? (
              <Button
                label="Back to sign in"
                variant="primary"
                size="lg"
                full
                onPress={() => router.replace("/login")}
              />
            ) : (
              <>
                <Input
                  testID="auth-email"
                  label="Email address"
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  returnKeyType="send"
                  onSubmitEditing={() => void submit()}
                />
                {error ? <ErrorNotice message={error} /> : null}
                <Button
                  testID="auth-submit"
                  label="Send reset link"
                  variant="primary"
                  size="lg"
                  full
                  loading={busy}
                  onPress={() => void submit()}
                />
                <Stack align="center">
                  <LinkText
                    testID="auth-back-to-login"
                    label="Back to sign in"
                    onPress={() =>
                      router.canGoBack()
                        ? router.back()
                        : router.replace("/login")
                    }
                  />
                </Stack>
              </>
            )}
          </Stack>
        </Card>
      </ScrollView>
    </Screen>
  );
}

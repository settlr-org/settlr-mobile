import AntDesign from "@expo/vector-icons/AntDesign";
import { router } from "expo-router";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { apiFetch } from "../src/api";
import { useSession } from "../src/session";
import { colors, shadow, type } from "../src/theme";

export default function PasswordSettings() {
  const { user, refresh } = useSession();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [currentVisible, setCurrentVisible] = useState(false);
  const [nextVisible, setNextVisible] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await apiFetch("/api/v1/me/password", {
        method: "PATCH",
        body: JSON.stringify({ current_password: current, new_password: next }),
      });
      await refresh();
      setCurrent("");
      setNext("");
      setMessage(
        user?.has_password
          ? "Password updated."
          : "Password set. You can now use email and password too.",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save password.");
    } finally {
      setBusy(false);
    }
  };
  const settingPassword = !user?.has_password;
  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={s.page}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <Pressable style={s.back} onPress={() => router.back()}>
            <AntDesign name="left" size={14} color={colors.teal} />
            <Text style={s.backText}>Account</Text>
          </Pressable>
          <Text style={s.eyebrow}>SECURITY</Text>
          <Text style={s.title}>
            {settingPassword ? "Set a password" : "Change password"}
          </Text>
          <Text style={s.description}>
            {settingPassword
              ? "Add an email-and-password sign-in to this Google account."
              : "Choose a new password for your Settlr account."}
          </Text>
          <View style={s.card}>
            {!settingPassword && (
              <View style={s.passwordField}>
                <TextInput
                  value={current}
                  onChangeText={setCurrent}
                  placeholder="Current password"
                  placeholderTextColor={colors.muted}
                  style={[s.input, s.passwordInput]}
                  secureTextEntry={!currentVisible}
                  autoComplete="current-password"
                  accessibilityLabel="Current password"
                />
                <PasswordVisibilityToggle
                  visible={currentVisible}
                  onPress={() => setCurrentVisible((visible) => !visible)}
                  testID="current-password-visibility-toggle"
                />
              </View>
            )}
            <View style={s.passwordField}>
              <TextInput
                value={next}
                onChangeText={setNext}
                placeholder="New password (at least 8 characters)"
                placeholderTextColor={colors.muted}
                style={[s.input, s.passwordInput]}
                secureTextEntry={!nextVisible}
                autoComplete="new-password"
                accessibilityLabel="New password"
              />
              <PasswordVisibilityToggle
                visible={nextVisible}
                onPress={() => setNextVisible((visible) => !visible)}
                testID="new-password-visibility-toggle"
              />
            </View>
            {error ? <Text style={s.error}>{error}</Text> : null}
            {message ? <Text style={s.success}>{message}</Text> : null}
            <Pressable
              style={({ pressed }) => [s.button, pressed && { opacity: 0.82 }]}
              onPress={() => void save()}
              disabled={
                busy || next.length < 8 || (!settingPassword && !current)
              }
            >
              <Text style={s.buttonText}>
                {busy
                  ? "Saving…"
                  : settingPassword
                    ? "Set password"
                    : "Update password"}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function PasswordVisibilityToggle({
  visible,
  onPress,
  testID,
}: {
  visible: boolean;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={visible ? "Hide password" : "Show password"}
      accessibilityState={{ selected: visible }}
      hitSlop={8}
      style={s.passwordToggle}
      onPress={onPress}
    >
      <AntDesign
        name={visible ? "eye-invisible" : "eye"}
        size={19}
        color={colors.muted}
      />
    </Pressable>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.cream },
  page: { padding: 20, paddingBottom: 40 },
  back: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginBottom: 26,
  },
  backText: { color: colors.teal, fontSize: 12, fontWeight: "800" },
  eyebrow: {
    fontSize: 10,
    letterSpacing: 1.6,
    color: colors.teal,
    fontWeight: "800",
  },
  title: {
    fontFamily: type.title,
    fontSize: 22,
    lineHeight: 28,
    color: colors.ink,
    marginTop: 4,
  },
  description: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 10,
    marginBottom: 22,
  },
  card: {
    backgroundColor: colors.paper,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 18,
    ...shadow,
  },
  input: {
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 13,
    padding: 15,
    color: colors.ink,
    marginBottom: 11,
  },
  passwordField: { position: "relative", marginBottom: 11 },
  passwordInput: { marginBottom: 0, paddingRight: 50 },
  passwordToggle: {
    position: "absolute",
    right: 0,
    top: 0,
    width: 50,
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  button: {
    backgroundColor: colors.teal,
    borderRadius: 13,
    padding: 15,
    alignItems: "center",
    marginTop: 4,
  },
  buttonText: { color: colors.white, fontWeight: "800", fontSize: 12 },
  error: { color: colors.coral, fontSize: 11, marginBottom: 11 },
  success: { color: colors.teal, fontSize: 11, marginBottom: 11 },
});

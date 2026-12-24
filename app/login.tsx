import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState, type ComponentRef, type RefObject } from "react";
import { Image, ScrollView, Text, View, type TextInput } from "react-native";
import { GoogleSignIn, googleOAuthEnabled } from "../src/GoogleSignIn";
import { getPendingInvite } from "../src/pendingInvite";
import { useSession } from "../src/session";
import {
  Button,
  Card,
  Divider,
  ErrorNotice,
  Input,
  LinkText,
  Screen,
  useKeyboardShown,
  Stack,
  control,
  createStyles,
  radius,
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
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space[3],
  },
  logo: { width: control.md, height: control.md, borderRadius: radius.sm },
  brand: { ...type.title, color: c.ink },
  tagline: {
    ...type.meta,
    color: c.muted,
    textAlign: "center",
    marginTop: space[1],
  },
  eyebrow: {
    ...type.caption,
    color: c.muted,
    textTransform: "uppercase",
  },
  title: { ...type.title, color: c.ink },
  text: { ...type.meta, color: c.muted },
  orRow: { flexDirection: "row", alignItems: "center", gap: space[2] },
  orLine: { flex: 1 },
  orText: { ...type.caption, color: c.muted, letterSpacing: 0 },
}));

type FieldRef = RefObject<ComponentRef<typeof TextInput> | null>;
// Input spreads every TextInput prop onto the field and React 19 passes ref as
// a prop, but TextInputProps does not declare ref: hand it over untyped so
// "next" on the keyboard moves focus along the form.
const focusable = (ref: FieldRef) => ({ ref }) as object;

export default function Login() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const s = useStyles();
  const keyboardShown = useKeyboardShown();
  const emailInput = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);
  const { signIn, signInWithGoogle } = useSession();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
  }>({});
  const [error, setError] = useState("");
  const [verificationEmail, setVerificationEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const destination = async () => {
    if (
      typeof next === "string" &&
      next.startsWith("/") &&
      !next.startsWith("//")
    )
      return next;
    const token = await getPendingInvite();
    return token ? `/invite/${token}` : "/(tabs)";
  };
  const submit = async () => {
    if (busy) return;
    const e = email.trim();
    if (!e || !e.includes("@")) {
      setFieldErrors({ email: "Enter a valid email address." });
      return;
    }
    if (!password || password.length < 8) {
      setFieldErrors({ password: "Password must be at least 8 characters." });
      return;
    }
    if (mode === "register" && !name.trim()) {
      setFieldErrors({ name: "Enter your name." });
      return;
    }
    setFieldErrors({});
    setBusy(true);
    setError("");
    try {
      const result = await signIn(mode, {
        name: name.trim(),
        email: e,
        password,
      });
      if ("verification_required" in result) {
        setVerificationEmail(result.email);
        return;
      }
      router.replace(await destination());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  };
  const googleSignIn = async (idToken: string) => {
    setBusy(true);
    setError("");
    try {
      await signInWithGoogle(idToken);
      router.replace(await destination());
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Google sign-in could not be completed.",
      );
    } finally {
      setBusy(false);
    }
  };
  const switchMode = () => {
    setMode(mode === "login" ? "register" : "login");
    setFieldErrors({});
    setError("");
  };
  return (
    <Screen scroll={false}>
      <ScrollView
        contentContainerStyle={s.center}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        {!keyboardShown && (
          <View>
            <View style={s.brandRow}>
              <Image
                source={require("../assets/icon.png")}
                style={s.logo}
                accessibilityLabel="Settlr"
              />
              <Text style={s.brand} accessibilityRole="header">
                Settlr
              </Text>
            </View>
            <Text style={s.tagline}>Shared money, made clear.</Text>
          </View>
        )}
        <Card hero>
          <Stack gap={4}>
            <View>
              <Text style={s.eyebrow}>Welcome</Text>
              <Text style={s.title} accessibilityRole="header">
                {verificationEmail
                  ? "Verify your email"
                  : mode === "login"
                    ? "Good to see you"
                    : "Create your account"}
              </Text>
            </View>
            {verificationEmail ? (
              <>
                <Text style={s.text}>
                  We sent a verification link to {verificationEmail}. Open it,
                  then return here to sign in.
                </Text>
                <Stack align="center">
                  <LinkText
                    testID="auth-back-to-login"
                    label="Back to login"
                    onPress={() => {
                      setVerificationEmail("");
                      setMode("login");
                      setPassword("");
                    }}
                  />
                </Stack>
              </>
            ) : (
              <>
                <GoogleSignIn
                  busy={busy}
                  onToken={(token) => void googleSignIn(token)}
                  onError={setError}
                />
                {googleOAuthEnabled ? (
                  <View style={s.orRow}>
                    <View style={s.orLine}>
                      <Divider />
                    </View>
                    <Text style={s.orText}>or continue with email</Text>
                    <View style={s.orLine}>
                      <Divider />
                    </View>
                  </View>
                ) : null}
                {mode === "register" ? (
                  <Input
                    testID="register-name"
                    label="Your name"
                    value={name}
                    onChangeText={setName}
                    placeholder="Your name"
                    autoCapitalize="words"
                    autoComplete="name"
                    returnKeyType="next"
                    error={fieldErrors.name}
                    onSubmitEditing={() => emailInput.current?.focus()}
                  />
                ) : null}
                <Input
                  testID="auth-email"
                  {...focusable(emailInput)}
                  label="Email address"
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  keyboardType="email-address"
                  returnKeyType="next"
                  error={fieldErrors.email}
                  onSubmitEditing={() => passwordInput.current?.focus()}
                />
                <Input
                  testID="auth-password"
                  {...focusable(passwordInput)}
                  label="Password"
                  value={password}
                  onChangeText={setPassword}
                  placeholder="At least 8 characters"
                  secureTextEntry
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  returnKeyType="done"
                  error={fieldErrors.password}
                  onSubmitEditing={() => void submit()}
                />
                {error ? <ErrorNotice message={error} /> : null}
                <Button
                  testID="auth-submit"
                  label={mode === "login" ? "Sign in" : "Create account"}
                  variant="primary"
                  size="lg"
                  full
                  loading={busy}
                  onPress={() => void submit()}
                />
                <Stack gap={3} align="center">
                  <LinkText
                    testID="auth-mode-switch"
                    label={
                      mode === "login"
                        ? "New to Settlr? Create an account"
                        : "Already registered? Sign in"
                    }
                    onPress={switchMode}
                  />
                  {mode === "login" ? (
                    <LinkText
                      testID="auth-forgot-password"
                      label="Forgot your password?"
                      onPress={() => router.push("/forgot-password")}
                    />
                  ) : null}
                </Stack>
              </>
            )}
          </Stack>
        </Card>
      </ScrollView>
    </Screen>
  );
}

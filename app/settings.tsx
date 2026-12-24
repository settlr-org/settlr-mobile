import AntDesign from "@expo/vector-icons/AntDesign";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Text } from "react-native";
import { apiFetch } from "../src/api";
import { shareApiFile } from "../src/files";
import { useSession } from "../src/session";
import {
  Button,
  Card,
  ErrorNotice,
  ErrorState,
  Header,
  Input,
  ListRow,
  Screen,
  Section,
  SkeletonRows,
  Stack,
  Switch,
  createStyles,
  type,
  useConfirm,
  useTheme,
  useToast,
} from "../src/ui";

type Prefs = {
  email_enabled: boolean;
  push_enabled: boolean;
  friend_request_enabled: boolean;
  expense_enabled: boolean;
  settlement_enabled: boolean;
};
type Session = {
  id: string;
  user_agent: string;
  ip: string;
  created_at: string;
  last_used_at: string;
  expires_at: string;
  revoked_at?: string;
};
type Payment = {
  bank_qr_url: string;
  bank_name: string;
  payment_handle: string;
};

const prefLabels: [keyof Prefs, string][] = [
  ["email_enabled", "Email notifications"],
  ["push_enabled", "Push notifications"],
  ["friend_request_enabled", "Friend requests"],
  ["expense_enabled", "Expense updates"],
  ["settlement_enabled", "Settlement updates"],
];

const useStyles = createStyles((c) => ({
  text: { ...type.meta, color: c.muted },
}));

export default function Settings() {
  const { user, refresh, signOut } = useSession();
  const s = useStyles();
  const { colors } = useTheme();
  const toast = useToast();
  const confirm = useConfirm();
  const [prefs, setPrefs] = useState<Prefs>();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [payment, setPayment] = useState<Payment>();
  const [name, setName] = useState(user?.name || "");
  const [currency, setCurrency] = useState(user?.default_currency || "NPR");
  const [nameError, setNameError] = useState("");
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [profileBusy, setProfileBusy] = useState(false);
  const [busy, setBusy] = useState("");
  const load = useCallback(async () => {
    try {
      const [p, sess, pay] = await Promise.all([
        apiFetch<Prefs>("/api/v1/me/notification-preferences"),
        apiFetch<{ data: Session[] }>("/api/v1/auth/sessions"),
        apiFetch<Payment>("/api/v1/me/payment-info"),
      ]);
      setPrefs(p);
      setSessions(sess.data);
      setPayment(pay);
      setName(user?.name || "");
      setCurrency(user?.default_currency || "NPR");
      setError("");
      setLoaded(true);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to load settings.",
      );
    } finally {
      setLoading(false);
    }
  }, [user?.default_currency, user?.name]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  const saveProfile = async () => {
    if (profileBusy) return;
    if (!name.trim()) {
      setNameError("Name is required.");
      return;
    }
    setNameError("");
    setProfileBusy(true);
    try {
      await apiFetch("/api/v1/me", {
        method: "PATCH",
        body: JSON.stringify({
          name,
          email: user?.email,
          default_currency: currency,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      });
      await refresh();
      toast({ message: "Profile saved." });
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not save profile.",
      );
    } finally {
      setProfileBusy(false);
    }
  };
  const toggle = async (key: keyof Prefs) => {
    if (!prefs) return;
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    try {
      await apiFetch("/api/v1/me/notification-preferences", {
        method: "PATCH",
        body: JSON.stringify(next),
      });
    } catch (cause) {
      setPrefs(prefs);
      setError(
        cause instanceof Error ? cause.message : "Could not save preference.",
      );
    }
  };
  const run = async (
    key: string,
    action: () => Promise<unknown>,
    fallback: string,
    done?: string,
  ) => {
    if (busy) return;
    setBusy(key);
    try {
      await action();
      if (done) toast({ message: done });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : fallback);
    } finally {
      setBusy("");
    }
  };
  const leave = async () => {
    await signOut();
    router.replace("/login");
  };
  const deleteAccount = async () => {
    const ok = await confirm({
      title: "Delete your account?",
      description:
        "This permanently removes your Settlr account and cannot be undone.",
      confirmLabel: "Delete account",
      danger: true,
    });
    if (!ok) return;
    await run(
      "delete",
      async () => {
        await apiFetch("/api/v1/me", { method: "DELETE" });
        await leave();
      },
      "Could not delete your account.",
    );
  };

  if (loading && !loaded)
    return (
      <Screen>
        <Header back title="Settings" description="Your account" />
        <Card flush>
          <SkeletonRows count={5} />
        </Card>
      </Screen>
    );
  if (!loaded)
    return (
      <Screen>
        <Header back title="Settings" description="Your account" />
        <ErrorState
          message={error || "Unable to load settings."}
          retry={() => void load()}
        />
      </Screen>
    );

  return (
    <Screen onRefresh={load}>
      <Header
        back
        title="Settings"
        description={user?.email ? `Signed in as ${user.email}` : undefined}
      />
      {error ? <ErrorNotice message={error} retry={() => void load()} /> : null}

      <Section title="Your account">
        <Card>
          <Stack gap={3}>
            <Input
              testID="settings-name"
              label="Name"
              value={name}
              onChangeText={setName}
              error={nameError}
              autoCapitalize="words"
            />
            <Input
              testID="settings-currency"
              label="Default currency"
              value={currency}
              onChangeText={setCurrency}
              autoCapitalize="characters"
              hint="Three-letter code, like NPR"
            />
            <Button
              testID="settings-profile-submit"
              label="Save profile"
              variant="primary"
              loading={profileBusy}
              onPress={() => void saveProfile()}
            />
          </Stack>
        </Card>
      </Section>

      <Section title="Payment details">
        <Card>
          <PaymentEditor payment={payment} onSaved={load} />
        </Card>
      </Section>

      <Section title="Notifications">
        <Card>
          <Stack gap={2}>
            {prefs
              ? prefLabels.map(([key, label]) => (
                  <Switch
                    key={key}
                    testID={`settings-notification-${key}`}
                    label={label}
                    value={prefs[key]}
                    onChange={() => void toggle(key)}
                  />
                ))
              : null}
          </Stack>
        </Card>
      </Section>

      <Section title="Security">
        <Card flush>
          <ListRow
            leading={
              <AntDesign name="lock" size={18} color={colors.primaryStrong} />
            }
            title={user?.has_password ? "Change password" : "Set a password"}
            meta="Use email and password alongside Google."
            onPress={() => router.push("/password")}
            testID="settings-password"
          />
          <ListRow
            leading={
              <AntDesign name="mail" size={18} color={colors.primaryStrong} />
            }
            title="Resend verification email"
            meta={user?.email_verified ? "Your email is verified" : user?.email}
            trailing={
              <Button
                testID="settings-resend-verification"
                label="Resend"
                size="sm"
                loading={busy === "verify"}
                onPress={() =>
                  void run(
                    "verify",
                    () =>
                      apiFetch("/api/v1/auth/resend-verification", {
                        method: "POST",
                      }),
                    "Could not send the verification email.",
                    "Verification email sent.",
                  )
                }
              />
            }
            last
          />
        </Card>
      </Section>

      <Section title="Active sessions" meta={`${sessions.length} signed in`}>
        <Card flush>
          {sessions.map((item, i) => (
            <ListRow
              key={item.id}
              title={item.user_agent || "Settlr session"}
              meta={`${item.ip} · last active ${new Date(
                item.last_used_at,
              ).toLocaleString()}`}
              trailing={
                <Button
                  label="Revoke"
                  size="sm"
                  variant="danger"
                  loading={busy === `session-${item.id}`}
                  onPress={() =>
                    void run(
                      `session-${item.id}`,
                      () =>
                        apiFetch(`/api/v1/auth/sessions/${item.id}`, {
                          method: "DELETE",
                        }).then(load),
                      "Could not revoke this session.",
                    )
                  }
                />
              }
              last={i === sessions.length - 1}
            />
          ))}
        </Card>
        <Button
          testID="settings-sign-out-others"
          label="Sign out other sessions"
          loading={busy === "others"}
          onPress={() =>
            void run(
              "others",
              () =>
                apiFetch("/api/v1/auth/sessions", { method: "DELETE" }).then(
                  load,
                ),
              "Could not sign out other sessions.",
              "Other sessions signed out.",
            )
          }
        />
      </Section>

      <Section title="Your data">
        <Card>
          <Stack gap={3}>
            <Text style={s.text}>
              Export a portable copy of your Settlr data.
            </Text>
            <Stack row gap={2}>
              <Button
                label="Export CSV"
                icon="download"
                style={{ flex: 1 }}
                loading={busy === "csv"}
                onPress={() =>
                  void run(
                    "csv",
                    () =>
                      shareApiFile("/api/v1/me/export.csv", "settlr-data.csv"),
                    "Could not export data.",
                  )
                }
              />
              <Button
                label="Export JSON"
                icon="download"
                style={{ flex: 1 }}
                loading={busy === "json"}
                onPress={() =>
                  void run(
                    "json",
                    () =>
                      shareApiFile(
                        "/api/v1/me/export.json",
                        "settlr-data.json",
                      ),
                    "Could not export data.",
                  )
                }
              />
            </Stack>
          </Stack>
        </Card>
      </Section>

      <Button
        testID="settings-sign-out"
        label="Sign out"
        icon="logout"
        loading={busy === "leave"}
        onPress={() => void run("leave", leave, "Could not sign out.")}
      />

      <Section title="Danger zone">
        <Card>
          <Stack gap={3}>
            <Text style={s.text}>
              Deleting your account removes your groups, wallet and history for
              good.
            </Text>
            <Button
              testID="settings-delete-account"
              label="Delete account"
              variant="danger"
              loading={busy === "delete"}
              onPress={() => void deleteAccount()}
            />
          </Stack>
        </Card>
      </Section>
    </Screen>
  );
}

function PaymentEditor({
  payment,
  onSaved,
}: {
  payment?: Payment;
  onSaved: () => Promise<void>;
}) {
  const toast = useToast();
  const [bank, setBank] = useState(payment?.bank_name || "");
  const [handle, setHandle] = useState(payment?.payment_handle || "");
  const [qr, setQr] = useState(payment?.bank_qr_url || "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await apiFetch("/api/v1/me/payment-info", {
        method: "PUT",
        body: JSON.stringify({
          bank_name: bank,
          payment_handle: handle,
          bank_qr_url: qr,
        }),
      });
      await onSaved();
      setError("");
      toast({ message: "Payment details saved." });
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not save payment details.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <Stack gap={3}>
      <Input
        label="Bank"
        testID="settings-bank"
        value={bank}
        onChangeText={setBank}
        placeholder="Bank name"
        optional
      />
      <Input
        label="Payment handle"
        testID="settings-payment-handle"
        value={handle}
        onChangeText={setHandle}
        placeholder="Wallet or account handle"
        autoCapitalize="none"
        optional
      />
      <Input
        label="QR image URL"
        testID="settings-qr-url"
        value={qr}
        onChangeText={setQr}
        placeholder="https://"
        autoCapitalize="none"
        keyboardType="url"
        optional
      />
      {error ? <ErrorNotice message={error} /> : null}
      <Button
        testID="settings-payment-submit"
        label="Save payment details"
        variant="primary"
        loading={busy}
        onPress={() => void save()}
      />
    </Stack>
  );
}

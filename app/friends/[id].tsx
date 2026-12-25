import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Linking, Text, View } from "react-native";
import { apiFetch } from "../../src/api";
import { useScreenData } from "../../src/screenData";
import {
  Amount,
  Avatar,
  Button,
  Card,
  ConfirmAction,
  ErrorNotice,
  ErrorState,
  Header,
  ListRow,
  Screen,
  Section,
  SkeletonRows,
  Stack,
  createStyles,
  space,
  type,
} from "../../src/ui";

type Person = { id: string; name: string; email?: string };
type Ledger = {
  group_id: string;
  group_name?: string;
  balance?: number;
  currency?: string;
};
type Payment = {
  bank_name?: string;
  payment_handle?: string;
  bank_qr_url?: string;
};

const useStyles = createStyles((c) => ({
  hero: { flexDirection: "row", alignItems: "center", gap: space[4] },
  heroCopy: { flex: 1, minWidth: 0, gap: 2 },
  name: { ...type.title, color: c.ink },
  meta: { ...type.meta, color: c.muted },
  label: { ...type.meta, fontWeight: "600", color: c.ink },
  balance: { gap: space[1], marginTop: space[4] },
}));

const balanceSentence = (balance: number, name: string) =>
  balance > 0
    ? `${name} owes you`
    : balance < 0
      ? `You owe ${name}`
      : "You are settled up";

export default function FriendDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const s = useStyles();
  const [error, setError] = useState("");
  const [requested, setRequested] = useState(false);
  const [busy, setBusy] = useState(false);
  const {
    data,
    loading,
    error: loadError,
    reload: load,
  } = useScreenData(
    async () => {
      const person = await apiFetch<Person>(`/api/v1/users/${id}`);
      const [l, pay] = await Promise.allSettled([
        apiFetch<Ledger>(`/api/v1/friends/${id}/ledger`),
        apiFetch<Payment>(`/api/v1/users/${id}/payment-info`),
      ]);
      return {
        person,
        ledger: l.status === "fulfilled" ? l.value : undefined,
        payment: pay.status === "fulfilled" ? pay.value : undefined,
      };
    },
    [id],
    "Could not load friend.",
  );
  const person = data?.person;
  const ledger = data?.ledger;
  const payment = data?.payment;

  const requestFriend = async () => {
    if (busy || requested) return;
    setBusy(true);
    try {
      await apiFetch(`/api/v1/friends/${id}/request`, { method: "POST" });
      setRequested(true);
      setError("");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not send request.",
      );
    } finally {
      setBusy(false);
    }
  };

  if (loading && !person)
    return (
      <Screen>
        <Header back small title="Friend" />
        <Card flush>
          <SkeletonRows count={3} />
        </Card>
      </Screen>
    );
  if (!person) {
    // A missing record gets a way back instead of Retry.
    const notFound = !loadError || /not found/i.test(loadError);
    return (
      <Screen>
        <Header back small title="Friend" />
        <ErrorState
          message={loadError || "Person not found."}
          retry={notFound ? undefined : () => void load()}
          back={{
            label: "Back to friends",
            onPress: () =>
              notFound ? router.replace("/(tabs)/friends") : router.back(),
          }}
        />
      </Screen>
    );
  }

  const primary = ledger ? (
    ledger.group_id ? (
      <Button
        testID="friend-open-ledger"
        label="Open ledger"
        variant="primary"
        icon="swap"
        full
        onPress={() => router.push(`/groups/${ledger.group_id}`)}
      />
    ) : undefined
  ) : (
    <Button
      testID="friend-request"
      label={requested ? "Request sent" : "Add friend"}
      variant="primary"
      icon="user-add"
      full
      loading={busy}
      disabled={requested}
      onPress={() => void requestFriend()}
    />
  );

  return (
    <Screen onRefresh={load} footer={primary}>
      <Header
        back
        small
        eyebrow={ledger ? "Connected friend" : "Settlr member"}
        title={person.name}
      />
      {error ? <ErrorNotice message={error} retry={() => void load()} /> : null}
      {loadError ? (
        <ErrorNotice message={loadError} retry={() => void load()} />
      ) : null}
      <Card hero>
        <View style={s.hero}>
          <Avatar name={person.name} size={56} tone="brand" />
          <View style={s.heroCopy}>
            <Text style={s.name} numberOfLines={1}>
              {person.name}
            </Text>
            <Text style={s.meta} numberOfLines={1}>
              {ledger
                ? person.email || "Connected on Settlr"
                : "Not connected yet. Send a request to share a direct ledger."}
            </Text>
          </View>
        </View>
        {ledger ? (
          <View style={s.balance}>
            <Text style={s.label}>Direct balance</Text>
            {ledger.balance === undefined ? (
              <Text style={s.meta}>No direct balance yet.</Text>
            ) : (
              <>
                <Amount
                  minor={ledger.balance}
                  currency={ledger.currency || "NPR"}
                  tone="auto"
                  sign="auto"
                  size="display"
                />
                <Text style={s.meta}>
                  {balanceSentence(ledger.balance, person.name)}
                  {ledger.group_name ? ` · ${ledger.group_name}` : ""}
                </Text>
              </>
            )}
          </View>
        ) : null}
      </Card>
      {ledger ? (
        <Section title="Direct ledger">
          <Card flush>
            <ListRow
              title={ledger.group_name || "Shared ledger"}
              meta="Direct expenses and settlements between you"
              trailing={
                ledger.balance !== undefined ? (
                  <Amount
                    minor={ledger.balance}
                    currency={ledger.currency || "NPR"}
                    tone="auto"
                    sign="auto"
                  />
                ) : undefined
              }
              onPress={
                ledger.group_id
                  ? () => router.push(`/groups/${ledger.group_id}`)
                  : undefined
              }
              last
            />
          </Card>
        </Section>
      ) : null}
      {ledger ? (
        <Section title="Payment details">
          <Card flush>
            <ListRow
              title={payment?.bank_name || "No bank shared"}
              meta={payment?.payment_handle || "No payment handle shared"}
              trailing={
                payment?.bank_qr_url ? (
                  <Button
                    testID="friend-payment-qr"
                    label="Open payment QR"
                    size="sm"
                    icon="qrcode"
                    onPress={() =>
                      void Linking.openURL(payment.bank_qr_url!).catch(() =>
                        setError("Could not open this payment QR."),
                      )
                    }
                  />
                ) : undefined
              }
              last
            />
          </Card>
        </Section>
      ) : null}
      {ledger ? (
        <Section title="Danger zone">
          <Card>
            <Stack row gap={2}>
              <ConfirmAction
                title="Remove friend?"
                description="Their direct ledger remains in your history."
                label="Remove"
                onConfirm={async () => {
                  await apiFetch(`/api/v1/friends/${id}`, {
                    method: "DELETE",
                  });
                  router.replace("/(tabs)/friends");
                }}
              >
                {(open) => (
                  <Button
                    label="Remove friend"
                    variant="danger"
                    style={{ flex: 1 }}
                    onPress={open}
                  />
                )}
              </ConfirmAction>
              <ConfirmAction
                title="Block friend?"
                description="They will no longer be able to send requests."
                label="Block"
                onConfirm={async () => {
                  await apiFetch(`/api/v1/friends/${id}/block`, {
                    method: "POST",
                  });
                  router.replace("/(tabs)/friends");
                }}
              >
                {(open) => (
                  <Button
                    label="Block friend"
                    variant="danger"
                    style={{ flex: 1 }}
                    onPress={open}
                  />
                )}
              </ConfirmAction>
            </Stack>
          </Card>
        </Section>
      ) : null}
    </Screen>
  );
}

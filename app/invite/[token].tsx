import AntDesign from "@expo/vector-icons/AntDesign";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { apiFetch, ApiError } from "../../src/api";
import { clearPendingInvite, savePendingInvite } from "../../src/pendingInvite";
import { useSession } from "../../src/session";
import {
  Button,
  Card,
  ErrorNotice,
  Header,
  Screen,
  createStyles,
  radius,
  space,
  type,
  useTheme,
} from "../../src/ui";

const useStyles = createStyles((c) => ({
  hero: { alignItems: "center", gap: space[3] },
  glyph: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: c.brandSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { ...type.title, color: c.ink, textAlign: "center" },
  text: { ...type.meta, color: c.muted, textAlign: "center" },
}));

export default function Invite() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const { user } = useSession();
  const s = useStyles();
  const { colors } = useTheme();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (token) void savePendingInvite(token);
  }, [token]);
  const accept = async () => {
    if (!user) {
      router.replace(`/login?next=${encodeURIComponent(`/invite/${token}`)}`);
      return;
    }
    setBusy(true);
    try {
      try {
        const result = await apiFetch<{ group_id: string }>(
          `/api/v1/invites/${encodeURIComponent(token)}/accept`,
          { method: "POST" },
        );
        await clearPendingInvite();
        router.replace(`/groups/${result.group_id}`);
      } catch (groupError) {
        if (!(groupError instanceof ApiError) || groupError.status !== 404)
          throw groupError;
        const result = await apiFetch<{ user_id: string }>(
          `/api/v1/friend-invites/${encodeURIComponent(token)}/accept`,
          { method: "POST" },
        );
        await clearPendingInvite();
        router.replace(`/friends/${result.user_id}`);
      }
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "This invite is invalid or expired.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen
      footer={
        <Button
          label={user ? "Accept invitation" : "Sign in to accept"}
          variant="primary"
          full
          loading={busy}
          onPress={() => void accept()}
        />
      }
    >
      <Header back small eyebrow="Invitation" title="You’re invited" />
      <Card hero>
        <View style={s.hero}>
          <View style={s.glyph}>
            <AntDesign name="mail" size={24} color={colors.primary} />
          </View>
          <Text style={s.title}>You’re invited</Text>
          <Text style={s.text}>
            Accept this invitation to start sharing on Settlr.
            {user ? "" : " Sign in first and we will bring you back here."}
          </Text>
        </View>
      </Card>
      {error ? <ErrorNotice message={error} /> : null}
    </Screen>
  );
}

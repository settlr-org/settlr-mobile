import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { apiFetch } from "../src/api";
import { getPendingInvite } from "../src/pendingInvite";
import {
  Button,
  Card,
  ErrorNotice,
  Screen,
  Skeleton,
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

export default function VerifyEmail() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  const s = useStyles();
  const [state, setState] = useState<"loading" | "done" | "error">("loading");
  const [error, setError] = useState("");
  useEffect(() => {
    if (!token) {
      setError("This verification link is missing its token.");
      setState("error");
      return;
    }
    apiFetch("/api/v1/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ token }),
    })
      .then(() => setState("done"))
      .catch((cause: unknown) => {
        setError(
          cause instanceof Error
            ? cause.message
            : "This verification link is invalid or expired.",
        );
        setState("error");
      });
  }, [token]);
  return (
    <Screen scroll={false}>
      <ScrollView
        contentContainerStyle={s.center}
        showsVerticalScrollIndicator={false}
      >
        <Text style={s.brand} accessibilityRole="header">
          Settlr
        </Text>
        <Card hero>
          <Stack gap={4}>
            <View>
              <Text style={s.eyebrow}>Email verification</Text>
              <Text style={s.title} accessibilityRole="header">
                {state === "done" ? "Email verified" : "Verify your email"}
              </Text>
            </View>
            <Text style={s.text}>
              {state === "done"
                ? "You can now sign in to Settlr."
                : "We are confirming your email address."}
            </Text>
            {state === "loading" ? (
              <View
                accessibilityRole="progressbar"
                accessibilityLabel="Confirming"
              >
                <Skeleton width="60%" height={12} />
              </View>
            ) : null}
            {state === "error" ? <ErrorNotice message={error} /> : null}
            {state !== "loading" ? (
              <Button
                label="Go to sign in"
                variant="primary"
                size="lg"
                full
                onPress={() =>
                  void getPendingInvite().then((invite) =>
                    router.replace(
                      invite ? `/login?next=/invite/${invite}` : "/login",
                    ),
                  )
                }
              />
            ) : null}
          </Stack>
        </Card>
      </ScrollView>
    </Screen>
  );
}

import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Text } from "react-native";
import { apiFetch } from "../../src/api";
import { useSession } from "../../src/session";
import type { Notification } from "../../src/types";
import {
  Avatar,
  Badge,
  Card,
  ErrorNotice,
  Header,
  ListRow,
  Screen,
  Section,
  createStyles,
  type,
  useTheme,
} from "../../src/ui";
import AntDesign from "@expo/vector-icons/AntDesign";

const items = [
  {
    label: "Friends",
    icon: "team",
    href: "/friends",
    hint: "Balances between you and people",
  },
  {
    label: "Personal",
    icon: "pie-chart",
    href: "/personal",
    hint: "Budgets, planned payments, reports",
  },
  {
    label: "Invites",
    icon: "mail",
    href: "/invites",
    hint: "Group invitations",
  },
  { label: "Search", icon: "search", href: "/search" },
  { label: "Notifications", icon: "bell", href: "/notifications" },
  { label: "Settings", icon: "setting", href: "/settings" },
] as const;

const useStyles = createStyles((c) => ({
  footer: { ...type.caption, textAlign: "center", color: c.muted },
}));

export default function More() {
  const { user } = useSession();
  const { colors } = useTheme();
  const s = useStyles();
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      const response = await apiFetch<{
        data: Notification[];
        unread_count: number;
      }>("/api/v1/notifications?limit=1");
      setUnread(response.unread_count);
      setError("");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not load notification status.",
      );
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  return (
    <Screen>
      <Header title="More" />
      {error ? <ErrorNotice message={error} retry={() => void load()} /> : null}
      <Card flush>
        <ListRow
          leading={
            <Avatar name={user?.name || "Settlr user"} size={44} tone="brand" />
          }
          title={user?.name || "Settlr user"}
          meta={user?.email}
          onPress={() => router.push("/settings")}
          testID="more-profile"
          last
        />
      </Card>
      <Section>
        <Card flush>
          {items.map((item, i) => (
            <ListRow
              key={item.href}
              leading={
                <AntDesign
                  name={item.icon}
                  size={18}
                  color={colors.primaryStrong}
                />
              }
              title={item.label}
              meta={"hint" in item ? item.hint : undefined}
              trailing={
                item.label === "Notifications" && unread ? (
                  <Badge tone="brand">{String(unread)}</Badge>
                ) : undefined
              }
              onPress={() => router.push(item.href)}
              testID={`more-${item.label.toLowerCase()}`}
              last={i === items.length - 1}
            />
          ))}
        </Card>
      </Section>
      <Text style={s.footer}>Settlr</Text>
    </Screen>
  );
}

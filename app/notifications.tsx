import AntDesign from "@expo/vector-icons/AntDesign";
import { useState } from "react";
import { Text } from "react-native";
import { apiFetch } from "../src/api";
import { useScreenData } from "../src/screenData";
import { shortDateTime, type Notification } from "../src/types";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorNotice,
  ErrorState,
  Header,
  ListRow,
  Screen,
  SkeletonRows,
  Stack,
  createStyles,
  type,
  useTheme,
} from "../src/ui";

const useStyles = createStyles((c) => ({
  when: { ...type.caption, color: c.muted, letterSpacing: 0 },
}));

const iconFor = (kind: string) =>
  kind.includes("FRIEND")
    ? "team"
    : kind.includes("SETTLEMENT")
      ? "swap"
      : "dollar";

export default function Notifications() {
  const s = useStyles();
  const { colors } = useTheme();
  const [error, setError] = useState("");
  const [marking, setMarking] = useState(false);
  const {
    data: inbox,
    loading,
    error: loadError,
    reload: load,
  } = useScreenData(
    () =>
      apiFetch<{ data: Notification[]; unread_count: number }>(
        "/api/v1/notifications?limit=100",
      ),
    [],
    "Unable to load notifications.",
  );
  const items = inbox?.data ?? [];
  const unread = inbox?.unread_count ?? 0;
  const read = async (id?: string) => {
    if (!id) setMarking(true);
    try {
      await apiFetch(
        id
          ? `/api/v1/notifications/${id}/read`
          : "/api/v1/notifications/read-all",
        { method: "POST" },
      );
      await load();
      setError("");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not mark as read.",
      );
    } finally {
      if (!id) setMarking(false);
    }
  };
  return (
    <Screen onRefresh={load}>
      <Header
        back
        title="Notifications"
        description="Invites, expenses, settlements, and requests."
        action={
          unread ? (
            <Button
              label="Mark all read"
              size="sm"
              loading={marking}
              onPress={() => void read()}
            />
          ) : undefined
        }
      />
      {error ? <ErrorNotice message={error} /> : null}
      {loadError && inbox ? (
        <ErrorNotice message={loadError} retry={() => void load()} />
      ) : null}
      <Card flush>
        {loading && !inbox ? (
          <SkeletonRows count={6} />
        ) : loadError && !inbox ? (
          <ErrorState message={loadError} retry={() => void load()} />
        ) : items.length ? (
          items.map((item, i) => (
            <ListRow
              key={item.id}
              leading={
                <AntDesign
                  name={iconFor(item.type)}
                  size={18}
                  color={colors.primaryStrong}
                />
              }
              title={item.title}
              meta={item.body}
              trailing={
                <Stack gap={1} align="flex-end">
                  <Text style={s.when}>{shortDateTime(item.created_at)}</Text>
                  {!item.read_at ? <Badge tone="brand">New</Badge> : null}
                </Stack>
              }
              onPress={item.read_at ? undefined : () => void read(item.id)}
              chevron={false}
              accessibilityLabel={`${item.title}, ${item.body}${
                item.read_at ? "" : ", unread"
              }`}
              last={i === items.length - 1}
            />
          ))
        ) : (
          <EmptyState
            icon="bell"
            title="Your inbox is clear"
            text="New updates will appear here."
          />
        )}
      </Card>
    </Screen>
  );
}

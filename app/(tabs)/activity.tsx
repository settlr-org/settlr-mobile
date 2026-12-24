import AntDesign from "@expo/vector-icons/AntDesign";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { apiFetch } from "../../src/api";
import { colors } from "../../src/theme";
import { SafeAreaView } from "react-native-safe-area-context";
import { Empty, ErrorNotice, PageTitle } from "../../src/ui";
type Event = {
  id: string;
  type: string;
  created_at: string;
  payload?: { description?: string };
};
const readableType = (value: string) =>
  value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
const eventIcon = (value: string) => {
  const type = value.toLowerCase();
  if (type.includes("settle") || type.includes("payment")) return "swap";
  if (type.includes("expense")) return "wallet";
  if (type.includes("member") || type.includes("group")) return "team";
  return "notification";
};
const dateLabel = (value: string) => {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString(undefined, { month: "long", day: "numeric" });
};
export default function Activity() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      setEvents(
        (await apiFetch<{ data: Event[] }>("/api/v1/activity?limit=100")).data,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load activity.");
    } finally {
      setLoading(false);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  const groupedEvents = events.reduce<Record<string, Event[]>>(
    (groups, event) => {
      const label = dateLabel(event.created_at);
      groups[label] = [...(groups[label] ?? []), event];
      return groups;
    },
    {},
  );
  return (
    <SafeAreaView style={s.safe} edges={["top"]}>
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={load}
            tintColor={colors.teal}
          />
        }
        contentContainerStyle={s.page}
        showsVerticalScrollIndicator={false}
      >
        <PageTitle
          eyebrow="HISTORY"
          title="Activity"
          description="Everything your groups have shared."
        />
        {error ? (
          <ErrorNotice message={error} retry={() => void load()} />
        ) : null}
        {loading ? (
          <ActivityIndicator style={{ marginTop: 30 }} color={colors.teal} />
        ) : (
          Object.entries(groupedEvents).map(([day, dayEvents]) => (
            <View key={day} style={s.dayGroup}>
              <Text style={s.day}>{day}</Text>
              {dayEvents.map((e) => (
                <View style={s.item} key={e.id}>
                  <View style={s.icon}>
                    <AntDesign
                      name={eventIcon(e.type)}
                      size={17}
                      color={colors.teal}
                    />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={s.name} numberOfLines={2}>
                      {e.payload?.description || readableType(e.type)}
                    </Text>
                    {e.payload?.description ? (
                      <Text style={s.detail}>{readableType(e.type)}</Text>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
          ))
        )}
        {!loading && !events.length ? (
          <Empty
            icon="profile"
            title="No activity yet"
            text="Expenses and settlements will appear here."
          />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.cream },
  page: { padding: 12, paddingBottom: 72 },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  dayGroup: { marginTop: 16 },
  day: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.7,
    textTransform: "uppercase",
    marginBottom: 2,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: colors.sage,
    alignItems: "center",
    justifyContent: "center",
  },
  name: {
    fontWeight: "800",
    fontSize: 13,
    lineHeight: 18,
    color: colors.ink,
  },
  detail: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 3,
  },
});

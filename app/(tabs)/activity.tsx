import AntDesign from "@expo/vector-icons/AntDesign";
import { useState } from "react";
import { apiFetch } from "../../src/api";
import { useScreenData } from "../../src/screenData";
import { shortDateTime, type ActivityEvent } from "../../src/types";
import {
  Card,
  EmptyState,
  ErrorNotice,
  ErrorState,
  Header,
  ListRow,
  Screen,
  Section,
  Sheet,
  SkeletonRows,
  useTheme,
} from "../../src/ui";

type Event = ActivityEvent;

const readableType = (value: string) =>
  value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
const eventIcon = (value: string) => {
  const kind = value.toLowerCase();
  if (kind.includes("settle") || kind.includes("payment")) return "swap";
  if (kind.includes("expense")) return "wallet";
  if (kind.includes("member") || kind.includes("group")) return "team";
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
const description = (event: Event) => {
  const value = event.payload?.description;
  return typeof value === "string" && value ? value : "";
};
const readableValue = (value: unknown) =>
  typeof value === "string"
    ? value
    : typeof value === "number" || typeof value === "boolean"
      ? String(value)
      : JSON.stringify(value);

export default function Activity() {
  const { colors } = useTheme();
  const [open, setOpen] = useState<Event | null>(null);
  const {
    data,
    loading,
    error,
    reload: load,
  } = useScreenData(
    () => apiFetch<{ data: Event[] }>("/api/v1/activity?limit=100"),
    [],
    "Could not load activity.",
  );
  const events = data?.data ?? [];
  const groupedEvents = events.reduce<Record<string, Event[]>>(
    (groups, event) => {
      const label = dateLabel(event.created_at);
      groups[label] = [...(groups[label] ?? []), event];
      return groups;
    },
    {},
  );
  const details = open
    ? [
        { label: "What", value: readableType(open.type) },
        { label: "When", value: shortDateTime(open.created_at) },
        ...Object.entries(open.payload ?? {})
          .filter(([key]) => key !== "description")
          .map(([key, value]) => ({
            label: readableType(key),
            value: readableValue(value),
          })),
      ]
    : [];
  return (
    <Screen onRefresh={load}>
      <Header
        title="Activity"
        description="Everything your groups have shared."
      />
      {error && data ? (
        <ErrorNotice message={error} retry={() => void load()} />
      ) : null}
      {loading && !data ? (
        <Card flush>
          <SkeletonRows count={6} />
        </Card>
      ) : error && !data ? (
        <ErrorState message={error} retry={() => void load()} />
      ) : events.length ? (
        Object.entries(groupedEvents).map(([day, dayEvents]) => (
          <Section key={day} title={day}>
            <Card flush>
              {dayEvents.map((e, i) => (
                <ListRow
                  key={e.id}
                  leading={
                    <AntDesign
                      name={eventIcon(e.type)}
                      size={18}
                      color={colors.primaryStrong}
                    />
                  }
                  title={description(e) || readableType(e.type)}
                  meta={
                    description(e)
                      ? readableType(e.type)
                      : shortDateTime(e.created_at)
                  }
                  onPress={() => setOpen(e)}
                  last={i === dayEvents.length - 1}
                />
              ))}
            </Card>
          </Section>
        ))
      ) : (
        <EmptyState
          icon="profile"
          title="No activity yet"
          text="Expenses and settlements will appear here."
        />
      )}
      <Sheet
        visible={open !== null}
        title={open ? description(open) || readableType(open.type) : ""}
        description={open && description(open) ? readableType(open.type) : ""}
        onClose={() => setOpen(null)}
        testID="activity-detail"
      >
        <Card flush>
          {details.map((row, i) => (
            <ListRow
              key={row.label}
              title={row.label}
              meta={row.value}
              last={i === details.length - 1}
            />
          ))}
        </Card>
      </Sheet>
    </Screen>
  );
}

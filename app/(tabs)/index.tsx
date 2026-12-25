import AntDesign from "@expo/vector-icons/AntDesign";
import { router } from "expo-router";
import { ScrollView, Text, View } from "react-native";
import { apiFetch } from "../../src/api";
import { useScreenData } from "../../src/screenData";
import { useSession } from "../../src/session";
import type { Balance, GroupBalance } from "../../src/types";
import {
  Amount,
  Avatar,
  Button,
  Card,
  createStyles,
  EmptyState,
  ErrorNotice,
  ErrorState,
  formatAmount,
  Header,
  LinkText,
  ListRow,
  radius,
  Screen,
  Section,
  SkeletonRows,
  space,
  Stack,
  Stat,
  type,
  useTheme,
} from "../../src/ui";

type Activity = {
  id: string;
  type: string;
  created_at: string;
  group_id?: string;
  payload?: { description?: string };
};
type Group = { id: string; name: string; currency: string; group_type: string };

const readableType = (value: string) =>
  value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
const shortDate = (value: string) =>
  new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });

function netSentence(net: number, currency: string) {
  if (net > 0) return `You are owed ${formatAmount(net, currency)} in total`;
  if (net < 0)
    return `You owe ${formatAmount(Math.abs(net), currency)} in total`;
  return "All settled — no one owes anything";
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

const activityIcon = (kind: string) =>
  kind.includes("SETTLE") || kind.includes("PAY")
    ? "swap"
    : kind.includes("EXPENSE")
      ? "wallet"
      : "team";

const useStyles = createStyles((c) => ({
  bandEyebrow: {
    ...type.caption,
    color: c.bandEyebrow,
    textTransform: "uppercase",
  },
  bandSentence: { ...type.body, fontWeight: "600", color: c.bandText },
  bandMeta: { ...type.meta, color: c.bandMuted },
  bandLine: { height: 1, backgroundColor: c.bandLine },
  strip: { gap: space[3], paddingRight: space[4] },
  stripCard: { width: 168, gap: space[3] },
  stripName: { ...type.body, fontWeight: "600", color: c.ink },
  stripMeta: { ...type.meta, color: c.muted },
  iconSquare: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: c.brandSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  walletTitle: { ...type.heading, color: c.ink },
  walletMeta: { ...type.meta, color: c.muted },
}));

export default function Home() {
  const { user } = useSession();
  const { colors } = useTheme();
  const s = useStyles();
  const { data, loading, error, reload } = useScreenData(
    async () => {
      const [balance, groups, activity] = await Promise.all([
        apiFetch<Balance>("/api/v1/me/balances"),
        apiFetch<{ data: Group[] }>("/api/v1/groups").catch(() => ({
          data: [] as Group[],
        })),
        apiFetch<{ data: Activity[] }>("/api/v1/activity?limit=5").catch(
          () => ({ data: [] as Activity[] }),
        ),
      ]);
      return {
        balance,
        groupCount: groups.data.length,
        groups: groups.data.slice(0, 4),
        activity: activity.data,
      };
    },
    [],
    "Could not load overview.",
  );

  const name = user?.name || "You";
  const header = (
    <Header
      eyebrow={`${greeting()}, ${name}`}
      title="Home"
      action={
        <View accessible accessibilityLabel={`Signed in as ${name}`}>
          <Avatar name={name} size={40} tone="brand" />
        </View>
      }
    />
  );

  if (loading)
    return (
      <Screen>
        {header}
        <Card flush>
          <SkeletonRows count={4} />
        </Card>
      </Screen>
    );
  if (!data)
    return (
      <Screen onRefresh={reload}>
        {header}
        <ErrorState message={error} retry={() => void reload()} />
      </Screen>
    );

  const { balance, groups, groupCount, activity } = data;
  const currency = balance.currency || "NPR";
  const net = balance.summary.net_balance || 0;
  const owed = balance.summary.you_are_owed || 0;
  const owe = balance.summary.you_owe || 0;
  const groupBalances = Object.fromEntries(
    (balance.data ?? []).map((row: GroupBalance) => [row.group_id, row]),
  ) as Record<string, GroupBalance>;

  return (
    <Screen onRefresh={reload} testID="home">
      {header}
      {error ? (
        <ErrorNotice message={error} retry={() => void reload()} />
      ) : null}

      <Card tone="band" hero accessibilityLabel={netSentence(net, currency)}>
        <Stack gap={2}>
          <Stack row align="center" justify="space-between">
            <Text style={s.bandEyebrow}>NET BALANCE</Text>
            <AntDesign name="wallet" size={18} color={colors.bandMuted} />
          </Stack>
          <Amount
            minor={net}
            currency={currency}
            size="display"
            sign="always"
            onBand
            testID="home-net"
          />
          <Text style={s.bandSentence}>{netSentence(net, currency)}</Text>
          <Text style={s.bandMeta}>
            Across {groupCount} active group{groupCount === 1 ? "" : "s"}
          </Text>
        </Stack>
        <View style={[s.bandLine, { marginVertical: space[4] }]} />
        <Stack row gap={4}>
          <Stat
            label="You are owed"
            hint="Others owe you"
            onBand
            style={{ flex: 1 }}
            value={
              <Amount
                minor={owed}
                currency={currency}
                size="title"
                onBand
                testID="home-owed"
              />
            }
          />
          <Stat
            label="You owe"
            hint="You owe others"
            onBand
            style={{ flex: 1 }}
            value={
              <Amount
                minor={owe}
                currency={currency}
                size="title"
                onBand
                testID="home-owe"
              />
            }
          />
        </Stack>
      </Card>

      {groupCount === 0 ? (
        <Card>
          <EmptyState
            icon="team"
            title="Create your first group"
            text="Start with a home, a trip or any shared expense. Add members, then record your first expense."
            action={
              <Button
                label="New group"
                variant="primary"
                icon="plus"
                onPress={() => router.push("/(tabs)/groups?new=1")}
                testID="home-new-group"
              />
            }
            testID="home-empty"
          />
        </Card>
      ) : (
        <Section
          title="Groups"
          action={
            <LinkText
              label="See all"
              onPress={() => router.push("/(tabs)/groups")}
              testID="home-see-groups"
            />
          }
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.strip}
            style={{ marginRight: -space[4] }}
          >
            {groups.map((group) => {
              const row = groupBalances[group.id];
              const minor = row?.balance ?? 0;
              return (
                <Card
                  key={group.id}
                  style={s.stripCard}
                  onPress={() => router.push(`/groups/${group.id}`)}
                  accessibilityLabel={`${group.name}, ${group.group_type} ${group.currency}`}
                  testID={`home-group-${group.id}`}
                >
                  <View style={s.iconSquare}>
                    <AntDesign
                      name={
                        group.group_type === "TRIP" ? "environment" : "team"
                      }
                      size={16}
                      color={colors.primaryStrong}
                    />
                  </View>
                  <View>
                    <Text style={s.stripName} numberOfLines={1}>
                      {group.name}
                    </Text>
                    <Text style={s.stripMeta} numberOfLines={1}>
                      {group.group_type} · {group.currency}
                    </Text>
                  </View>
                  <Amount
                    minor={minor}
                    currency={row?.currency || group.currency}
                    tone="auto"
                    sign="always"
                  />
                </Card>
              );
            })}
          </ScrollView>
        </Section>
      )}

      <Section
        title="Recent"
        action={
          <LinkText
            label="See all"
            onPress={() => router.push("/(tabs)/activity")}
            testID="home-see-activity"
          />
        }
      >
        {activity.length ? (
          <Card flush>
            {activity.map((event, i) => (
              <ListRow
                key={event.id}
                leading={
                  <View style={s.iconSquare}>
                    <AntDesign
                      name={activityIcon(event.type)}
                      size={14}
                      color={colors.primaryStrong}
                    />
                  </View>
                }
                title={event.payload?.description || readableType(event.type)}
                meta={`${event.payload?.description ? `${readableType(event.type)} · ` : ""}${shortDate(event.created_at)}`}
                last={i === activity.length - 1}
              />
            ))}
          </Card>
        ) : (
          <Card>
            <EmptyState
              icon="bars"
              title="No recent activity"
              text="Add an expense to get started."
              action={
                <Button
                  label="Add expense"
                  variant="primary"
                  icon="plus"
                  onPress={() => router.push("/add")}
                  testID="quick-add-expense"
                />
              }
            />
          </Card>
        )}
      </Section>

      <Card
        onPress={() => router.push("/(tabs)/wallet")}
        accessibilityLabel="Wallet, accounts and budgets"
        testID="quick-wallet"
      >
        <Stack row align="center" gap={3}>
          <View style={s.iconSquare}>
            <AntDesign name="wallet" size={16} color={colors.primaryStrong} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.walletTitle}>Wallet</Text>
            <Text style={s.walletMeta} numberOfLines={1}>
              Accounts · budgets · planned payments
            </Text>
          </View>
          <AntDesign name="right" size={13} color={colors.muted} />
        </Stack>
      </Card>
    </Screen>
  );
}

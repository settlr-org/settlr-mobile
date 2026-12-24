// Shared wallet widgets: data hook, period bar, pickers, stat tiles and rows.
import AntDesign from "@expo/vector-icons/AntDesign";
import { router } from "expo-router";
import { ReactNode, useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { apiFetch } from "./api";
import { colors, type } from "./theme";
import { shortDate } from "./types";
import {
  Account,
  DEFAULT_SETTINGS,
  LedgerEntry,
  Page,
  Period,
  PlannedItem,
  Tag,
  WalletCategory,
  WalletSettings,
  cadenceLabel,
  dueLabel,
  entryDirection,
  errorText,
  formatMoney,
  periodContaining,
  periodLabel,
  shiftPeriod,
  sortAccounts,
} from "./wallet";

export type WalletRefs = {
  accounts: Account[];
  categories: WalletCategory[];
  tags: Tag[];
  settings: WalletSettings;
};

/** Accounts, categories, tags and wallet settings in one load. */
export function useWalletRefs() {
  const [refs, setRefs] = useState<WalletRefs>();
  const [error, setError] = useState("");
  const reload = useCallback(async () => {
    setError("");
    try {
      const [a, c, t, s] = await Promise.all([
        apiFetch<Page<Account>>("/api/v1/accounts"),
        apiFetch<Page<WalletCategory>>("/api/v1/categories"),
        apiFetch<Page<Tag>>("/api/v1/tags"),
        apiFetch<WalletSettings>("/api/v1/me/settings"),
      ]);
      const next = {
        accounts: sortAccounts(a.data),
        categories: c.data,
        tags: t.data,
        settings: { ...DEFAULT_SETTINGS, ...s },
      };
      setRefs(next);
      return next;
    } catch (cause) {
      setError(errorText(cause, "Could not load your wallet."));
      return undefined;
    }
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { refs, error, reload };
}

/** The current budgeting month, honouring the user's month start day. */
export function usePeriod(startDay = 1) {
  const [period, setPeriod] = useState<Period>(() =>
    periodContaining(new Date(), startDay),
  );
  useEffect(() => {
    setPeriod((p) => periodContaining(p.from, startDay));
  }, [startDay]);
  return {
    period,
    previous: () => setPeriod((p) => shiftPeriod(p, -1, startDay)),
    next: () => setPeriod((p) => shiftPeriod(p, 1, startDay)),
    today: () => setPeriod(periodContaining(new Date(), startDay)),
  };
}

export function PeriodBar({
  period,
  onPrevious,
  onNext,
}: {
  period: Period;
  onPrevious: () => void;
  onNext: () => void;
}) {
  return (
    <View style={s.periodBar}>
      <Pressable
        onPress={onPrevious}
        accessibilityRole="button"
        accessibilityLabel="Previous month"
        hitSlop={8}
        style={s.periodButton}
        testID="period-previous"
      >
        <AntDesign name="left" size={14} color={colors.ink} />
      </Pressable>
      <Text style={s.periodLabel} testID="period-label">
        {periodLabel(period)}
      </Text>
      <Pressable
        onPress={onNext}
        accessibilityRole="button"
        accessibilityLabel="Next month"
        hitSlop={8}
        style={s.periodButton}
        testID="period-next"
      >
        <AntDesign name="right" size={14} color={colors.ink} />
      </Pressable>
    </View>
  );
}

export function Stat({
  label,
  value,
  tone = "ink",
  hint,
  testID,
}: {
  label: string;
  value: string;
  tone?: "ink" | "teal" | "coral" | "muted";
  hint?: string;
  testID?: string;
}) {
  const color =
    tone === "teal"
      ? colors.teal
      : tone === "coral"
        ? colors.coral
        : tone === "muted"
          ? colors.muted
          : colors.ink;
  return (
    <View style={s.stat} accessible accessibilityLabel={`${label} ${value}`}>
      <Text style={s.statLabel}>{label}</Text>
      <Text
        style={[s.statValue, { color }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        testID={testID}
      >
        {value}
      </Text>
      {hint ? <Text style={s.statHint}>{hint}</Text> : null}
    </View>
  );
}

/** A single-choice horizontal chip row. */
export function ChipRow<T extends string>({
  options,
  value,
  onChange,
  allowNone,
  testID,
}: {
  options: { value: T; label: string; color?: string }[];
  value: T | "";
  onChange: (value: T | "") => void;
  allowNone?: string;
  testID?: string;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={s.chips}
      testID={testID}
    >
      {allowNone ? (
        <Chip label={allowNone} active={!value} onPress={() => onChange("")} />
      ) : null}
      {options.map((o) => (
        <Chip
          key={o.value}
          label={o.label}
          color={o.color}
          active={value === o.value}
          onPress={() => onChange(o.value)}
        />
      ))}
    </ScrollView>
  );
}

export function Chip({
  label,
  active,
  onPress,
  color,
  testID,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
  color?: string;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={[s.chip, active && s.chipActive]}
      testID={testID}
    >
      {color ? (
        <View
          style={[
            s.chipDot,
            { backgroundColor: active ? colors.white : color },
          ]}
        />
      ) : null}
      <Text style={[s.chipText, active && s.chipTextActive]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Two to four mutually exclusive options shown as a segmented control. */
export function Segment<T extends string>({
  options,
  value,
  onChange,
  testID,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  testID?: string;
}) {
  return (
    <View style={s.segment} testID={testID}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[s.segmentItem, active && s.segmentActive]}
            testID={testID ? `${testID}-${o.value.toLowerCase()}` : undefined}
          >
            <Text style={[s.segmentText, active && s.segmentTextActive]}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Progress({
  percent,
  tone = "teal",
}: {
  percent: number;
  tone?: "teal" | "coral" | "gold";
}) {
  const width = Math.max(0, Math.min(100, percent));
  const color =
    tone === "coral"
      ? colors.coral
      : tone === "gold"
        ? colors.gold
        : colors.teal;
  return (
    <View
      style={s.track}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: width }}
    >
      <View style={[s.fill, { width: `${width}%`, backgroundColor: color }]} />
    </View>
  );
}

export function Label({ children }: { children: ReactNode }) {
  return <Text style={s.label}>{children}</Text>;
}

export function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <View style={{ gap: 8 }}>
      <View style={s.sectionHead}>
        <Text style={s.section}>{title}</Text>
        {action}
      </View>
      {children}
    </View>
  );
}

export function LinkText({
  label,
  onPress,
  testID,
}: {
  label: string;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      hitSlop={6}
      testID={testID}
    >
      <Text style={s.link}>{label}</Text>
    </Pressable>
  );
}

export function AccountTile({
  account,
  onPress,
  hidden,
}: {
  account: Account;
  onPress?: () => void;
  hidden?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${account.name}, ${formatMoney(account.balance, account.currency, { hidden })}`}
      style={s.row}
      testID={`account-${account.id}`}
    >
      <View
        style={[s.iconBox, { backgroundColor: account.color || colors.teal }]}
      >
        <AntDesign
          name={(account.icon || "wallet") as never}
          size={16}
          color={colors.white}
        />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.rowTitle} numberOfLines={1}>
          {account.name}
        </Text>
        <Text style={s.rowMeta}>
          {account.currency}
          {account.is_default ? " · Default" : ""}
          {account.archived ? " · Archived" : ""}
          {!account.include_in_balance ? " · Not in total" : ""}
        </Text>
      </View>
      <Text
        style={[s.rowAmount, account.balance < 0 && { color: colors.coral }]}
        numberOfLines={1}
      >
        {formatMoney(account.balance, account.currency, { hidden })}
      </Text>
      {onPress ? (
        <AntDesign name="right" size={13} color={colors.muted} />
      ) : null}
    </Pressable>
  );
}

/** One ledger row: title, source and a signed amount coloured by direction. */
export function EntryRow({
  entry,
  accounts,
  categories,
  accountId,
  hidden,
  onPress,
}: {
  entry: LedgerEntry;
  accounts: Record<string, Account>;
  categories: Record<string, WalletCategory>;
  accountId?: string;
  hidden?: boolean;
  onPress?: () => void;
}) {
  const direction = entryDirection(entry, accountId, entry.account_id);
  const account = entry.account_id ? accounts[entry.account_id] : undefined;
  const target = entry.to_account_id
    ? accounts[entry.to_account_id]
    : undefined;
  const category = entry.category_id
    ? categories[entry.category_id]
    : undefined;
  const where =
    entry.kind === "GROUP_EXPENSE"
      ? `${entry.group_name || "Group"} · your share`
      : entry.kind === "SETTLEMENT"
        ? `${entry.group_name || "Friend"} · settlement`
        : entry.type === "TRANSFER"
          ? `${account?.name || "Account"} → ${target?.name || "Account"}`
          : [account?.name, category?.name].filter(Boolean).join(" · ") ||
            "Uncategorised";
  const amount =
    direction === "neutral"
      ? formatMoney(entry.amount, entry.currency, { hidden })
      : formatMoney(entry.amount, entry.currency, {
          sign: direction === "in" ? "+" : "-",
          hidden,
        });
  const color =
    direction === "in"
      ? colors.positive
      : direction === "out"
        ? colors.ink
        : colors.muted;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={`${entry.title || where}, ${amount}`}
      style={s.row}
      testID={`entry-${entry.id}`}
    >
      <View style={s.dateCol}>
        <Text style={s.date}>
          {entry.occurred_at ? shortDate(entry.occurred_at) : "—"}
        </Text>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.rowTitle} numberOfLines={1}>
          {entry.title || category?.name || labelType(entry.type)}
        </Text>
        <Text style={s.rowMeta} numberOfLines={1}>
          {where}
        </Text>
      </View>
      <Text style={[s.rowAmount, { color }]} numberOfLines={1}>
        {amount}
      </Text>
    </Pressable>
  );
}

export const labelType = (t: string) =>
  t === "INCOME"
    ? "Income"
    : t === "EXPENSE"
      ? "Expense"
      : t === "TRANSFER"
        ? "Transfer"
        : "Settlement";

/** A planned payment occurrence with Pay and Skip. */
export function PlannedRow({
  item,
  accounts,
  busy,
  onPay,
  onSkip,
  hidden,
}: {
  item: PlannedItem;
  accounts: Record<string, Account>;
  busy?: boolean;
  onPay: () => void;
  onSkip: () => void;
  hidden?: boolean;
}) {
  const overdue = item.due_at
    ? new Date(item.due_at).getTime() < Date.now()
    : false;
  const account = item.account_id ? accounts[item.account_id] : undefined;
  return (
    <View style={s.plannedRow} testID={`planned-${item.id}`}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.rowTitle} numberOfLines={1}>
          {item.title || labelType(item.type)}
        </Text>
        <Text style={[s.rowMeta, overdue && { color: colors.coral }]}>
          {dueLabel(item.due_at)} · {cadenceLabel(item.plan)}
          {account ? ` · ${account.name}` : ""}
        </Text>
        <Text style={s.rowAmount}>
          {formatMoney(item.amount, item.currency, {
            sign:
              item.type === "INCOME"
                ? "+"
                : item.type === "EXPENSE"
                  ? "-"
                  : "auto",
            hidden,
          })}
        </Text>
      </View>
      <View style={s.plannedActions}>
        <Pressable
          onPress={onPay}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={`Pay ${item.title}`}
          style={[s.miniButton, s.miniPrimary]}
          testID={`planned-pay-${item.id}`}
        >
          <Text style={[s.miniText, { color: colors.white }]}>Pay</Text>
        </Pressable>
        <Pressable
          onPress={onSkip}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={`Skip ${item.title}`}
          style={s.miniButton}
          testID={`planned-skip-${item.id}`}
        >
          <Text style={s.miniText}>Skip</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function NavRow({
  icon,
  label,
  hint,
  href,
  testID,
}: {
  icon: string;
  label: string;
  hint?: string;
  href: string;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={() => router.push(href as never)}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={s.row}
      testID={testID}
    >
      <View style={s.navIcon}>
        <AntDesign name={icon as never} size={16} color={colors.teal} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.rowTitle}>{label}</Text>
        {hint ? <Text style={s.rowMeta}>{hint}</Text> : null}
      </View>
      <AntDesign name="right" size={13} color={colors.muted} />
    </Pressable>
  );
}

export const byId = <T extends { id: string }>(items: T[]) =>
  Object.fromEntries(items.map((i) => [i.id, i])) as Record<string, T>;

const s = StyleSheet.create({
  periodBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  periodButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },
  periodLabel: { fontSize: 13, fontWeight: "800", color: colors.ink },
  stat: {
    flex: 1,
    minWidth: 0,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    padding: 12,
    gap: 3,
  },
  statLabel: {
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    fontWeight: "800",
    color: colors.muted,
  },
  statValue: { fontSize: 16, fontWeight: "800" },
  statHint: { fontSize: 11, color: colors.muted },
  chips: { gap: 7, paddingVertical: 2, paddingRight: 12 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paper,
  },
  chipActive: { backgroundColor: colors.teal, borderColor: colors.teal },
  chipDot: { width: 8, height: 8, borderRadius: 4 },
  chipText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.ink,
    maxWidth: 160,
  },
  chipTextActive: { color: colors.white },
  segment: {
    flexDirection: "row",
    backgroundColor: colors.sage,
    borderRadius: 12,
    padding: 3,
    gap: 3,
  },
  segmentItem: {
    flex: 1,
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
  },
  segmentActive: { backgroundColor: colors.paper },
  segmentText: { fontSize: 12, fontWeight: "700", color: colors.muted },
  segmentTextActive: { color: colors.ink },
  track: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.sage,
    overflow: "hidden",
  },
  fill: { height: 8, borderRadius: 4 },
  label: { fontSize: 12, fontWeight: "700", color: colors.ink, marginTop: 4 },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  section: { fontFamily: type.title, fontSize: 18, color: colors.ink },
  link: { color: colors.teal, fontSize: 12, fontWeight: "800" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 52,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  navIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: colors.sage,
    alignItems: "center",
    justifyContent: "center",
  },
  rowTitle: { fontSize: 13, fontWeight: "700", color: colors.ink },
  rowMeta: { fontSize: 11, color: colors.muted, marginTop: 2 },
  rowAmount: { fontSize: 13, fontWeight: "800", color: colors.ink },
  dateCol: { width: 48 },
  date: { fontSize: 11, color: colors.muted, fontWeight: "700" },
  plannedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  plannedActions: { gap: 6 },
  miniButton: {
    minWidth: 60,
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.paper,
  },
  miniPrimary: { backgroundColor: colors.teal, borderColor: colors.teal },
  miniText: { fontSize: 12, fontWeight: "800", color: colors.ink },
});

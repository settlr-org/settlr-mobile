// Wallet widgets built on the UI library: period bar, account tiles, ledger
// and planned rows, progress rows, bars, choosers and colour/icon pickers.
import AntDesign from "@expo/vector-icons/AntDesign";
import { type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { shortDate } from "../types";
import {
  Amount,
  Button,
  Card,
  IconButton,
  ListRow,
  Progress,
  Sheet,
  createStyles,
  radius,
  space,
  type,
  useTheme,
} from "../ui";
import {
  Account,
  LedgerEntry,
  Period,
  PlannedItem,
  WalletCategory,
  cadenceLabel,
  dueLabel,
  entryDirection,
  periodLabel,
} from "../wallet";
import { labelType, plannedSign } from "./data";

type Icon = keyof typeof AntDesign.glyphMap;

const useStyles = createStyles((c) => ({
  periodBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: radius.md,
    paddingHorizontal: space[1],
  },
  periodLabel: { ...type.heading, color: c.ink },
  tile: { width: 168, gap: space[3] },
  tileWide: { width: undefined, alignSelf: "stretch" },
  tileHead: { flexDirection: "row", alignItems: "center", gap: space[2] },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: c.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  tileName: { ...type.body, fontWeight: "600", color: c.ink, flex: 1 },
  tileMeta: { ...type.meta, color: c.muted },
  dateCol: { width: 44 },
  date: { ...type.caption, color: c.muted },
  actions: { flexDirection: "row", gap: space[1], marginTop: space[1] },
  progressRow: {
    paddingHorizontal: space[4],
    paddingVertical: space[3],
    gap: space[2],
  },
  progressRowPressed: { backgroundColor: c.surfaceMuted },
  progressHead: { flexDirection: "row", alignItems: "center", gap: space[3] },
  progressBody: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { ...type.body, fontWeight: "600", color: c.ink },
  rowMeta: { ...type.meta, color: c.muted },
  rowDivider: { height: 1, backgroundColor: c.divider, marginLeft: space[4] },
  track: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: c.surfaceMuted,
    overflow: "hidden",
    flex: 1,
  },
  fill: { height: "100%", borderRadius: radius.pill, minWidth: 2 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: c.primary },
  swatches: { flexDirection: "row", flexWrap: "wrap", gap: space[2] },
  swatch: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  swatchActive: { borderWidth: 2, borderColor: c.ink },
  iconChoice: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  iconChoiceActive: { backgroundColor: c.primary, borderColor: c.primary },
  notice: {
    padding: space[3],
    borderRadius: radius.sm,
    backgroundColor: c.warningSoft,
  },
  noticeText: { ...type.meta, color: c.warning },
  pickerLabel: { ...type.meta, fontWeight: "600", color: c.ink },
  subhead: { ...type.caption, color: c.muted, textTransform: "uppercase" },
  help: { ...type.meta, color: c.muted },
}));

/** Previous / label / next for the budgeting month. */
export function PeriodBar({
  period,
  onPrevious,
  onNext,
}: {
  period: Period;
  onPrevious: () => void;
  onNext: () => void;
}) {
  const s = useStyles();
  return (
    <View style={s.periodBar} accessibilityRole="toolbar">
      <IconButton
        label="Previous month"
        icon="left"
        onPress={onPrevious}
        testID="period-previous"
      />
      <Text style={s.periodLabel} testID="period-label">
        {periodLabel(period)}
      </Text>
      <IconButton
        label="Next month"
        icon="right"
        onPress={onNext}
        testID="period-next"
      />
    </View>
  );
}

/** One account as a small card: icon, name, currency flags and the balance. */
export function AccountTile({
  account,
  onPress,
  hidden,
  wide = false,
}: {
  account: Account;
  onPress?: () => void;
  hidden?: boolean;
  /** Full width, for vertical lists. */
  wide?: boolean;
}) {
  const s = useStyles();
  const { colors } = useTheme();
  const meta = [
    account.currency,
    account.is_default ? "Default" : "",
    account.archived ? "Archived" : "",
    !account.include_in_balance ? "Not in total" : "",
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <Card
      onPress={onPress}
      style={[s.tile, wide && s.tileWide]}
      testID={`account-${account.id}`}
      accessibilityLabel={`${account.name}, ${meta}`}
    >
      <View style={s.tileHead}>
        <View
          style={[
            s.iconBox,
            account.color ? { backgroundColor: account.color } : null,
          ]}
        >
          <AntDesign
            name={(account.icon || "wallet") as Icon}
            size={16}
            color={colors.onMedia}
          />
        </View>
        <Text style={s.tileName} numberOfLines={1}>
          {account.name}
        </Text>
      </View>
      <View>
        <Amount
          minor={account.balance}
          currency={account.currency}
          tone={account.balance < 0 ? "out" : "neutral"}
          sign="auto"
          size="title"
          hidden={hidden}
        />
        <Text style={s.tileMeta} numberOfLines={1}>
          {meta}
        </Text>
      </View>
    </Card>
  );
}

/** One ledger row: date, title, source and a signed amount coloured by direction. */
export function EntryRow({
  entry,
  accounts,
  categories,
  accountId,
  hidden,
  onPress,
  last = false,
}: {
  entry: LedgerEntry;
  accounts: Record<string, Account>;
  categories: Record<string, WalletCategory>;
  accountId?: string;
  hidden?: boolean;
  onPress?: () => void;
  last?: boolean;
}) {
  const s = useStyles();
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
  const title = entry.title || category?.name || labelType(entry.type);
  return (
    <ListRow
      leading={
        <View style={s.dateCol}>
          <Text style={s.date}>
            {entry.occurred_at ? shortDate(entry.occurred_at) : "—"}
          </Text>
        </View>
      }
      title={title}
      meta={where}
      trailing={
        <Amount
          minor={direction === "out" ? -Math.abs(entry.amount) : entry.amount}
          currency={entry.currency}
          tone={direction === "in" ? "in" : "neutral"}
          sign={
            direction === "in"
              ? "always"
              : direction === "out"
                ? "auto"
                : "none"
          }
          hidden={hidden}
        />
      }
      onPress={onPress}
      chevron={false}
      last={last}
      testID={`entry-${entry.id}`}
    />
  );
}

/** A planned payment occurrence with Pay and Skip. */
export function PlannedRow({
  item,
  accounts,
  busy,
  onPay,
  onSkip,
  hidden,
  last = false,
}: {
  item: PlannedItem;
  accounts: Record<string, Account>;
  busy?: boolean;
  onPay: () => void;
  onSkip: () => void;
  hidden?: boolean;
  last?: boolean;
}) {
  const s = useStyles();
  const account = item.account_id ? accounts[item.account_id] : undefined;
  const sign = plannedSign(item.type);
  return (
    <ListRow
      title={item.title || labelType(item.type)}
      meta={`${dueLabel(item.due_at)} · ${cadenceLabel(item.plan)}${
        account ? ` · ${account.name}` : ""
      }`}
      trailing={
        <>
          <Amount
            minor={sign === "-" ? -Math.abs(item.amount) : item.amount}
            currency={item.currency}
            tone={sign === "+" ? "in" : "neutral"}
            sign={sign === "+" ? "always" : "auto"}
            hidden={hidden}
          />
          <View style={s.actions}>
            <Button
              label="Skip"
              size="sm"
              disabled={busy}
              onPress={onSkip}
              testID={`planned-skip-${item.id}`}
            />
            <Button
              label="Pay"
              size="sm"
              variant="primary"
              disabled={busy}
              onPress={onPay}
              testID={`planned-pay-${item.id}`}
            />
          </View>
        </>
      }
      last={last}
      testID={`planned-${item.id}`}
      accessibilityLabel={`${item.title || labelType(item.type)}, ${dueLabel(item.due_at)}`}
    />
  );
}

/** A row with a progress bar under it, for budgets and loans. */
export function ProgressRow({
  leading,
  title,
  meta,
  trailing,
  value,
  max,
  foot,
  onPress,
  last = false,
  testID,
  accessibilityLabel,
}: {
  leading?: ReactNode;
  title: string;
  meta?: string;
  trailing?: ReactNode;
  value: number;
  max: number;
  foot?: string;
  onPress?: () => void;
  last?: boolean;
  testID?: string;
  accessibilityLabel?: string;
}) {
  const s = useStyles();
  const body = (
    <>
      <View style={s.progressHead}>
        {leading}
        <View style={s.progressBody}>
          <Text style={s.rowTitle} numberOfLines={1}>
            {title}
          </Text>
          {meta ? (
            <Text style={s.rowMeta} numberOfLines={1}>
              {meta}
            </Text>
          ) : null}
        </View>
        {trailing}
      </View>
      <Progress value={value} max={max} label={title} />
      {foot ? <Text style={s.rowMeta}>{foot}</Text> : null}
    </>
  );
  return (
    <View>
      {onPress ? (
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel ?? title}
          style={({ pressed }) => [
            s.progressRow,
            pressed && s.progressRowPressed,
          ]}
          testID={testID}
        >
          {body}
        </Pressable>
      ) : (
        <View
          style={s.progressRow}
          testID={testID}
          accessibilityLabel={accessibilityLabel}
        >
          {body}
        </View>
      )}
      {!last ? <View style={s.rowDivider} /> : null}
    </View>
  );
}

/** A plain bar for charts: `ratio` 0–1 in a chart colour. */
export function Bar({
  ratio,
  tone = "primary",
}: {
  ratio: number;
  tone?: "primary" | "accent";
}) {
  const s = useStyles();
  const { colors } = useTheme();
  const width = Math.max(0, Math.min(100, ratio * 100));
  return (
    <View style={s.track}>
      <View
        style={[
          s.fill,
          {
            width: `${width}%`,
            backgroundColor: tone === "accent" ? colors.chart2 : colors.chart1,
          },
        ]}
      />
    </View>
  );
}

/** A colour marker for a category, tag, account or loan. */
export function ColorDot({ color }: { color?: string | null }) {
  const s = useStyles();
  return <View style={[s.dot, color ? { backgroundColor: color } : null]} />;
}

export type Option<T extends string> = {
  value: T;
  label: string;
  meta?: string;
  color?: string | null;
};

/** A single-choice chooser in a sheet; rows close it. */
export function OptionSheet<T extends string>({
  visible,
  title,
  options,
  value,
  onChange,
  onClose,
  allowNone,
  testID,
}: {
  visible: boolean;
  title: string;
  options: Option<T>[];
  value: T | "";
  onChange: (value: T | "") => void;
  onClose: () => void;
  allowNone?: string;
  testID?: string;
}) {
  const pick = (next: T | "") => {
    onChange(next);
    onClose();
  };
  const rows = options.length + (allowNone ? 1 : 0);
  return (
    <Sheet visible={visible} title={title} onClose={onClose} testID={testID}>
      <Card flush>
        {allowNone ? (
          <ListRow
            title={allowNone}
            selected={!value}
            onPress={() => pick("")}
            chevron={false}
            last={rows === 1}
            testID={testID ? `${testID}-none` : undefined}
          />
        ) : null}
        {options.map((option, i) => (
          <ListRow
            key={option.value}
            leading={
              option.color ? <ColorDot color={option.color} /> : undefined
            }
            title={option.label}
            meta={option.meta}
            selected={value === option.value}
            onPress={() => pick(option.value)}
            chevron={false}
            last={i === options.length - 1}
            testID={testID ? `${testID}-${option.value}` : undefined}
          />
        ))}
      </Card>
    </Sheet>
  );
}

/** Swatches from the wallet palette. */
export function ColourPicker({
  label = "Colour",
  options,
  value,
  onChange,
}: {
  label?: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  const s = useStyles();
  const { colors } = useTheme();
  return (
    <View style={{ gap: space[2] }}>
      <Text style={s.pickerLabel}>{label}</Text>
      <View style={s.swatches} accessibilityRole="radiogroup">
        {options.map((option) => (
          <Pressable
            key={option}
            onPress={() => onChange(option)}
            accessibilityRole="radio"
            accessibilityLabel={`Colour ${option}`}
            accessibilityState={{
              selected: value === option,
              checked: value === option,
            }}
            style={[
              s.swatch,
              { backgroundColor: option },
              value === option && s.swatchActive,
            ]}
          >
            {value === option ? (
              <AntDesign name="check" size={14} color={colors.onMedia} />
            ) : null}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** Glyph choices for an account. */
export function IconPicker({
  label = "Icon",
  options,
  value,
  onChange,
}: {
  label?: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  const s = useStyles();
  const { colors } = useTheme();
  return (
    <View style={{ gap: space[2] }}>
      <Text style={s.pickerLabel}>{label}</Text>
      <View style={s.swatches} accessibilityRole="radiogroup">
        {options.map((option) => (
          <Pressable
            key={option}
            onPress={() => onChange(option)}
            accessibilityRole="radio"
            accessibilityLabel={`Icon ${option}`}
            accessibilityState={{
              selected: value === option,
              checked: value === option,
            }}
            style={[s.iconChoice, value === option && s.iconChoiceActive]}
          >
            <AntDesign
              name={option as Icon}
              size={18}
              color={value === option ? colors.onBrand : colors.ink}
            />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** A quiet warning, for missing exchange rates. */
export function WarningNotice({ children }: { children: string }) {
  const s = useStyles();
  return (
    <View style={s.notice} accessibilityRole="alert">
      <Text style={s.noticeText}>{children}</Text>
    </View>
  );
}

/** A small uppercase label above a group of rows. */
export function Subhead({ children }: { children: string }) {
  const s = useStyles();
  return (
    <Text style={s.subhead} accessibilityRole="header">
      {children}
    </Text>
  );
}

/** A line of quiet guidance under a control or a card title. */
export function Help({ children }: { children: string }) {
  const s = useStyles();
  return <Text style={s.help}>{children}</Text>;
}

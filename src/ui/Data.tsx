import AntDesign from "@expo/vector-icons/AntDesign";
import { type ReactNode } from "react";
import {
  Image,
  Pressable,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { formatAmount } from "./money";
import { control, createStyles, radius, space, type, useTheme } from "./theme";
import { Button } from "./Controls";

export type Tone = "in" | "out" | "neutral" | "warn";

const useStyles = createStyles((c) => ({
  amount: { ...type.body, ...type.data, color: c.ink },
  amountTitle: { fontSize: 22, lineHeight: 28, fontWeight: "500" },
  amountDisplay: { fontSize: 32, lineHeight: 36, fontWeight: "500" },
  in: { color: c.positive },
  out: { color: c.negative },
  warn: { color: c.warning },
  onBand: { color: c.bandText },
  stat: { gap: 2, minWidth: 0 },
  statLabel: { ...type.meta, color: c.muted },
  statHint: { ...type.meta, color: c.muted },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    paddingHorizontal: space[4],
    paddingVertical: space[3],
    minHeight: 60,
  },
  rowPressed: { backgroundColor: c.surfaceMuted },
  rowSelected: { backgroundColor: c.brandSoft },
  rowBody: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { ...type.body, fontWeight: "600", color: c.ink },
  rowMeta: { ...type.meta, color: c.muted },
  rowTrailing: { alignItems: "flex-end", gap: 2 },
  rowDivider: { height: 1, backgroundColor: c.divider, marginLeft: space[4] },
  avatar: {
    borderRadius: radius.pill,
    backgroundColor: c.avatarCool,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarWarm: { backgroundColor: c.avatarWarm },
  avatarBrand: { backgroundColor: c.primary },
  avatarText: { ...type.caption, color: c.band, textTransform: "uppercase" },
  avatarTextBrand: { color: c.onBrand },
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: space[2],
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: c.surfaceMuted,
  },
  badgeText: { ...type.caption, color: c.muted },
  badgePositive: { backgroundColor: c.positiveSoft },
  badgePositiveText: { color: c.positive },
  badgeNegative: { backgroundColor: c.negativeSoft },
  badgeNegativeText: { color: c.negative },
  badgeWarning: { backgroundColor: c.warningSoft },
  badgeWarningText: { color: c.warning },
  badgeBrand: { backgroundColor: c.brandSoft },
  badgeBrandText: { color: c.primaryStrong },
  progress: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: c.surfaceMuted,
    overflow: "hidden",
  },
  progressBar: {
    height: "100%",
    borderRadius: radius.pill,
    backgroundColor: c.primary,
  },
  progressWarn: { backgroundColor: c.warning },
  progressOver: { backgroundColor: c.negative },
  skeleton: { backgroundColor: c.surfaceMuted, borderRadius: radius.sm },
  state: {
    alignItems: "center",
    gap: space[2],
    paddingVertical: space[6],
    paddingHorizontal: space[4],
  },
  stateIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: c.brandSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  stateIconError: { backgroundColor: c.negativeSoft },
  stateTitle: { ...type.heading, color: c.ink, textAlign: "center" },
  stateText: {
    ...type.meta,
    color: c.muted,
    textAlign: "center",
    maxWidth: 300,
  },
  stateActions: { flexDirection: "row", gap: space[2], marginTop: space[2] },
  notice: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[2],
    padding: space[3],
    borderRadius: radius.sm,
    backgroundColor: c.negativeSoft,
  },
  noticeText: { ...type.meta, color: c.negative, flex: 1 },
  noticeAction: {
    ...type.meta,
    fontWeight: "700",
    color: c.negative,
    minHeight: 24,
  },
}));

export function Amount({
  minor,
  currency,
  tone = "neutral",
  sign = "none",
  size = "body",
  hidden = false,
  onBand = false,
  style,
  testID,
}: {
  minor: number;
  currency: string;
  tone?: Tone | "auto";
  sign?: "none" | "auto" | "always";
  size?: "body" | "title" | "display";
  hidden?: boolean;
  /** On a band card the neutral colour is the band's text. */
  onBand?: boolean;
  style?: StyleProp<TextStyle>;
  testID?: string;
}) {
  const s = useStyles();
  const resolved: Tone =
    tone === "auto" ? (minor > 0 ? "in" : minor < 0 ? "out" : "neutral") : tone;
  return (
    <Text
      style={[
        s.amount,
        size === "title" && s.amountTitle,
        size === "display" && s.amountDisplay,
        onBand && s.onBand,
        resolved !== "neutral" && s[resolved],
        style,
      ]}
      numberOfLines={1}
      adjustsFontSizeToFit={size !== "body"}
      minimumFontScale={0.7}
      testID={testID}
      accessibilityLabel={hidden ? "Hidden amount" : undefined}
    >
      {hidden ? `${currency} ••••` : formatAmount(minor, currency, { sign })}
    </Text>
  );
}

export function Stat({
  label,
  value,
  hint,
  onBand = false,
  testID,
  style,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  onBand?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const s = useStyles();
  const { colors } = useTheme();
  const muted = onBand ? { color: colors.bandMuted } : undefined;
  return (
    <View
      style={[s.stat, style]}
      accessible
      accessibilityLabel={label}
      testID={testID}
    >
      <Text style={[s.statLabel, muted]}>{label}</Text>
      {typeof value === "string" ? (
        <Text style={[s.amount, s.amountTitle, onBand && s.onBand]}>
          {value}
        </Text>
      ) : (
        value
      )}
      {hint ? <Text style={[s.statHint, muted]}>{hint}</Text> : null}
    </View>
  );
}

export function Avatar({
  name,
  uri,
  size = 36,
  tone = "cool",
}: {
  name: string;
  uri?: string | null;
  size?: number;
  tone?: "cool" | "warm" | "brand";
}) {
  const s = useStyles();
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("");
  return (
    <View
      style={[
        s.avatar,
        tone === "warm" && s.avatarWarm,
        tone === "brand" && s.avatarBrand,
        { width: size, height: size },
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {uri ? (
        <Image source={{ uri }} style={{ width: size, height: size }} />
      ) : (
        <Text
          style={[
            s.avatarText,
            tone === "brand" && s.avatarTextBrand,
            { fontSize: Math.round(size / 2.7) },
          ]}
        >
          {initials}
        </Text>
      )}
    </View>
  );
}

export function Badge({
  tone = "neutral",
  children,
  testID,
}: {
  tone?: "neutral" | "positive" | "negative" | "warning" | "brand";
  children: string;
  testID?: string;
}) {
  const s = useStyles();
  return (
    <View
      style={[
        s.badge,
        tone === "positive" && s.badgePositive,
        tone === "negative" && s.badgeNegative,
        tone === "warning" && s.badgeWarning,
        tone === "brand" && s.badgeBrand,
      ]}
      testID={testID}
    >
      <Text
        style={[
          s.badgeText,
          tone === "positive" && s.badgePositiveText,
          tone === "negative" && s.badgeNegativeText,
          tone === "warning" && s.badgeWarningText,
          tone === "brand" && s.badgeBrandText,
        ]}
      >
        {children}
      </Text>
    </View>
  );
}

/** The one row shape: leading glyph, title, meta, trailing value, chevron when it navigates. */
export function ListRow({
  leading,
  title,
  meta,
  trailing,
  onPress,
  chevron,
  selected = false,
  last = false,
  testID,
  accessibilityLabel,
}: {
  leading?: ReactNode;
  title: string;
  meta?: string;
  trailing?: ReactNode;
  onPress?: () => void;
  chevron?: boolean;
  selected?: boolean;
  /** Skips the hairline under the row. */
  last?: boolean;
  testID?: string;
  accessibilityLabel?: string;
}) {
  const s = useStyles();
  const { colors } = useTheme();
  const body = (
    <>
      {leading}
      <View style={s.rowBody}>
        <Text style={s.rowTitle} numberOfLines={1}>
          {title}
        </Text>
        {meta ? (
          <Text style={s.rowMeta} numberOfLines={1}>
            {meta}
          </Text>
        ) : null}
      </View>
      {trailing ? <View style={s.rowTrailing}>{trailing}</View> : null}
      {(chevron ?? Boolean(onPress)) ? (
        <AntDesign name="right" size={13} color={colors.muted} />
      ) : null}
    </>
  );
  return (
    <View>
      {onPress ? (
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={
            accessibilityLabel ?? `${title}${meta ? `, ${meta}` : ""}`
          }
          style={({ pressed }) => [
            s.row,
            selected && s.rowSelected,
            pressed && s.rowPressed,
          ]}
          testID={testID}
        >
          {body}
        </Pressable>
      ) : (
        <View
          style={[s.row, selected && s.rowSelected]}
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

export function Progress({
  value,
  max = 100,
  label,
}: {
  value: number;
  max?: number;
  label: string;
}) {
  const s = useStyles();
  const ratio = max > 0 ? value / max : 0;
  return (
    <View
      style={s.progress}
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max, now: Math.min(value, max) }}
    >
      <View
        style={[
          s.progressBar,
          ratio >= 0.8 && ratio < 1 && s.progressWarn,
          ratio >= 1 && s.progressOver,
          { width: `${Math.min(100, Math.max(0, ratio * 100))}%` },
        ]}
      />
    </View>
  );
}

export function Skeleton({
  width = "100%",
  height = 16,
  circle = false,
}: {
  width?: number | `${number}%`;
  height?: number;
  circle?: boolean;
}) {
  const s = useStyles();
  return (
    <View
      style={[
        s.skeleton,
        { width, height },
        circle && { borderRadius: height / 2 },
      ]}
    />
  );
}

/** Placeholder rows in the shape of a list while it loads. */
export function SkeletonRows({ count = 4 }: { count?: number }) {
  const s = useStyles();
  return (
    <View accessibilityRole="progressbar" accessibilityLabel="Loading">
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={s.row}>
          <Skeleton width={36} height={36} circle />
          <View style={s.rowBody}>
            <Skeleton width="55%" height={14} />
            <Skeleton width="35%" height={12} />
          </View>
          <Skeleton width={72} height={16} />
        </View>
      ))}
    </View>
  );
}

export function EmptyState({
  icon = "inbox",
  title,
  text,
  action,
  testID,
}: {
  icon?: keyof typeof AntDesign.glyphMap;
  title: string;
  text?: string;
  action?: ReactNode;
  testID?: string;
}) {
  const s = useStyles();
  const { colors } = useTheme();
  return (
    <View style={s.state} testID={testID}>
      <View style={s.stateIcon}>
        <AntDesign name={icon} size={22} color={colors.primary} />
      </View>
      <Text style={s.stateTitle}>{title}</Text>
      {text ? <Text style={s.stateText}>{text}</Text> : null}
      {action ? <View style={s.stateActions}>{action}</View> : null}
    </View>
  );
}

/** Replaces a view whose data failed to load. */
export function ErrorState({
  title = "Something went wrong",
  message,
  retry,
  back,
}: {
  title?: string;
  message: string;
  retry?: () => void;
  back?: { label: string; onPress: () => void };
}) {
  const s = useStyles();
  const { colors } = useTheme();
  return (
    <View style={s.state} accessibilityRole="alert">
      <View style={[s.stateIcon, s.stateIconError]}>
        <AntDesign name="exclamation" size={22} color={colors.negative} />
      </View>
      <Text style={s.stateTitle}>{title}</Text>
      <Text style={s.stateText}>{message}</Text>
      {retry || back ? (
        <View style={s.stateActions}>
          {retry ? (
            <Button label="Try again" variant="primary" onPress={retry} />
          ) : null}
          {back ? <Button label={back.label} onPress={back.onPress} /> : null}
        </View>
      ) : null}
    </View>
  );
}

/** A one-line error beside the thing that failed, for actions. */
export function ErrorNotice({
  message,
  retry,
  retryLabel = "Try again",
  testID,
}: {
  message: string;
  retry?: () => void;
  retryLabel?: string;
  testID?: string;
}) {
  const s = useStyles();
  return (
    <View style={s.notice} accessibilityRole="alert" testID={testID}>
      <Text style={s.noticeText}>{message}</Text>
      {retry ? (
        <Pressable
          onPress={retry}
          accessibilityRole="button"
          accessibilityLabel={retryLabel}
          hitSlop={8}
        >
          <Text style={s.noticeAction}>{retryLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

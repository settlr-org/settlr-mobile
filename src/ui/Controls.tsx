import AntDesign from "@expo/vector-icons/AntDesign";
import { type ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Switch as RNSwitch,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { control, createStyles, radius, space, type, useTheme } from "./theme";

type Icon = keyof typeof AntDesign.glyphMap;

const useStyles = createStyles((c) => ({
  button: {
    minHeight: control.md,
    paddingHorizontal: space[4],
    borderRadius: radius.pill,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space[2],
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.borderStrong,
  },
  buttonSm: { minHeight: control.sm, paddingHorizontal: space[3] },
  buttonLg: { minHeight: control.lg, paddingHorizontal: space[5] },
  buttonPrimary: { backgroundColor: c.primary, borderColor: c.primary },
  buttonGhost: { backgroundColor: "transparent", borderColor: "transparent" },
  buttonDanger: { backgroundColor: c.negativeSoft, borderColor: "transparent" },
  buttonDisabled: { opacity: 0.55 },
  buttonPressed: { opacity: 0.8 },
  buttonText: { ...type.body, fontWeight: "600", color: c.ink },
  buttonTextSm: { ...type.meta, fontWeight: "600" },
  buttonTextPrimary: { color: c.onBrand },
  buttonTextGhost: { color: c.primaryStrong },
  buttonTextDanger: { color: c.negative },
  iconButton: {
    width: control.md,
    height: control.md,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  chip: {
    minHeight: control.sm,
    paddingHorizontal: space[3],
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: c.borderStrong,
    backgroundColor: c.surface,
    flexDirection: "row",
    alignItems: "center",
    gap: space[1],
  },
  chipSelected: { backgroundColor: c.primary, borderColor: c.primary },
  chipText: { ...type.meta, fontWeight: "600", color: c.ink },
  chipTextSelected: { color: c.onBrand },
  chipRow: { flexDirection: "row", gap: space[2], paddingVertical: 2 },
  segmented: {
    flexDirection: "row",
    backgroundColor: c.surfaceMuted,
    borderRadius: radius.pill,
    padding: 3,
  },
  segment: {
    flex: 1,
    minHeight: control.sm - 6,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space[2],
  },
  segmentOn: { backgroundColor: c.surface, elevation: 1 },
  segmentText: { ...type.meta, fontWeight: "600", color: c.muted },
  segmentTextOn: { color: c.ink },
  tabs: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: c.divider,
  },
  tab: {
    paddingVertical: space[3],
    paddingHorizontal: space[2],
    marginRight: space[4],
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
    flexDirection: "row",
    alignItems: "center",
    gap: space[1],
    minHeight: control.md,
  },
  tabOn: { borderBottomColor: c.primary },
  tabText: { ...type.body, fontWeight: "600", color: c.muted },
  tabTextOn: { color: c.ink },
  tabCount: { ...type.caption, color: c.muted },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    minHeight: control.md,
  },
  switchBody: { flex: 1 },
  switchLabel: { ...type.body, color: c.ink },
  switchDescription: { ...type.meta, color: c.muted },
  link: { ...type.meta, fontWeight: "600", color: c.primaryStrong },
}));

export function Button({
  label,
  onPress,
  variant = "secondary",
  size = "md",
  icon,
  loading = false,
  disabled = false,
  full = false,
  testID,
  style,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  icon?: Icon;
  loading?: boolean;
  disabled?: boolean;
  full?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  /** Spoken name when the label repeats on screen, e.g. "Accept Asha". */
  accessibilityLabel?: string;
}) {
  const s = useStyles();
  const { colors } = useTheme();
  const off = disabled || loading;
  const textStyle = [
    s.buttonText,
    size === "sm" && s.buttonTextSm,
    variant === "primary" && s.buttonTextPrimary,
    variant === "ghost" && s.buttonTextGhost,
    variant === "danger" && s.buttonTextDanger,
  ];
  const color =
    variant === "primary"
      ? colors.onBrand
      : variant === "danger"
        ? colors.negative
        : variant === "ghost"
          ? colors.primaryStrong
          : colors.ink;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: off, busy: loading }}
      hitSlop={4}
      testID={testID}
      style={({ pressed }) => [
        s.button,
        size === "sm" && s.buttonSm,
        size === "lg" && s.buttonLg,
        variant === "primary" && s.buttonPrimary,
        variant === "ghost" && s.buttonGhost,
        variant === "danger" && s.buttonDanger,
        full && { alignSelf: "stretch" },
        off && s.buttonDisabled,
        pressed && !off && s.buttonPressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={color} />
      ) : icon ? (
        <AntDesign name={icon} size={size === "sm" ? 13 : 15} color={color} />
      ) : null}
      <Text style={textStyle} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

export function IconButton({
  label,
  icon,
  onPress,
  tone = "ink",
  testID,
  style,
}: {
  label: string;
  icon: Icon;
  onPress: () => void;
  tone?: "ink" | "muted" | "brand" | "danger";
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const s = useStyles();
  const { colors } = useTheme();
  const color = {
    ink: colors.ink,
    muted: colors.muted,
    brand: colors.primaryStrong,
    danger: colors.negative,
  }[tone];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      testID={testID}
      style={({ pressed }) => [s.iconButton, pressed && s.buttonPressed, style]}
    >
      <AntDesign name={icon} size={20} color={color} />
    </Pressable>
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
  const s = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={label}
      hitSlop={8}
      testID={testID}
    >
      <Text style={s.link}>{label}</Text>
    </Pressable>
  );
}

export function Chip({
  label,
  selected = false,
  onPress,
  icon,
  leading,
  testID,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
  icon?: Icon;
  leading?: ReactNode;
  testID?: string;
}) {
  const s = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      hitSlop={4}
      testID={testID}
      style={({ pressed }) => [
        s.chip,
        selected && s.chipSelected,
        pressed && s.buttonPressed,
      ]}
    >
      {leading}
      {icon ? (
        <AntDesign
          name={icon}
          size={13}
          color={selected ? colors.onBrand : colors.ink}
        />
      ) : null}
      <Text
        style={[s.chipText, selected && s.chipTextSelected]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** Chips in a horizontal scroller (default) or wrapped onto lines. */
export function ChipRow({
  children,
  wrap = false,
  label,
}: {
  children: ReactNode;
  wrap?: boolean;
  label?: string;
}) {
  const s = useStyles();
  if (wrap)
    return (
      <View
        style={[s.chipRow, { flexWrap: "wrap" }]}
        accessibilityLabel={label}
      >
        {children}
      </View>
    );
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={s.chipRow}
      keyboardShouldPersistTaps="handled"
      accessibilityLabel={label}
    >
      {children}
    </ScrollView>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  testID,
}: {
  options: { value: T; label: string; testID?: string }[];
  value: T;
  onChange: (value: T) => void;
  label?: string;
  testID?: string;
}) {
  const s = useStyles();
  return (
    <View
      style={s.segmented}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      testID={testID}
    >
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ checked: on, selected: on }}
            testID={option.testID}
            style={[s.segment, on && s.segmentOn]}
          >
            <Text
              style={[s.segmentText, on && s.segmentTextOn]}
              numberOfLines={1}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: { id: T; label: string; count?: number; testID?: string }[];
  value: T;
  onChange: (id: T) => void;
  label?: string;
}) {
  const s = useStyles();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={s.tabs}
      accessibilityRole="tablist"
      accessibilityLabel={label}
    >
      {tabs.map((tab) => {
        const on = tab.id === value;
        return (
          <Pressable
            key={tab.id}
            onPress={() => onChange(tab.id)}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: on }}
            testID={tab.testID ?? `tab-${tab.id}`}
            style={[s.tab, on && s.tabOn]}
          >
            <Text style={[s.tabText, on && s.tabTextOn]}>{tab.label}</Text>
            {tab.count !== undefined ? (
              <Text style={s.tabCount}>{tab.count}</Text>
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Switch({
  label,
  description,
  value,
  onChange,
  testID,
}: {
  label: string;
  description?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  testID?: string;
}) {
  const s = useStyles();
  const { colors } = useTheme();
  return (
    <View style={s.switchRow}>
      <View style={s.switchBody}>
        <Text style={s.switchLabel}>{label}</Text>
        {description ? (
          <Text style={s.switchDescription}>{description}</Text>
        ) : null}
      </View>
      <RNSwitch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={label}
        trackColor={{ true: colors.primary, false: colors.borderStrong }}
        thumbColor={colors.surface}
        testID={testID}
      />
    </View>
  );
}

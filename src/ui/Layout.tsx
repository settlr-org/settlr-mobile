import AntDesign from "@expo/vector-icons/AntDesign";
import { router } from "expo-router";
import { type ReactNode, useEffect, useState } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  control,
  createStyles,
  radius,
  shadow,
  space,
  type,
  useTheme,
} from "./theme";

const useStyles = createStyles((c) => ({
  safe: { flex: 1, backgroundColor: c.canvas },
  fill: { flex: 1 },
  scroll: { flexGrow: 1, paddingBottom: space[6] },
  page: { paddingHorizontal: space[4], paddingTop: space[2], gap: space[4] },
  pageFill: { flex: 1 },
  footer: {
    paddingHorizontal: space[4],
    paddingTop: space[3],
    paddingBottom: space[2],
    borderTopWidth: 1,
    borderTopColor: c.divider,
    backgroundColor: c.surface,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[2],
    minHeight: 56,
  },
  headerText: { flex: 1, minWidth: 0 },
  eyebrow: {
    ...type.caption,
    color: c.muted,
    textTransform: "uppercase",
    marginBottom: 2,
  },
  title: { ...type.display, color: c.ink },
  titleSmall: { ...type.title, color: c.ink },
  description: { ...type.meta, color: c.muted, marginTop: 2 },
  back: {
    width: control.md,
    height: control.md,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: -space[2],
    borderRadius: radius.pill,
  },
  card: {
    backgroundColor: c.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: c.border,
    padding: space[4],
  },
  cardFlush: { padding: 0, overflow: "hidden" },
  cardMuted: { backgroundColor: c.surfaceMuted, borderColor: "transparent" },
  cardBand: {
    backgroundColor: c.band,
    borderColor: "transparent",
    borderRadius: radius.lg,
  },
  cardHero: { borderRadius: radius.lg, padding: space[5] },
  cardPressed: { opacity: 0.85 },
  section: { gap: space[3] },
  sectionHead: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: space[3],
  },
  sectionTitle: { ...type.title, color: c.ink },
  sectionMeta: { ...type.meta, color: c.muted },
  divider: { height: 1, backgroundColor: c.divider },
  fab: {
    position: "absolute",
    right: space[4],
    bottom: space[4],
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: c.primary,
    alignItems: "center",
    justifyContent: "center",
    ...shadow(c),
  },
}));

/**
 * Every screen's frame: safe area, canvas colour, optional scroll with
 * pull-to-refresh, keyboard avoidance and a sticky footer for the primary action.
 */
export function Screen({
  children,
  scroll = true,
  footer,
  onRefresh,
  padded = true,
  testID,
}: {
  children: ReactNode;
  scroll?: boolean;
  footer?: ReactNode;
  onRefresh?: () => Promise<void> | void;
  padded?: boolean;
  testID?: string;
}) {
  const s = useStyles();
  const { colors } = useTheme();
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    if (!onRefresh) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };
  const body = (
    <View style={[padded && s.page, !scroll && s.pageFill]}>{children}</View>
  );
  return (
    <SafeAreaView style={s.safe} edges={["top", "bottom"]} testID={testID}>
      <KeyboardAvoidingView
        style={s.fill}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {scroll ? (
          <ScrollView
            contentContainerStyle={s.scroll}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
            refreshControl={
              onRefresh ? (
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => void refresh()}
                  tintColor={colors.primary}
                  colors={[colors.primary]}
                />
              ) : undefined
            }
          >
            {body}
          </ScrollView>
        ) : (
          body
        )}
        {footer ? <View style={s.footer}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** The top of a screen: optional back chevron, eyebrow, title, description, one action. */
export function Header({
  title,
  eyebrow,
  description,
  action,
  back = false,
  small = false,
  testID,
}: {
  title: string;
  eyebrow?: string;
  description?: string;
  action?: ReactNode;
  /** Shows a back chevron; stack screens without a tab bar. */
  back?: boolean;
  /** Title size for stack screens where the hero carries the weight. */
  small?: boolean;
  testID?: string;
}) {
  const s = useStyles();
  const { colors } = useTheme();
  return (
    <View style={s.header} accessibilityRole="header" testID={testID}>
      {back ? (
        <Pressable
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/")
          }
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={8}
          style={s.back}
          testID="page-back"
        >
          <AntDesign name="left" size={18} color={colors.ink} />
        </Pressable>
      ) : null}
      <View style={s.headerText}>
        {eyebrow ? <Text style={s.eyebrow}>{eyebrow}</Text> : null}
        <Text
          style={small ? s.titleSmall : s.title}
          numberOfLines={2}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
        >
          {title}
        </Text>
        {description ? <Text style={s.description}>{description}</Text> : null}
      </View>
      {action}
    </View>
  );
}

export function Card({
  children,
  tone = "surface",
  hero = false,
  flush = false,
  onPress,
  style,
  testID,
  accessibilityLabel,
}: {
  children: ReactNode;
  tone?: "surface" | "muted" | "band";
  hero?: boolean;
  flush?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
}) {
  const s = useStyles();
  const styles = [
    s.card,
    tone === "muted" && s.cardMuted,
    tone === "band" && s.cardBand,
    hero && s.cardHero,
    flush && s.cardFlush,
    style,
  ];
  if (onPress)
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [...styles, pressed && s.cardPressed]}
        testID={testID}
      >
        {children}
      </Pressable>
    );
  return (
    <View
      style={styles}
      testID={testID}
      accessibilityLabel={accessibilityLabel}
    >
      {children}
    </View>
  );
}

export function Section({
  title,
  meta,
  action,
  children,
  style,
}: {
  title?: string;
  meta?: string;
  action?: ReactNode;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const s = useStyles();
  return (
    <View style={[s.section, style]}>
      {title || action ? (
        <View style={s.sectionHead}>
          <View style={{ flex: 1 }}>
            {title ? (
              <Text style={s.sectionTitle} accessibilityRole="header">
                {title}
              </Text>
            ) : null}
            {meta ? <Text style={s.sectionMeta}>{meta}</Text> : null}
          </View>
          {action}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function Stack({
  children,
  gap = 3,
  row = false,
  align,
  justify,
  wrap = false,
  style,
}: {
  children: ReactNode;
  gap?: 1 | 2 | 3 | 4 | 5 | 6;
  row?: boolean;
  align?: ViewStyle["alignItems"];
  justify?: ViewStyle["justifyContent"];
  wrap?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[
        {
          gap: space[gap],
          flexDirection: row ? "row" : "column",
          alignItems: align,
          justifyContent: justify,
          flexWrap: wrap ? "wrap" : undefined,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Divider() {
  const s = useStyles();
  return <View style={s.divider} />;
}

/** The floating Add button above the tab bar. */
export function Fab({
  label,
  icon = "plus",
  onPress,
  testID,
  bottom,
}: {
  label: string;
  icon?: keyof typeof AntDesign.glyphMap;
  onPress: () => void;
  testID?: string;
  bottom?: number;
}) {
  const s = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        s.fab,
        bottom !== undefined && { bottom },
        pressed && s.cardPressed,
      ]}
      testID={testID}
    >
      <AntDesign name={icon} size={24} color={colors.onBrand} />
    </Pressable>
  );
}

/** True while the soft keyboard is up; screens hide decoration to keep forms in view. */
export function useKeyboardShown() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      () => setShown(true),
    );
    const hide = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => setShown(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return shown;
}

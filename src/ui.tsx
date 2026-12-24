import AntDesign from "@expo/vector-icons/AntDesign";
import { router } from "expo-router";
import { ReactNode, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, radius, shadow, space, type } from "./theme";

export function Screen({
  children,
  scroll = true,
  footer,
  onRefresh,
}: {
  children: ReactNode;
  scroll?: boolean;
  /** Sticky actions above the home indicator: the primary action stays in the thumb zone. */
  footer?: ReactNode;
  /** Pull-to-refresh for data screens. */
  onRefresh?: () => Promise<void> | void;
}) {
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
    <View style={[styles.page, !scroll && styles.pageFill]}>{children}</View>
  );
  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={styles.keyboardSafe}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {scroll ? (
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
            refreshControl={
              onRefresh ? (
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => void refresh()}
                  tintColor={colors.teal}
                  colors={[colors.teal]}
                />
              ) : undefined
            }
          >
            {body}
          </ScrollView>
        ) : (
          body
        )}
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function PageTitle({
  eyebrow,
  title,
  description,
  action,
  titleNumberOfLines,
  back,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  titleNumberOfLines?: number;
  /** Shows a back chevron; use on stack screens that have no tab bar. */
  back?: boolean;
}) {
  return (
    <View style={styles.titleRow} accessibilityRole="header">
      {back ? (
        <Pressable
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/")
          }
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={8}
          style={styles.backButton}
          testID="page-back"
        >
          <AntDesign name="left" size={16} color={colors.ink} />
        </Pressable>
      ) : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.eyebrow} accessibilityLabel={eyebrow || "SETTLR"}>
          {eyebrow || "SETTLR"}
        </Text>
        <Text
          style={styles.title}
          numberOfLines={titleNumberOfLines ?? 1}
          ellipsizeMode="tail"
          adjustsFontSizeToFit={titleNumberOfLines === 1}
          minimumFontScale={0.85}
        >
          {title}
        </Text>
        {description ? (
          <Text style={styles.description}>{description}</Text>
        ) : null}
      </View>
      {action ? <View style={styles.titleAction}>{action}</View> : null}
    </View>
  );
}

/** Cancel on the left, the primary action on the right, with any error just above them. */
export function FormActions({
  error,
  primary,
  onCancel,
}: {
  error?: string;
  primary: ReactNode;
  onCancel: () => void;
}) {
  return (
    <>
      {error ? <ErrorNotice message={error} /> : null}
      <View style={styles.footerRow}>
        <View style={{ flex: 1 }}>
          <Button label="Cancel" secondary onPress={onCancel} />
        </View>
        <View style={{ flex: 2 }}>{primary}</View>
      </View>
    </>
  );
}

export function Card({
  children,
  style,
}: {
  children: ReactNode;
  style?: object;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Button({
  label,
  onPress,
  icon,
  secondary,
  danger,
  disabled,
  testID,
}: {
  label: string;
  onPress: () => void;
  icon?: string;
  secondary?: boolean;
  danger?: boolean;
  disabled?: boolean;
  testID?: string;
}) {
  const color = danger ? colors.coral : secondary ? colors.ink : colors.white;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      accessibilityLabel={label}
      hitSlop={6}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.buttonSecondary,
        danger && styles.buttonDanger,
        disabled && styles.buttonMuted,
        pressed && !disabled && styles.buttonPressed,
      ]}
    >
      {icon ? <AntDesign name={icon as never} size={15} color={color} /> : null}
      <Text
        style={[
          styles.buttonText,
          secondary && styles.buttonSecondaryText,
          danger && styles.buttonDangerText,
          disabled && styles.buttonTextDisabled,
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function Field(
  props: TextInputProps & { label: string; error?: string },
) {
  const { label, error, ...input } = props;
  const [passwordVisible, setPasswordVisible] = useState(false);
  const isPassword = input.secureTextEntry === true;
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputWrap, error && styles.inputError]}>
        <TextInput
          accessibilityLabel={label}
          accessibilityState={{ disabled: input.editable === false }}
          placeholderTextColor={colors.muted}
          style={[
            styles.input,
            isPassword && styles.passwordInput,
            input.multiline && styles.inputMultiline,
          ]}
          {...input}
          secureTextEntry={isPassword && !passwordVisible}
        />
        {isPassword ? (
          <Pressable
            testID={
              input.testID ? `${input.testID}-visibility-toggle` : undefined
            }
            accessibilityRole="button"
            accessibilityLabel={
              passwordVisible ? "Hide password" : "Show password"
            }
            accessibilityState={{ selected: passwordVisible }}
            hitSlop={8}
            style={styles.passwordToggle}
            onPress={() => setPasswordVisible((visible) => !visible)}
          >
            <AntDesign
              name={passwordVisible ? "eye-invisible" : "eye"}
              size={19}
              color={colors.muted}
            />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <View style={styles.state} accessibilityRole="progressbar">
      <ActivityIndicator color={colors.teal} />
      <Text style={styles.description}>{label}</Text>
    </View>
  );
}

export function Empty({
  icon = "inbox",
  title,
  text,
}: {
  icon?: string;
  title: string;
  text?: string;
}) {
  return (
    <Card style={styles.empty}>
      <View style={styles.emptyIcon}>
        <AntDesign name={icon as never} size={22} color={colors.teal} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {text ? <Text style={styles.emptyText}>{text}</Text> : null}
    </Card>
  );
}

export function ErrorNotice({
  message,
  retry,
}: {
  message: string;
  retry?: () => void;
}) {
  return (
    <View style={styles.error} accessibilityRole="alert">
      <Text style={styles.errorText}>{message}</Text>
      {retry ? (
        <Pressable
          onPress={retry}
          accessibilityRole="button"
          accessibilityLabel="Try again"
          hitSlop={8}
          style={styles.retryHit}
        >
          <Text style={styles.retry}>Try again</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function ConfirmAction({
  title,
  description,
  label = "Delete",
  danger = true,
  onConfirm,
  children,
}: {
  title: string;
  description: string;
  label?: string;
  danger?: boolean;
  onConfirm: () => void | Promise<void>;
  children: (open: () => void) => ReactNode;
}) {
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onConfirm();
      setVisible(false);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {children(() => setVisible(true))}
      <Modal
        transparent
        visible={visible}
        animationType="fade"
        onRequestClose={() => {
          if (!busy) setVisible(false);
        }}
        statusBarTranslucent
      >
        <Pressable
          style={styles.backdrop}
          onPress={() => {
            if (!busy) setVisible(false);
          }}
        >
          <Pressable style={[styles.dialogWrap]} onPress={() => {}}>
            <Card style={styles.dialog}>
              <Text style={styles.dialogTitle}>{title}</Text>
              <Text style={styles.description}>{description}</Text>
              <View style={styles.dialogActions}>
                <Button
                  label="Cancel"
                  secondary
                  disabled={busy}
                  onPress={() => setVisible(false)}
                />
                <Button
                  label={busy ? "Please wait…" : label}
                  danger={danger}
                  disabled={busy}
                  onPress={() => void confirm()}
                />
              </View>
            </Card>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

export const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.cream },
  keyboardSafe: { flex: 1 },
  scroll: { paddingBottom: 72 },
  page: { padding: space.md, gap: space.sm },
  pageFill: { flex: 1 },
  footerRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  footer: {
    gap: 8,
    paddingHorizontal: space.md,
    paddingTop: 10,
    paddingBottom: 6,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.cream,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: space.sm,
    marginBottom: 2,
  },
  titleAction: { marginLeft: space.sm, alignSelf: "flex-start", paddingTop: 2 },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paper,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 2,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: "800",
    color: colors.teal,
    letterSpacing: 1.6,
    textTransform: "uppercase",
  },
  title: {
    fontFamily: type.title,
    color: colors.ink,
    fontSize: 22,
    lineHeight: 28,
    marginTop: 4,
  },
  description: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 4,
  },
  card: {
    backgroundColor: colors.paper,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: space.md,
    gap: space.sm,
    ...shadow,
  },
  button: {
    minHeight: 44,
    borderRadius: radius.md,
    backgroundColor: colors.teal,
    paddingHorizontal: space.lg,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
  },
  buttonSecondary: {
    backgroundColor: colors.paper,
    borderColor: colors.line,
    borderWidth: 1,
  },
  buttonDanger: {
    backgroundColor: colors.dangerBg,
    borderColor: colors.dangerBorder,
    borderWidth: 1,
  },
  buttonMuted: { opacity: 0.52 },
  buttonPressed: { opacity: 0.84 },
  buttonText: {
    color: colors.white,
    fontSize: 13,
    fontWeight: "800",
    textAlign: "center",
  },
  buttonSecondaryText: { color: colors.ink },
  buttonDangerText: { color: colors.coral },
  buttonTextDisabled: { opacity: 0.9 },
  field: { gap: 6 },
  label: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.ink,
    letterSpacing: 0.2,
  },
  input: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: colors.ink,
    fontSize: 15,
    textAlignVertical: "center",
    flex: 1,
  },
  inputWrap: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.paper,
    position: "relative",
  },
  passwordInput: { paddingRight: 50 },
  passwordToggle: {
    position: "absolute",
    right: 0,
    top: 0,
    width: 50,
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  inputMultiline: { minHeight: 72, paddingTop: 12, textAlignVertical: "top" },
  inputError: { borderColor: colors.coral },
  fieldError: { color: colors.coral, fontSize: 11, marginTop: 2 },
  state: { paddingVertical: 48, alignItems: "center", gap: 12 },
  empty: { alignItems: "center", paddingVertical: 28, gap: 10 },
  emptyIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.sage,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    color: colors.ink,
    fontFamily: type.title,
    fontSize: 18,
    textAlign: "center",
  },
  emptyText: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 2,
  },
  error: {
    padding: 12,
    backgroundColor: colors.coralSoft,
    borderRadius: radius.md,
    gap: 6,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
  },
  errorText: { color: colors.coral, fontSize: 13, lineHeight: 18 },
  retry: { color: colors.teal, fontWeight: "800", fontSize: 12 },
  retryHit: {
    alignSelf: "flex-start",
    paddingVertical: 4,
    paddingHorizontal: 2,
    minHeight: 44,
    justifyContent: "center",
  },
  backdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: "center",
    padding: 20,
  },
  dialogWrap: { width: "100%", maxWidth: 420, alignSelf: "center" },
  dialog: { gap: 14 },
  dialogTitle: {
    color: colors.ink,
    fontFamily: type.title,
    fontSize: 22,
    lineHeight: 26,
  },
  dialogActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    flexWrap: "wrap",
    marginTop: 4,
  },
});

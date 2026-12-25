import AntDesign from "@expo/vector-icons/AntDesign";
import { type ReactNode, useCallback, useRef, useState } from "react";
import {
  Pressable,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { Button } from "./Controls";
import { ErrorNotice } from "./Data";
import { control, createStyles, radius, space, type, useTheme } from "./theme";

const useStyles = createStyles((c) => ({
  field: { gap: space[1] },
  labelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
  },
  label: { ...type.meta, fontWeight: "600", color: c.ink },
  optional: {
    ...type.caption,
    color: c.muted,
    textTransform: "none",
    letterSpacing: 0,
  },
  hint: { ...type.meta, color: c.muted },
  error: { ...type.meta, color: c.negative },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.borderStrong,
    borderRadius: radius.sm,
    minHeight: control.md,
    paddingHorizontal: space[3],
  },
  inputWrapFocus: {
    borderColor: c.primary,
    borderWidth: 2,
    paddingHorizontal: space[3] - 1,
  },
  inputWrapError: { borderColor: c.negative },
  input: { flex: 1, ...type.body, color: c.ink, paddingVertical: space[2] },
  inputMultiline: { minHeight: 96, textAlignVertical: "top" },
  prefix: { ...type.caption, color: c.muted, marginRight: space[2] },
  amount: { ...type.data, fontSize: 20, lineHeight: 28 },
  toggle: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    marginRight: -space[1],
  },
  row: { flexDirection: "row", gap: space[3] },
  rowItem: { flex: 1, minWidth: 0 },
  actions: { gap: space[3] },
  actionsRow: { flexDirection: "row", gap: space[2] },
  picker: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[2],
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.borderStrong,
    borderRadius: radius.sm,
    minHeight: control.md,
    paddingHorizontal: space[3],
  },
  pickerText: { flex: 1, ...type.body, color: c.ink },
  pickerPlaceholder: { color: c.muted },
}));

/** Label, control, hint and error with the control's accessibility wired up. */
export function Field({
  label,
  hint,
  error,
  optional = false,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  children: ReactNode;
}) {
  const s = useStyles();
  return (
    <View style={s.field}>
      <View style={s.labelRow}>
        <Text style={s.label}>{label}</Text>
        {optional ? <Text style={s.optional}>Optional</Text> : null}
      </View>
      {children}
      {error ? (
        <Text style={s.error} accessibilityRole="alert">
          {error}
        </Text>
      ) : hint ? (
        <Text style={s.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

/** A labelled text input; passwords get a visibility toggle. */
export function Input(
  props: TextInputProps & {
    label: string;
    error?: string;
    hint?: string;
    optional?: boolean;
    prefix?: string;
  },
) {
  const {
    label,
    error,
    hint,
    optional,
    prefix,
    style,
    onFocus,
    onBlur,
    ...input
  } = props;
  const s = useStyles();
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  const isPassword = input.secureTextEntry === true;
  return (
    <Field label={label} error={error} hint={hint} optional={optional}>
      <View
        style={[
          s.inputWrap,
          focused && s.inputWrapFocus,
          error && s.inputWrapError,
        ]}
      >
        {prefix ? <Text style={s.prefix}>{prefix}</Text> : null}
        <TextInput
          accessibilityLabel={label}
          accessibilityState={{ disabled: input.editable === false }}
          placeholderTextColor={colors.muted}
          style={[s.input, input.multiline && s.inputMultiline, style]}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...input}
          secureTextEntry={isPassword && !visible}
        />
        {isPassword ? (
          <Pressable
            testID={
              input.testID ? `${input.testID}-visibility-toggle` : undefined
            }
            accessibilityRole="button"
            accessibilityLabel={visible ? "Hide password" : "Show password"}
            accessibilityState={{ selected: visible }}
            hitSlop={8}
            style={s.toggle}
            onPress={() => setVisible((v) => !v)}
          >
            <AntDesign
              name={visible ? "eye-invisible" : "eye"}
              size={19}
              color={colors.muted}
            />
          </Pressable>
        ) : null}
      </View>
    </Field>
  );
}

/** Money entry: currency prefix, decimal keyboard, tabular digits. */
export function AmountInput(
  props: Omit<TextInputProps, "keyboardType"> & {
    label: string;
    currency: string;
    error?: string;
    hint?: string;
  },
) {
  const { currency, style, ...rest } = props;
  const s = useStyles();
  return (
    <Input
      {...rest}
      prefix={currency}
      keyboardType="decimal-pad"
      inputMode="decimal"
      placeholder={rest.placeholder ?? "0.00"}
      style={[s.amount, style]}
    />
  );
}

/** A tappable value that opens a chooser (sheet) elsewhere. */
export function PickerField({
  label,
  value,
  placeholder = "Choose",
  onPress,
  error,
  hint,
  optional,
  icon = "down",
  testID,
}: {
  label: string;
  value?: string;
  placeholder?: string;
  onPress: () => void;
  error?: string;
  hint?: string;
  optional?: boolean;
  icon?: keyof typeof AntDesign.glyphMap;
  testID?: string;
}) {
  const s = useStyles();
  const { colors } = useTheme();
  return (
    <Field label={label} error={error} hint={hint} optional={optional}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ?? placeholder}`}
        testID={testID}
        style={[s.picker, error && s.inputWrapError]}
      >
        <Text
          style={[s.pickerText, !value && s.pickerPlaceholder]}
          numberOfLines={1}
        >
          {value ?? placeholder}
        </Text>
        <AntDesign name={icon} size={13} color={colors.muted} />
      </Pressable>
    </Field>
  );
}

/**
 * The state of a form's one request: `run(fn)` ignores a second call while one
 * is in flight, clears `error`, and keeps the thrown message (or `fallback`).
 */
export function useSubmit(fallback = "Something went wrong.") {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef(false);
  const run = useCallback(
    async (fn: () => Promise<void>, message = fallback) => {
      if (inFlight.current) return;
      inFlight.current = true;
      setBusy(true);
      setError("");
      try {
        await fn();
      } catch (cause) {
        setError(
          cause instanceof Error && cause.message ? cause.message : message,
        );
      } finally {
        inFlight.current = false;
        setBusy(false);
      }
    },
    [fallback],
  );
  return { busy, error, run, setError };
}

export function FieldRow({ children }: { children: ReactNode }) {
  const s = useStyles();
  return (
    <View style={s.row}>
      {Array.isArray(children)
        ? children.map((child, i) => (
            <View key={i} style={s.rowItem}>
              {child}
            </View>
          ))
        : children}
    </View>
  );
}

/** Primary on the right, cancel on the left, the form-level error above. */
export function FormActions({
  primary,
  onCancel,
  cancelLabel = "Cancel",
  error,
}: {
  primary: ReactNode;
  onCancel?: () => void;
  cancelLabel?: string;
  error?: string;
}) {
  const s = useStyles();
  return (
    <View style={s.actions}>
      {error ? <ErrorNotice message={error} /> : null}
      <View style={s.actionsRow}>
        {onCancel ? (
          <View style={{ flex: 1 }}>
            <Button label={cancelLabel} onPress={onCancel} />
          </View>
        ) : null}
        <View style={{ flex: 2 }}>{primary}</View>
      </View>
    </View>
  );
}

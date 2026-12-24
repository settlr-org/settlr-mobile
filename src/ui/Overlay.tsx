import AntDesign from "@expo/vector-icons/AntDesign";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, IconButton } from "./Controls";
import { ListRow } from "./Data";
import { Card } from "./Layout";
import {
  control,
  createStyles,
  radius,
  shadow,
  space,
  type,
  useReducedMotion,
  useTheme,
} from "./theme";

const useStyles = createStyles((c) => ({
  backdrop: { flex: 1, backgroundColor: c.scrim, justifyContent: "flex-end" },
  backdropCenter: { justifyContent: "center", padding: space[5] },
  sheet: {
    backgroundColor: c.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    maxHeight: "92%",
    ...shadow(c),
  },
  grabber: {
    alignSelf: "center",
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: c.borderStrong,
    marginTop: space[2],
  },
  sheetHead: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: space[3],
    paddingHorizontal: space[4],
    paddingTop: space[3],
    paddingBottom: space[2],
  },
  sheetTitle: { ...type.title, color: c.ink },
  sheetDescription: { ...type.meta, color: c.muted, marginTop: 2 },
  sheetBody: {
    paddingHorizontal: space[4],
    paddingBottom: space[4],
    gap: space[4],
  },
  sheetFooter: {
    paddingHorizontal: space[4],
    paddingTop: space[3],
    borderTopWidth: 1,
    borderTopColor: c.divider,
  },
  dialog: {
    backgroundColor: c.surface,
    borderRadius: radius.lg,
    padding: space[5],
    gap: space[2],
    ...shadow(c),
  },
  dialogTitle: { ...type.heading, color: c.ink },
  dialogText: { ...type.meta, color: c.muted },
  dialogActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: space[2],
    marginTop: space[3],
  },
  toastWrap: {
    position: "absolute",
    left: space[4],
    right: space[4],
    alignItems: "center",
  },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    backgroundColor: c.band,
    borderRadius: radius.md,
    paddingHorizontal: space[4],
    paddingVertical: space[3],
    minHeight: control.md,
    maxWidth: 520,
    ...shadow(c),
  },
  toastText: { ...type.meta, color: c.bandText, flex: 1 },
  toastAction: {
    ...type.meta,
    fontWeight: "700",
    color: c.bandText,
  },
}));

/**
 * A bottom sheet for forms and choosers. Content scrolls; the footer stays put.
 * Closes on the backdrop, the close button and the hardware back button.
 */
export function Sheet({
  visible,
  title,
  description,
  onClose,
  children,
  footer,
  testID,
}: {
  visible: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  testID?: string;
}) {
  const s = useStyles();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const slide = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(slide, {
      toValue: visible ? 1 : 0,
      duration: reducedMotion ? 0 : 240,
      useNativeDriver: true,
    }).start();
  }, [reducedMotion, slide, visible]);
  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable
          style={s.backdrop}
          onPress={onClose}
          accessibilityLabel="Close"
          accessibilityRole="button"
        >
          <Animated.View
            style={[
              s.sheet,
              { paddingBottom: Math.max(insets.bottom, space[3]) },
              {
                transform: [
                  {
                    translateY: slide.interpolate({
                      inputRange: [0, 1],
                      outputRange: [60, 0],
                    }),
                  },
                ],
              },
            ]}
            accessibilityViewIsModal
            testID={testID}
          >
            <Pressable onPress={() => {}} style={{ flexShrink: 1 }}>
              <View style={s.grabber} />
              <View style={s.sheetHead}>
                <View style={{ flex: 1 }}>
                  <Text style={s.sheetTitle} accessibilityRole="header">
                    {title}
                  </Text>
                  {description ? (
                    <Text style={s.sheetDescription}>{description}</Text>
                  ) : null}
                </View>
                <IconButton
                  label="Close"
                  icon="close"
                  tone="muted"
                  onPress={onClose}
                  testID={testID ? `${testID}-close` : undefined}
                />
              </View>
              <ScrollView
                contentContainerStyle={s.sheetBody}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                bounces={false}
              >
                {children}
              </ScrollView>
              {footer ? <View style={s.sheetFooter}>{footer}</View> : null}
            </Pressable>
          </Animated.View>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** A short question with one or two answers. */
export function Dialog({
  visible,
  title,
  description,
  onClose,
  actions,
  children,
  testID,
}: {
  visible: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  actions?: ReactNode;
  children?: ReactNode;
  testID?: string;
}) {
  const s = useStyles();
  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Pressable
        style={[s.backdrop, s.backdropCenter]}
        onPress={onClose}
        accessibilityLabel="Close"
        accessibilityRole="button"
      >
        <Pressable
          onPress={() => {}}
          style={s.dialog}
          accessibilityViewIsModal
          testID={testID}
        >
          <Text style={s.dialogTitle} accessibilityRole="header">
            {title}
          </Text>
          {description ? <Text style={s.dialogText}>{description}</Text> : null}
          {children}
          {actions ? <View style={s.dialogActions}>{actions}</View> : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

type ConfirmOptions = {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
};
const ConfirmContext = createContext<
  ((o: ConfirmOptions) => Promise<boolean>) | null
>(null);

/** `const confirm = useConfirm(); if (await confirm({ title, danger: true })) …` */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<
    (ConfirmOptions & { resolve: (ok: boolean) => void }) | null
  >(null);
  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => setState({ ...options, resolve })),
    [],
  );
  const settle = (ok: boolean) => {
    state?.resolve(ok);
    setState(null);
  };
  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Dialog
        visible={state !== null}
        title={state?.title ?? ""}
        description={state?.description}
        onClose={() => settle(false)}
        testID="confirm-dialog"
        actions={
          <>
            <Button
              label={state?.cancelLabel ?? "Cancel"}
              onPress={() => settle(false)}
              testID="confirm-cancel"
            />
            <Button
              label={state?.confirmLabel ?? "Confirm"}
              variant={state?.danger ? "danger" : "primary"}
              onPress={() => settle(true)}
              testID="confirm-accept"
            />
          </>
        }
      />
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error("useConfirm needs ConfirmProvider");
  return confirm;
}

/**
 * The old inline confirm, kept for screens not yet on useConfirm:
 * `<ConfirmAction …>{(open) => <Button onPress={open} />}</ConfirmAction>`.
 */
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
  const run = async () => {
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
      <Dialog
        visible={visible}
        title={title}
        description={description}
        onClose={() => !busy && setVisible(false)}
        actions={
          <>
            <Button
              label="Cancel"
              disabled={busy}
              onPress={() => setVisible(false)}
            />
            <Button
              label={label}
              variant={danger ? "danger" : "primary"}
              loading={busy}
              onPress={() => void run()}
            />
          </>
        }
      />
    </>
  );
}

type Toast = {
  id: number;
  message: string;
  action?: { label: string; onPress: () => void };
};
const ToastContext = createContext<((toast: Omit<Toast, "id">) => void) | null>(
  null,
);

export function ToastProvider({ children }: { children: ReactNode }) {
  const s = useStyles();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((next: Omit<Toast, "id">) => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ ...next, id: Date.now() });
    timer.current = setTimeout(() => setToast(null), next.action ? 6000 : 3500);
  }, []);
  const value = useMemo(() => show, [show]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast ? (
        <View
          style={[s.toastWrap, { bottom: insets.bottom + 88 }]}
          pointerEvents="box-none"
        >
          <View
            style={s.toast}
            accessibilityLiveRegion="polite"
            accessibilityRole="alert"
            testID="toast"
          >
            <AntDesign
              name="check-circle"
              size={16}
              color={s.toastText.color as string}
            />
            <Text style={s.toastText}>{toast.message}</Text>
            {toast.action ? (
              <Pressable
                onPress={() => {
                  toast.action?.onPress();
                  setToast(null);
                }}
                accessibilityRole="button"
                accessibilityLabel={toast.action.label}
                hitSlop={8}
              >
                <Text style={s.toastAction}>{toast.action.label}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const show = useContext(ToastContext);
  if (!show) throw new Error("useToast needs ToastProvider");
  return show;
}

const useChooserStyles = createStyles(() => ({
  dot: { width: 12, height: 12, borderRadius: 6 },
}));
function ChooserDot({ color }: { color: string }) {
  const s = useChooserStyles();
  return <View style={[s.dot, { backgroundColor: color }]} />;
}

export type ChooserOption<T extends string> = {
  value: T;
  label: string;
  meta?: string;
  color?: string | null;
  leading?: ReactNode;
};

/** A single-choice chooser in a sheet; picking a row closes it. */
export function ChooserSheet<T extends string>({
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
  options: ChooserOption<T>[];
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
              option.color ? (
                <ChooserDot color={option.color} />
              ) : (
                option.leading
              )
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

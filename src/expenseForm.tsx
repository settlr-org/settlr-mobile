// The one shared-expense form: its state, validation and request body
// (`useExpenseForm`) and its fields (`ExpenseFields`). The quick-add screen,
// the group composer and the expense editor each keep only what differs:
// where the body goes and which pickers sit beside the fields.

import AntDesign from "@expo/vector-icons/AntDesign";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { Keyboard, Text, View } from "react-native";
import {
  buildSplits,
  SPLIT_LABELS,
  SPLIT_MODES,
  type SplitMode,
  type SplitPayload,
  splitDefaults,
  splitUnit,
  toMinor,
} from "./splits";
import {
  AmountInput,
  Avatar,
  Card,
  Chip,
  ChipRow,
  createStyles,
  Field,
  formatAmount,
  Input,
  LinkText,
  radius,
  Segmented,
  Stack,
  type,
  useSubmit,
  useTheme,
} from "./ui";

export type ExpenseFormValues = {
  description: string;
  amount: string;
  payer: string;
  expenseDate: string;
  categoryId: string;
  notes: string;
  splitMode: SplitMode;
  participants: string[];
  splitValues: Record<string, string>;
};

export type ExpenseFormError = {
  field?: "description" | "amount";
  message: string;
};

/** The request body for POST /groups/:id/expenses and PATCH /expenses/:id. */
export type ExpenseBody = {
  description: string;
  amount: number;
  currency: string;
  paid_by: string;
  expense_date: string;
  category_id: string | null | undefined;
  notes: string | undefined;
  split_mode: SplitMode;
  splits: SplitPayload[];
};

export type ExpenseFormOptions = {
  initial?: Partial<ExpenseFormValues>;
  /** The message when the description is blank. */
  descriptionMessage?: string;
  /** The message when the request fails without one of its own. */
  fallback?: string;
  /** Fill each person's value from `splitDefaults` when the mode or the people change. */
  prefill?: boolean;
  /**
   * Editing an existing expense: the split rule and its participants are
   * fixed (none means no splits), and blank notes or category clear the
   * stored ones instead of being left out.
   */
  edit?: boolean;
};

const EMPTY: ExpenseFormValues = {
  description: "",
  amount: "",
  payer: "",
  expenseDate: "",
  categoryId: "",
  notes: "",
  splitMode: "EQUAL",
  participants: [],
  splitValues: {},
};

/** Only digits, a decimal point and thousands commas, as the amount fields take. */
const digits = (value: string) => value.replace(/[^0-9.,]/g, "");

/** The Idempotency-Key for one create request. */
export const idempotencyKey = () =>
  `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

export function useExpenseForm({
  initial,
  descriptionMessage = "Add a description.",
  fallback = "Could not save expense.",
  prefill = false,
  edit = false,
}: ExpenseFormOptions = {}) {
  const [values, setValues] = useState<ExpenseFormValues>({
    ...EMPTY,
    ...initial,
  });
  const [field, setField] = useState<ExpenseFormError["field"]>();
  const submit = useSubmit(fallback);
  const { setError: setSubmitError } = submit;
  const { participants, splitMode } = values;
  const cents = toMinor(values.amount);
  const fewParticipants = participants.length < 2;

  const patch = useCallback(
    (next: Partial<ExpenseFormValues>) =>
      setValues((current) => ({ ...current, ...next })),
    [],
  );
  const clearError = useCallback(() => {
    setField(undefined);
    setSubmitError("");
  }, [setSubmitError]);
  const setError = (message: string, at?: ExpenseFormError["field"]) => {
    setField(at);
    setSubmitError(message);
  };

  // Exact, % and shares need two people; with fewer the split goes back to equal.
  useEffect(() => {
    if (!edit && fewParticipants && splitMode !== "EQUAL")
      patch({ splitMode: "EQUAL", splitValues: {} });
  }, [edit, fewParticipants, splitMode, patch]);

  const changeSplitMode = (mode: SplitMode) => {
    if (edit || (fewParticipants && mode !== "EQUAL")) return;
    patch({
      splitMode: mode,
      splitValues: prefill ? splitDefaults(mode, participants, cents) : {},
    });
    clearError();
  };

  /** Participants changed: keep the values of those who stay, fill the newcomers'. */
  const setParticipants = (next: string[]) => {
    if (edit) return;
    setValues((current) => ({
      ...current,
      participants: next,
      splitValues:
        current.splitMode === "EQUAL"
          ? current.splitValues
          : {
              ...(prefill
                ? splitDefaults(
                    current.splitMode,
                    next.filter((id) => !current.splitValues[id]),
                    cents,
                  )
                : {}),
              ...Object.fromEntries(
                Object.entries(current.splitValues).filter(([id]) =>
                  next.includes(id),
                ),
              ),
            },
    }));
  };

  const toggleParticipant = (id: string) =>
    setParticipants(
      participants.includes(id)
        ? participants.filter((item) => item !== id)
        : [...participants, id],
    );

  const setSplitValue = (id: string, value: string) => {
    setValues((current) => ({
      ...current,
      splitValues: { ...current.splitValues, [id]: digits(value) },
    }));
    clearError();
  };

  /** The body for `currency`, or the first thing wrong with the form (also set as its error). */
  const toBody = (currency: string): ExpenseBody | ExpenseFormError => {
    if (!values.description.trim())
      return { field: "description", message: descriptionMessage };
    if (!Number.isFinite(cents) || cents <= 0)
      return { field: "amount", message: "Enter an amount greater than 0." };
    if (!values.payer) return { message: "Choose who paid." };
    const built =
      edit && !participants.length
        ? { ok: true as const, splits: [] }
        : buildSplits(splitMode, participants, values.splitValues, cents);
    if (!built.ok) return { message: built.error };
    const notes = values.notes.trim();
    return {
      description: values.description.trim(),
      amount: cents,
      currency,
      paid_by: values.payer,
      expense_date: values.expenseDate,
      category_id: values.categoryId || (edit ? null : undefined),
      notes: edit ? notes : notes || undefined,
      split_mode: splitMode,
      splits: built.splits,
    };
  };

  /** Validate, then send the body once; failures land in `error`. */
  const save = (
    currency: string,
    send: (body: ExpenseBody) => Promise<void>,
  ) => {
    if (submit.busy) return Promise.resolve();
    const body = toBody(currency);
    if ("message" in body) {
      setError(body.message, body.field);
      return Promise.resolve();
    }
    setField(undefined);
    return submit.run(() => send(body));
  };

  const error: ExpenseFormError | undefined = submit.error
    ? { field, message: submit.error }
    : undefined;

  return {
    ...values,
    cents,
    fewParticipants,
    edit,
    error,
    busy: submit.busy,
    patch,
    setDescription: (description: string) => {
      patch({ description });
      clearError();
    },
    setAmount: (amount: string) => {
      patch({ amount: digits(amount) });
      clearError();
    },
    setParticipants,
    toggleParticipant,
    changeSplitMode,
    setSplitValue,
    setError,
    clearError,
    toBody,
    save,
  };
}

export type ExpenseForm = ReturnType<typeof useExpenseForm>;

const useStyles = createStyles((c) => ({
  iconSquare: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: c.brandSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  help: { ...type.meta, color: c.muted },
  summaryTitle: { ...type.heading, color: c.ink },
}));

/**
 * The form's fields in their one order: description, amount, paid-by chips,
 * the caller's pickers (group, category, date…), split mode, participants,
 * each person's value, notes. `testID` prefixes every field's id; `memberKey`
 * picks what the per-member ids end in (the member's id by default).
 */
export function ExpenseFields({
  form,
  members,
  currency,
  testID,
  memberKey = (member) => member.id,
  userId,
  pickers,
  payerChips = true,
  inlineErrors = false,
  amountHint,
}: {
  form: ExpenseForm;
  members: { id: string; name: string }[];
  currency: string;
  testID: string;
  memberKey?: (member: { id: string; name: string }, index: number) => string;
  /** The signed-in member reads "You". */
  userId?: string;
  pickers?: ReactNode;
  payerChips?: boolean;
  /** Show the description and amount errors on their inputs, not only in the footer. */
  inlineErrors?: boolean;
  amountHint?: string;
}) {
  const s = useStyles();
  const { colors } = useTheme();
  const { splitMode, participants, fewParticipants, cents, error, edit } = form;
  const name = (id: string) =>
    id === userId
      ? "You"
      : members.find((member) => member.id === id)?.name || "Member";
  const keyOf = (id: string) => {
    const index = members.findIndex((member) => member.id === id);
    return index === -1 ? id : memberKey(members[index], index);
  };
  const fieldError = (at: ExpenseFormError["field"]) =>
    inlineErrors && error && error.field === at ? error.message : undefined;
  const perPerson =
    participants.length && Number.isFinite(cents) && cents > 0
      ? formatAmount(Math.round(cents / participants.length), currency)
      : null;
  const people = members.filter((member) => participants.includes(member.id));

  return (
    <>
      <Input
        label="Description"
        testID={`${testID}-description`}
        value={form.description}
        onChangeText={form.setDescription}
        placeholder="Dinner, taxi, groceries…"
        returnKeyType="next"
        maxLength={120}
        error={fieldError("description")}
      />
      <AmountInput
        label="Amount"
        currency={currency}
        testID={`${testID}-amount`}
        value={form.amount}
        onChangeText={form.setAmount}
        returnKeyType="done"
        onSubmitEditing={Keyboard.dismiss}
        hint={amountHint}
        error={fieldError("amount")}
        accessibilityLabel="Expense amount"
      />
      {payerChips ? (
        <Field label="Paid by">
          <ChipRow wrap label="Paid by">
            {members.map((member, index) => (
              <Chip
                key={member.id}
                label={name(member.id)}
                selected={form.payer === member.id}
                leading={<Avatar name={member.name} size={20} />}
                testID={`${testID}-payer-${memberKey(member, index)}`}
                onPress={() => {
                  form.patch({ payer: member.id });
                  form.clearError();
                }}
              />
            ))}
          </ChipRow>
        </Field>
      ) : null}
      {pickers}

      {!edit ? (
        <Field
          label="Split method"
          hint={
            fewParticipants
              ? "Add at least one more participant to use Exact, % or Shares."
              : undefined
          }
        >
          <Segmented<SplitMode>
            label="Split method"
            value={splitMode}
            onChange={form.changeSplitMode}
            testID={`${testID}-split-mode`}
            options={SPLIT_MODES.map((mode) => ({
              value: mode,
              label: SPLIT_LABELS[mode].short,
              testID: `${testID}-split-${mode.toLowerCase()}`,
            }))}
          />
        </Field>
      ) : null}

      {!edit ? (
        <Field
          label="Split with"
          hint={`${participants.length} selected · everyone included by default`}
        >
          <Stack gap={2}>
            {members.length ? (
              <ChipRow wrap label="Participants">
                {members.map((member, index) => (
                  <Chip
                    key={member.id}
                    label={name(member.id)}
                    selected={participants.includes(member.id)}
                    onPress={() => form.toggleParticipant(member.id)}
                    leading={<Avatar name={member.name} size={20} />}
                    testID={`${testID}-participant-${memberKey(member, index)}`}
                  />
                ))}
              </ChipRow>
            ) : (
              <Text style={s.help}>No members found.</Text>
            )}
            {members.length ? (
              <LinkText
                label="Select everyone"
                onPress={() =>
                  form.setParticipants(members.map((member) => member.id))
                }
                testID={`${testID}-select-everyone`}
              />
            ) : null}
          </Stack>
        </Field>
      ) : null}

      <Card tone="muted">
        <Stack row align="center" gap={3}>
          <View style={s.iconSquare}>
            <AntDesign name="team" size={16} color={colors.primaryStrong} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.summaryTitle}>{SPLIT_LABELS[splitMode].title}</Text>
            <Text style={s.help} numberOfLines={2}>
              {participants.length
                ? `Split between ${participants.length} ${participants.length === 1 ? "person" : "people"}`
                : "Select at least one person"}
              {splitMode === "EQUAL" && perPerson ? ` · ${perPerson} each` : ""}
            </Text>
          </View>
        </Stack>
      </Card>

      {splitMode !== "EQUAL" && people.length ? (
        <Card>
          <Stack gap={3}>
            <Text style={s.summaryTitle}>
              {SPLIT_LABELS[splitMode].prompt(currency)}
            </Text>
            {people.map((member) => {
              const id = member.id;
              const onChange = (value: string) => form.setSplitValue(id, value);
              return splitMode === "EXACT" ? (
                <AmountInput
                  key={id}
                  label={name(id)}
                  currency={currency}
                  testID={`${testID}-split-value-${keyOf(id)}`}
                  value={form.splitValues[id] || ""}
                  onChangeText={onChange}
                  accessibilityLabel={`exact for ${name(id)}`}
                />
              ) : (
                <Input
                  key={id}
                  label={name(id)}
                  prefix={splitUnit(splitMode, currency)}
                  testID={`${testID}-split-value-${keyOf(id)}`}
                  value={form.splitValues[id] || ""}
                  onChangeText={onChange}
                  keyboardType="decimal-pad"
                  inputMode="decimal"
                  placeholder="0"
                  accessibilityLabel={`${splitMode.toLowerCase()} for ${name(id)}`}
                />
              );
            })}
          </Stack>
        </Card>
      ) : null}

      <Input
        label="Notes"
        optional
        testID={`${testID}-notes`}
        value={form.notes}
        onChangeText={(notes) => form.patch({ notes })}
        placeholder="Add a note…"
        multiline
        numberOfLines={2}
      />
    </>
  );
}

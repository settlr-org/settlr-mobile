import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { apiFetch } from "../../src/api";
import { useSession } from "../../src/session";
import { colors } from "../../src/theme";
import {
  Button,
  Card,
  ConfirmAction,
  ErrorNotice,
  Field,
  FormActions,
  Loading,
  PageTitle,
  Screen,
} from "../../src/ui-legacy";
import {
  Budget,
  CURRENCIES,
  errorText,
  minorToInput,
  parseAmount,
  walletWrite,
} from "../../src/wallet";
import { Chip, ChipRow, Label, useWalletRefs } from "../../src/wallet-ui-legacy";

export default function BudgetEdit() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { user } = useSession();
  const { refs, error: refsError, reload } = useWalletRefs();
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState(user?.default_currency || "NPR");
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [accountIds, setAccountIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(Boolean(id));
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    apiFetch<Budget>(`/api/v1/budgets/${id}`)
      .then((b) => {
        setName(b.name);
        setAmount(minorToInput(b.amount));
        setCurrency(b.currency);
        setCategoryIds(b.category_ids ?? []);
        setAccountIds(b.account_ids ?? []);
      })
      .catch((cause) =>
        setError(errorText(cause, "Could not load the budget.")),
      )
      .finally(() => setLoading(false));
  }, [id]);

  const toggle = (list: string[], value: string) =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  const save = async () => {
    if (busy) return;
    const minor = parseAmount(amount);
    if (!name.trim()) {
      setError("Give the budget a name.");
      return;
    }
    if (!minor) {
      setError("Enter a limit greater than zero.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await walletWrite(
        id ? `/api/v1/budgets/${id}` : "/api/v1/budgets",
        id ? "PATCH" : "POST",
        {
          name: name.trim(),
          amount: minor,
          currency,
          category_ids: categoryIds,
          account_ids: accountIds,
        },
      );
      router.back();
    } catch (cause) {
      setError(errorText(cause, "Could not save the budget."));
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await walletWrite(`/api/v1/budgets/${id}`, "DELETE");
      router.back();
    } catch (cause) {
      setError(errorText(cause, "Could not delete the budget."));
      setBusy(false);
    }
  };

  if (loading || (!refs && !refsError))
    return (
      <Screen>
        <Loading />
      </Screen>
    );

  return (
    <Screen
      footer={
        <FormActions
          error={error}
          onCancel={() => router.back()}
          primary={
            <Button
              label={busy ? "Saving…" : id ? "Save changes" : "Create budget"}
              disabled={busy}
              onPress={() => void save()}
              testID="budget-submit"
            />
          }
        />
      }
    >
      <PageTitle
        back
        eyebrow="WALLET"
        title={id ? "Edit budget" : "New budget"}
        description="A monthly limit for one or more categories."
      />
      {refsError ? (
        <ErrorNotice message={refsError} retry={() => void reload()} />
      ) : null}
      <Card>
        <Field
          label="Name"
          testID="budget-name"
          value={name}
          onChangeText={setName}
          placeholder="Groceries"
          maxLength={60}
          autoFocus={!id}
        />
        <Field
          label={`Monthly limit (${currency})`}
          testID="budget-amount"
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          placeholder="0.00"
        />
        <Label>Currency</Label>
        <ChipRow
          options={CURRENCIES.map((c) => ({ value: c, label: c }))}
          value={currency}
          onChange={(c) => c && setCurrency(c)}
        />
        <Label>Categories</Label>
        <Text style={s.help}>
          Leave all unselected to count every category.
        </Text>
        <View style={s.wrap}>
          {(refs?.categories ?? []).map((c) => (
            <Chip
              key={c.id}
              label={c.name}
              color={c.color}
              active={categoryIds.includes(c.id)}
              onPress={() => setCategoryIds((ids) => toggle(ids, c.id))}
            />
          ))}
        </View>
        {refs && refs.accounts.length > 1 ? (
          <>
            <Label>Accounts</Label>
            <Text style={s.help}>Leave unselected to count every account.</Text>
            <View style={s.wrap}>
              {refs.accounts
                .filter((a) => !a.archived)
                .map((a) => (
                  <Chip
                    key={a.id}
                    label={a.name}
                    color={a.color}
                    active={accountIds.includes(a.id)}
                    onPress={() => setAccountIds((ids) => toggle(ids, a.id))}
                  />
                ))}
            </View>
          </>
        ) : null}
      </Card>
      {id ? (
        <Card>
          <ConfirmAction
            title="Delete budget?"
            description="Only the limit is removed; transactions stay."
            label="Delete budget"
            danger
            onConfirm={remove}
          >
            {(open) => (
              <Button
                label="Delete budget"
                danger
                disabled={busy}
                onPress={open}
              />
            )}
          </ConfirmAction>
        </Card>
      ) : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  help: { color: colors.muted, fontSize: 11, lineHeight: 15 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
});

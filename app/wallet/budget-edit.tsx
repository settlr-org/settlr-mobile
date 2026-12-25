import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { apiFetch } from "../../src/api";
import { useSession } from "../../src/session";
import {
  AmountInput,
  Button,
  Card,
  Chip,
  ChipRow,
  ConfirmAction,
  ErrorNotice,
  Field,
  FormActions,
  Header,
  Input,
  PickerField,
  Screen,
  SkeletonRows,
  Stack,
} from "../../src/ui";
import {
  Budget,
  CURRENCIES,
  errorText,
  minorToInput,
  parseAmount,
  walletWrite,
} from "../../src/wallet";
import { useWalletRefs } from "../../src/wallet/data";
import { ColorDot, OptionSheet } from "../../src/wallet/ui";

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
  const [nameError, setNameError] = useState("");
  const [amountError, setAmountError] = useState("");
  const [currencyOpen, setCurrencyOpen] = useState(false);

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
    setNameError("");
    setAmountError("");
    const minor = parseAmount(amount);
    if (!name.trim()) {
      setNameError("Give the budget a name.");
      return;
    }
    if (!minor) {
      setAmountError("Enter a limit greater than zero.");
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

  const header = (
    <Header
      back
      eyebrow="WALLET"
      title={id ? "Edit budget" : "New budget"}
      description="A monthly limit for one or more categories."
    />
  );

  if (loading || (!refs && !refsError))
    return (
      <Screen>
        {header}
        <Card flush>
          <SkeletonRows count={4} />
        </Card>
      </Screen>
    );

  const accounts = (refs?.accounts ?? []).filter((a) => !a.archived);

  return (
    <Screen
      footer={
        <FormActions
          error={error}
          onCancel={() => router.back()}
          primary={
            <Button
              label={busy ? "Saving…" : id ? "Save changes" : "Create budget"}
              variant="primary"
              loading={busy}
              onPress={() => void save()}
              testID="budget-submit"
            />
          }
        />
      }
    >
      {header}
      {refsError ? (
        <ErrorNotice message={refsError} retry={() => void reload()} />
      ) : null}
      <Card>
        <Stack gap={4}>
          <AmountInput
            label="Monthly limit"
            currency={currency}
            testID="budget-amount"
            value={amount}
            onChangeText={(v) => {
              setAmount(v);
              if (amountError) setAmountError("");
            }}
            autoFocus={!id}
            error={amountError}
          />
          <Input
            label="Name"
            testID="budget-name"
            value={name}
            onChangeText={(v) => {
              setName(v);
              if (nameError) setNameError("");
            }}
            placeholder="Groceries"
            maxLength={60}
            error={nameError}
          />
          <PickerField
            label="Currency"
            value={currency}
            onPress={() => setCurrencyOpen(true)}
            testID="budget-currency"
          />
          <Field
            label="Categories"
            hint="Leave all unselected to count every category."
          >
            <ChipRow wrap label="Categories">
              {(refs?.categories ?? []).map((c) => (
                <Chip
                  key={c.id}
                  label={c.name}
                  leading={<ColorDot color={c.color} />}
                  selected={categoryIds.includes(c.id)}
                  onPress={() => setCategoryIds((ids) => toggle(ids, c.id))}
                />
              ))}
            </ChipRow>
          </Field>
          {accounts.length > 1 ? (
            <Field
              label="Accounts"
              hint="Leave unselected to count every account."
            >
              <ChipRow wrap label="Accounts">
                {accounts.map((a) => (
                  <Chip
                    key={a.id}
                    label={a.name}
                    leading={<ColorDot color={a.color} />}
                    selected={accountIds.includes(a.id)}
                    onPress={() => setAccountIds((ids) => toggle(ids, a.id))}
                  />
                ))}
              </ChipRow>
            </Field>
          ) : null}
        </Stack>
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
                variant="danger"
                disabled={busy}
                onPress={open}
                testID="budget-delete"
              />
            )}
          </ConfirmAction>
        </Card>
      ) : null}
      <OptionSheet
        visible={currencyOpen}
        title="Currency"
        options={CURRENCIES.map((c) => ({ value: c, label: c }))}
        value={currency}
        onChange={(c) => c && setCurrency(c)}
        onClose={() => setCurrencyOpen(false)}
        testID="budget-currency-sheet"
      />
    </Screen>
  );
}

import AntDesign from "@expo/vector-icons/AntDesign";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Keyboard } from "react-native";
import { apiFetch } from "../../src/api";
import { useScreenData } from "../../src/screenData";
import type { Category, PersonalExpense } from "../../src/types";
import { shortDate } from "../../src/types";
import {
  Amount,
  AmountInput,
  Badge,
  Button,
  Card,
  Chip,
  ChipRow,
  ConfirmAction,
  EmptyState,
  ErrorNotice,
  ErrorState,
  Field,
  FormActions,
  Header,
  IconButton,
  Input,
  ListRow,
  Screen,
  Section,
  Sheet,
  Skeleton,
  SkeletonRows,
  Stack,
  Stat,
  formatAmount,
  useTheme,
  useToast,
} from "../../src/ui";
import { Subhead } from "../../src/wallet/ui";

type Stats = {
  total: number;
  by_category:
    Record<string, number> | { category_id: string; total: number }[];
};
type Budget = { month: string; amount: number; currency: string };
const today = () => new Date().toISOString().slice(0, 10);

export default function Personal() {
  const params = useLocalSearchParams<{ new?: string }>();
  const { colors } = useTheme();
  const month = today().slice(0, 7);
  const monthLabel = new Date(`${month}-01T00:00:00`).toLocaleDateString(
    undefined,
    { month: "short", year: "numeric" },
  );
  const { data, loading, error, reload } = useScreenData(
    async () => {
      const [e, c, s, b] = await Promise.all([
        apiFetch<{ data: PersonalExpense[] }>("/api/v1/personal/expenses"),
        apiFetch<{ data: Category[] }>("/api/v1/categories"),
        apiFetch<Stats>("/api/v1/personal/stats"),
        apiFetch<Budget>(`/api/v1/personal/budget?month=${month}`),
      ]);
      return { expenses: e.data, categories: c.data, stats: s, budget: b };
    },
    [month],
    "Unable to load personal spending.",
  );
  const [editor, setEditor] = useState<PersonalExpense | null | undefined>();
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  useEffect(() => {
    if (params.new === "1") setEditor(null);
  }, [params.new]);

  const expenses = data?.expenses ?? [];
  const categories = data?.categories ?? [];
  const stats = data?.stats;
  const budget = data?.budget;
  const ownCategories = useMemo(
    () => categories.filter((c) => !c.is_system),
    [categories],
  );
  const systemCategories = useMemo(
    () => categories.filter((c) => c.is_system),
    [categories],
  );
  const budgetPercent = useMemo(
    () =>
      budget?.amount
        ? Math.round(((stats?.total || 0) / budget.amount) * 100)
        : 0,
    [budget, stats],
  );
  const currency = budget?.currency || expenses[0]?.currency || "NPR";

  const exportAs = async (format: "csv" | "json") => {
    const { shareApiFile } = await import("../../src/files");
    await shareApiFile(
      `/api/v1/personal/export.${format}`,
      `settlr-personal.${format}`,
    );
    setExportOpen(false);
  };

  return (
    <Screen onRefresh={reload}>
      <Header
        back
        eyebrow="PERSONAL LEDGER"
        title="Personal"
        description="Private spending — separate from shared groups."
        action={
          <IconButton
            label="Add personal expense"
            icon="plus"
            tone="brand"
            onPress={() => setEditor(null)}
            testID="personal-add"
          />
        }
      />
      {error && data ? (
        <ErrorNotice message={error} retry={() => void reload()} />
      ) : null}
      {error && !data ? (
        <ErrorState message={error} retry={() => void reload()} />
      ) : null}

      {loading ? (
        <Card tone="band" hero>
          <Stack row gap={4}>
            <Stack gap={2} style={{ flex: 1 }}>
              <Skeleton width="60%" height={14} />
              <Skeleton width="80%" height={28} />
            </Stack>
            <Stack gap={2} style={{ flex: 1 }}>
              <Skeleton width="60%" height={14} />
              <Skeleton width="80%" height={28} />
            </Stack>
          </Stack>
        </Card>
      ) : data ? (
        <Card
          tone="band"
          hero
          onPress={() => setBudgetOpen(true)}
          accessibilityLabel="Monthly budget"
        >
          <Stack row gap={4}>
            <Stat
              label="Spent this month"
              onBand
              style={{ flex: 1 }}
              value={
                <Amount
                  minor={stats?.total || 0}
                  currency={currency}
                  size="title"
                  onBand
                />
              }
              hint={`${expenses.length} expense${expenses.length === 1 ? "" : "s"} · ${monthLabel}`}
            />
            <Stat
              label="Monthly budget"
              onBand
              style={{ flex: 1 }}
              value={
                budget ? (
                  <Amount
                    minor={budget.amount}
                    currency={budget.currency}
                    size="title"
                    onBand
                  />
                ) : (
                  "Not set"
                )
              }
              hint={
                !budget
                  ? "Tap to set a budget"
                  : budgetPercent > 100
                    ? `${formatAmount((stats?.total || 0) - budget.amount, budget.currency)} over`
                    : `${budgetPercent}% used · ${formatAmount(budget.amount - (stats?.total || 0), budget.currency)} left`
              }
            />
          </Stack>
        </Card>
      ) : null}

      <Stack row gap={2} align="center">
        <Button
          label="Update budget"
          icon="wallet"
          onPress={() => setBudgetOpen(true)}
          testID="personal-budget-open"
          style={{ flex: 1 }}
        />
        <IconButton
          label="Export"
          icon="ellipsis"
          onPress={() => setExportOpen(true)}
          testID="personal-export-open"
        />
      </Stack>

      <Section title="Recent expenses" meta={`${expenses.length} total`}>
        <Card flush>
          {loading ? <SkeletonRows count={4} /> : null}
          {data && !expenses.length ? (
            <EmptyState
              icon="wallet"
              title="No personal expenses"
              text="Add your first expense to start tracking your month."
              action={
                <Button
                  label="Add expense"
                  variant="primary"
                  onPress={() => setEditor(null)}
                />
              }
            />
          ) : null}
          {expenses.map((expense, i) => (
            <ListRow
              key={expense.id}
              title={expense.description}
              meta={`${shortDate(expense.expense_date)} · ${
                categories.find((c) => c.id === expense.category_id)?.name ||
                "Uncategorized"
              }`}
              trailing={
                <Stack row align="center" gap={1}>
                  <Amount minor={expense.amount} currency={expense.currency} />
                  <ConfirmAction
                    title="Delete personal expense?"
                    description={`“${expense.description}” will be permanently removed.`}
                    onConfirm={async () => {
                      await apiFetch(
                        `/api/v1/personal/expenses/${expense.id}`,
                        {
                          method: "DELETE",
                        },
                      );
                      await reload();
                    }}
                  >
                    {(open) => (
                      <IconButton
                        label={`Delete ${expense.description}`}
                        icon="delete"
                        tone="danger"
                        onPress={open}
                        testID={`personal-delete-${expense.id}`}
                      />
                    )}
                  </ConfirmAction>
                </Stack>
              }
              onPress={() => setEditor(expense)}
              chevron={false}
              accessibilityLabel={`${expense.description}, ${formatAmount(expense.amount, expense.currency)}`}
              testID={`personal-edit-${expense.id}`}
              last={i === expenses.length - 1}
            />
          ))}
        </Card>
      </Section>

      <Section title="Categories" meta="Group your personal spending.">
        <Card>
          <Stack gap={4}>
            <CategoryCreator onSaved={reload} color={colors.primary} />
            {ownCategories.length ? (
              <Stack gap={2}>
                <Subhead>Yours</Subhead>
                <Stack row wrap gap={2}>
                  {ownCategories.map((category) => (
                    <Badge key={category.id} tone="brand">
                      {category.name}
                    </Badge>
                  ))}
                </Stack>
              </Stack>
            ) : null}
            {systemCategories.length ? (
              <Stack gap={2}>
                <Subhead>Built in</Subhead>
                <Stack row wrap gap={2}>
                  {systemCategories.map((category) => (
                    <Badge key={category.id}>{category.name}</Badge>
                  ))}
                </Stack>
              </Stack>
            ) : null}
            {data && !categories.length ? (
              <EmptyState
                icon="tags"
                title="No categories yet"
                text="Create one above."
              />
            ) : null}
          </Stack>
        </Card>
      </Section>

      <Sheet
        visible={exportOpen}
        title="Export"
        description="Your personal expenses as a file."
        onClose={() => setExportOpen(false)}
      >
        <Card flush>
          <ListRow
            leading={
              <AntDesign
                name="file-text"
                size={18}
                color={colors.primaryStrong}
              />
            }
            title="Export CSV"
            onPress={() => void exportAs("csv")}
            chevron={false}
            testID="personal-export-csv"
          />
          <ListRow
            leading={
              <AntDesign
                name="file-text"
                size={18}
                color={colors.primaryStrong}
              />
            }
            title="Export JSON"
            onPress={() => void exportAs("json")}
            chevron={false}
            testID="personal-export-json"
            last
          />
        </Card>
      </Sheet>

      {editor !== undefined ? (
        <ExpenseEditor
          expense={editor}
          categories={categories}
          onClose={() => setEditor(undefined)}
          onSaved={reload}
        />
      ) : null}
      {budgetOpen ? (
        <BudgetEditor
          budget={budget}
          month={month}
          onClose={() => setBudgetOpen(false)}
          onSaved={reload}
        />
      ) : null}
    </Screen>
  );
}

function ExpenseEditor({
  expense,
  categories,
  onClose,
  onSaved,
}: {
  expense: PersonalExpense | null;
  categories: Category[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const toast = useToast();
  const [description, setDescription] = useState(expense?.description || "");
  const [amount, setAmount] = useState(
    expense ? String(expense.amount / 100) : "",
  );
  const [date, setDate] = useState(expense?.expense_date || today());
  const [notes, setNotes] = useState(expense?.notes || "");
  const [category, setCategory] = useState(expense?.category_id || "");
  const [busy, setBusy] = useState(false);
  const [descriptionError, setDescriptionError] = useState("");
  const [amountError, setAmountError] = useState("");
  const [error, setError] = useState("");

  const save = async () => {
    if (busy) return;
    const cents = Math.round(Number(amount.replace(/,/g, "")) * 100);
    if (!description.trim()) {
      setDescriptionError("Enter a description.");
      return;
    }
    if (!Number.isFinite(cents) || cents <= 0) {
      setAmountError("Enter an amount greater than zero.");
      return;
    }
    setBusy(true);
    try {
      await apiFetch(
        expense
          ? `/api/v1/personal/expenses/${expense.id}`
          : "/api/v1/personal/expenses",
        {
          method: expense ? "PATCH" : "POST",
          body: JSON.stringify({
            description: description.trim(),
            amount: cents,
            currency: expense?.currency || "NPR",
            category_id: category || undefined,
            expense_date: date,
            notes,
          }),
        },
      );
      await onSaved();
      toast({ message: expense ? "Expense updated." : "Expense added." });
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not save expense.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      visible
      title={expense ? "Edit personal expense" : "Add personal expense"}
      onClose={onClose}
      testID="personal-editor"
      footer={
        <FormActions
          error={error}
          onCancel={onClose}
          primary={
            <Button
              label={busy ? "Saving…" : "Save expense"}
              variant="primary"
              loading={busy}
              onPress={() => void save()}
              testID="personal-submit"
            />
          }
        />
      }
    >
      <Input
        label="Description"
        testID="personal-description"
        value={description}
        onChangeText={(v) => {
          setDescription(v);
          if (descriptionError) setDescriptionError("");
          if (error) setError("");
        }}
        placeholder="Groceries, coffee, transport…"
        maxLength={120}
        error={descriptionError}
      />
      <AmountInput
        label="Amount"
        currency={expense?.currency || "NPR"}
        testID="personal-amount"
        value={amount}
        onChangeText={(v) => {
          setAmount(v.replace(/[^0-9.,]/g, ""));
          if (amountError) setAmountError("");
          if (error) setError("");
        }}
        returnKeyType="done"
        onSubmitEditing={Keyboard.dismiss}
        error={amountError}
      />
      <Subhead>Optional details</Subhead>
      <Input
        label="Date"
        testID="personal-date"
        value={date}
        onChangeText={setDate}
        placeholder="YYYY-MM-DD"
        optional
      />
      <Input
        label="Notes"
        testID="personal-notes"
        value={notes}
        onChangeText={setNotes}
        multiline
        placeholder="Optional note"
        optional
      />
      {categories.length ? (
        <Field label="Category" optional>
          <ChipRow label="Category">
            {categories.map((item) => {
              const active = category === item.id;
              return (
                <Chip
                  key={item.id}
                  label={item.name}
                  selected={active}
                  onPress={() => setCategory(active ? "" : item.id)}
                />
              );
            })}
          </ChipRow>
        </Field>
      ) : null}
    </Sheet>
  );
}

function BudgetEditor({
  budget,
  month,
  onClose,
  onSaved,
}: {
  budget?: Budget;
  month: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const toast = useToast();
  const [amount, setAmount] = useState(
    budget ? String(budget.amount / 100) : "",
  );
  const [amountError, setAmountError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (busy) return;
    const cents = Math.round(Number(amount.replace(/,/g, "")) * 100);
    if (!Number.isFinite(cents) || cents < 0) {
      setAmountError("Enter a valid budget (0 or more).");
      return;
    }
    setBusy(true);
    try {
      await apiFetch(`/api/v1/personal/budget?month=${month}`, {
        method: "PUT",
        body: JSON.stringify({
          amount: cents,
          currency: budget?.currency || "NPR",
        }),
      });
      await onSaved();
      toast({ message: "Budget updated." });
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not update budget.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet
      visible
      title={`Monthly budget · ${month}`}
      onClose={onClose}
      testID="personal-budget-editor"
      footer={
        <FormActions
          error={error}
          onCancel={onClose}
          primary={
            <Button
              label={busy ? "Saving…" : "Update budget"}
              variant="primary"
              loading={busy}
              onPress={() => void save()}
              testID="personal-budget-submit"
            />
          }
        />
      }
    >
      <AmountInput
        label="Budget amount"
        currency={budget?.currency || "NPR"}
        testID="personal-budget-amount"
        value={amount}
        onChangeText={(v) => {
          setAmount(v.replace(/[^0-9.,]/g, ""));
          if (amountError) setAmountError("");
          if (error) setError("");
        }}
        error={amountError}
        hint="Leave empty or 0 to remove the budget. You’ll see % used on the overview."
      />
    </Sheet>
  );
}

function CategoryCreator({
  onSaved,
  color,
}: {
  onSaved: () => Promise<void>;
  color: string;
}) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const create = async () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      await apiFetch("/api/v1/categories", {
        method: "POST",
        body: JSON.stringify({ name: name.trim(), icon: "tag", color }),
      });
      setName("");
      await onSaved();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not create category.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <Stack row gap={2} align="flex-end">
      <Stack style={{ flex: 1 }}>
        <Input
          label="New category"
          testID="personal-category-name"
          value={name}
          onChangeText={(v) => {
            setName(v);
            if (error) setError("");
          }}
          placeholder="e.g. Transport"
          maxLength={30}
          onSubmitEditing={() => void create()}
          returnKeyType="done"
          error={error}
        />
      </Stack>
      <Button
        label="Add"
        loading={busy}
        disabled={busy || !name.trim()}
        onPress={() => void create()}
        testID="personal-category-submit"
      />
    </Stack>
  );
}

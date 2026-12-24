import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Text } from "react-native";
import { apiFetch } from "../../src/api";
import { useScreenData } from "../../src/screenData";
import { useSession } from "../../src/session";
import { buildSplits, SPLIT_MODES, type SplitMode } from "../../src/splits";
import type {
  Debt,
  Expense,
  Friend,
  Group,
  Member,
  Settlement,
} from "../../src/types";
import { labelize, shortDate } from "../../src/types";
import {
  Amount,
  AmountInput,
  Avatar,
  Badge,
  Button,
  Card,
  Chip,
  ChipRow,
  createStyles,
  EmptyState,
  ErrorNotice,
  ErrorState,
  Field,
  formatAmount,
  FormActions,
  Header,
  IconButton,
  Input,
  ListRow,
  Screen,
  Section,
  Segmented,
  Sheet,
  SkeletonRows,
  Stack,
  Stat,
  Tabs,
  type,
  useConfirm,
  useToast,
} from "../../src/ui";

type Balances = {
  data: { user_id: string; amount: number }[];
  currency: string;
};
type Tab = "expenses" | "balances" | "members" | "settlements";
type GroupData = {
  group: Group;
  members: Member[];
  friends: Friend[];
  expenses: Expense[];
  balances: Balances;
  debts: Debt[];
  settlements: Settlement[];
};

const TABS: { id: Tab; label: string }[] = [
  { id: "expenses", label: "Expenses" },
  { id: "balances", label: "Balances" },
  { id: "members", label: "Members" },
  { id: "settlements", label: "Settlements" },
];

const useStyles = createStyles((c) => ({
  share: { ...type.meta, ...type.data, fontSize: 12, color: c.muted },
  shareIn: { color: c.positive },
  shareOut: { color: c.negative },
  help: { ...type.meta, color: c.muted },
}));

/** What `userId` owes on an expense, from its splits; 0 when not a participant. */
function shareOf(expense: Expense, userId: string): number {
  const splits = expense.splits ?? [];
  const mine = splits.find((split) => split.user_id === userId);
  if (!mine) return 0;
  switch (expense.split_mode) {
    case "EXACT":
      return mine.amount ?? 0;
    case "PERCENTAGE":
      return Math.round((expense.amount * (mine.percentage ?? 0)) / 100);
    case "SHARES": {
      const total = splits.reduce((sum, split) => sum + (split.shares ?? 0), 0);
      return total
        ? Math.round((expense.amount * (mine.shares ?? 0)) / total)
        : 0;
    }
    default:
      return Math.round(expense.amount / splits.length);
  }
}

export default function GroupDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useSession();
  const confirm = useConfirm();
  const toast = useToast();
  const s = useStyles();
  const { data, loading, error, reload } = useScreenData<GroupData>(
    async () => {
      const [g, m, f, e, b, d, st] = await Promise.all([
        apiFetch<Group>(`/api/v1/groups/${id}`),
        apiFetch<{ data: Member[] }>(`/api/v1/groups/${id}/members`),
        apiFetch<{ data: Friend[] }>("/api/v1/friends"),
        apiFetch<{ data: Expense[] }>(
          `/api/v1/groups/${id}/expenses?limit=100`,
        ),
        apiFetch<Balances>(`/api/v1/groups/${id}/balances`),
        apiFetch<{ data: Debt[] }>(`/api/v1/groups/${id}/debts`),
        apiFetch<{ data: Settlement[] }>(
          `/api/v1/groups/${id}/settlements?limit=100`,
        ),
      ]);
      return {
        group: g,
        members: m.data,
        friends: f.data,
        expenses: e.data,
        balances: b,
        debts: d.data,
        settlements: st.data,
      };
    },
    [id],
    "Unable to open this group.",
  );
  const [tab, setTab] = useState<Tab>("expenses");
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [settlementOpen, setSettlementOpen] = useState(false);
  const [editingSettlement, setEditingSettlement] = useState<Settlement>();
  const [prefillDebt, setPrefillDebt] = useState<Debt>();
  const [memberOpen, setMemberOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const [actionError, setActionError] = useState("");

  const members = data?.members ?? [];
  const names = useMemo(
    () => Object.fromEntries(members.map((m) => [m.id, m.name])),
    [members],
  );

  if (!data)
    return (
      <Screen onRefresh={reload}>
        <Header back eyebrow="SHARED LEDGER" title="Group" small />
        {loading ? (
          <Card flush>
            <SkeletonRows count={5} />
          </Card>
        ) : (
          <ErrorState
            message={error || "Group not found."}
            retry={() => void reload()}
          />
        )}
      </Screen>
    );

  const { group, expenses, balances, debts, settlements, friends } = data;
  const userId = user?.id || "";
  const visible = expenses.filter((e) =>
    e.description.toLowerCase().includes(filter.toLowerCase().trim()),
  );
  const myBalance =
    balances.data.find((item) => item.user_id === userId)?.amount || 0;
  const totalSpent = expenses.reduce((sum, e) => sum + e.amount, 0);
  const myShare = expenses.reduce((sum, e) => sum + shareOf(e, userId), 0);

  const openSettlement = (settlement?: Settlement, debt?: Debt) => {
    setEditingSettlement(settlement);
    setPrefillDebt(debt);
    setSettlementOpen(true);
  };

  const deleteSettlement = async (settlement: Settlement) => {
    const ok = await confirm({
      title: "Delete settlement?",
      description:
        "This settlement will be permanently removed and balances will be recalculated.",
      confirmLabel: "Delete settlement",
      danger: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/api/v1/settlements/${settlement.id}`, {
        method: "DELETE",
      });
      await reload();
      setActionError("");
      toast({ message: "Settlement deleted." });
    } catch (cause) {
      setActionError(
        cause instanceof Error ? cause.message : "Could not delete settlement.",
      );
    }
  };

  return (
    <Screen onRefresh={reload}>
      <Header
        back
        small
        eyebrow="SHARED LEDGER"
        title={group.name}
        description={`${labelize(group.group_type || "GROUP")} · ${members.length} member${members.length === 1 ? "" : "s"} · ${group.currency}`}
        action={
          <Stack row gap={1}>
            <IconButton
              label="Add expense"
              icon="plus"
              tone="brand"
              testID="group-expense-create"
              onPress={() => setExpenseOpen(true)}
            />
            <IconButton
              label="Group settings"
              icon="setting"
              testID="group-manage"
              onPress={() => router.push(`/groups/${id}/manage`)}
            />
          </Stack>
        }
      />

      {error ? (
        <ErrorNotice message={error} retry={() => void reload()} />
      ) : null}
      {actionError ? (
        <ErrorNotice message={actionError} retry={() => void reload()} />
      ) : null}

      <Card tone="band" hero>
        <Stack gap={4}>
          <Stat
            onBand
            label={
              myBalance > 0
                ? "You are owed"
                : myBalance < 0
                  ? "You owe"
                  : "You're settled"
            }
            value={
              <Amount
                minor={myBalance}
                currency={group.currency}
                tone="auto"
                sign="auto"
                size="display"
                onBand
              />
            }
            hint={
              myBalance > 0
                ? "Others owe you"
                : myBalance < 0
                  ? "You owe others"
                  : "No balance"
            }
          />
          <Stack row gap={4}>
            <Stat
              onBand
              style={{ flex: 1 }}
              label="Group spending"
              value={
                <Amount
                  minor={totalSpent}
                  currency={group.currency}
                  size="title"
                  onBand
                />
              }
              hint={`${expenses.length} expense${expenses.length === 1 ? "" : "s"}`}
            />
            <Stat
              onBand
              style={{ flex: 1 }}
              label="Your share"
              value={
                <Amount
                  minor={myShare}
                  currency={group.currency}
                  size="title"
                  onBand
                />
              }
              hint="Of all expenses"
            />
          </Stack>
        </Stack>
      </Card>

      <Tabs
        label="Group sections"
        tabs={TABS.map((item) => ({ ...item, testID: `group-tab-${item.id}` }))}
        value={tab}
        onChange={setTab}
      />

      {tab === "expenses" ? (
        <Section>
          <Input
            label="Search expenses"
            value={filter}
            onChangeText={setFilter}
            placeholder="Filter by description"
            returnKeyType="search"
          />
          <Card flush>
            {visible.map((expense, index) => {
              const payer = names[expense.paid_by] || "Unknown";
              const share = shareOf(expense, userId);
              const paidByMe = expense.paid_by === userId;
              const net = paidByMe ? expense.amount - share : -share;
              return (
                <ListRow
                  key={expense.id}
                  leading={<Avatar name={payer} />}
                  title={expense.description}
                  meta={`${payer} paid · ${shortDate(expense.expense_date)}`}
                  trailing={
                    <>
                      <Amount
                        minor={expense.amount}
                        currency={expense.currency}
                      />
                      {expense.splits?.length ? (
                        <Text
                          style={[
                            s.share,
                            net > 0 && s.shareIn,
                            net < 0 && s.shareOut,
                          ]}
                          numberOfLines={1}
                        >
                          {paidByMe ? "you lent " : "your share "}
                          {formatAmount(net, expense.currency, {
                            sign: "always",
                          })}
                        </Text>
                      ) : null}
                    </>
                  }
                  onPress={() => router.push(`/expenses/${expense.id}`)}
                  accessibilityLabel={`${expense.description}, ${formatAmount(expense.amount, expense.currency)}, paid by ${payer}`}
                  last={index === visible.length - 1}
                />
              );
            })}
            {!visible.length ? (
              <EmptyState
                icon="wallet"
                title="No expenses yet"
                text={
                  filter
                    ? "No matches for your search."
                    : "Add the first shared expense to see balances update."
                }
                action={
                  filter ? undefined : (
                    <Button
                      label="Add expense"
                      variant="primary"
                      icon="plus"
                      onPress={() => setExpenseOpen(true)}
                    />
                  )
                }
              />
            ) : null}
          </Card>
        </Section>
      ) : null}

      {tab === "balances" ? (
        <>
          <Section
            title="Member balances"
            meta="Positive means the group owes them. Negative means they owe the group."
          >
            <Card flush>
              {balances.data.map((b, index) => {
                const isYou = b.user_id === userId;
                const name = names[b.user_id] || "Member";
                return (
                  <ListRow
                    key={b.user_id}
                    leading={
                      <Avatar name={name} tone={isYou ? "brand" : "cool"} />
                    }
                    title={isYou ? `${name} · You` : name}
                    meta={
                      b.amount === 0
                        ? "Settled up"
                        : b.amount > 0
                          ? `Is owed ${formatAmount(b.amount, balances.currency)}`
                          : `Owes ${formatAmount(Math.abs(b.amount), balances.currency)}`
                    }
                    trailing={
                      <Amount
                        minor={b.amount}
                        currency={balances.currency}
                        tone="auto"
                        sign="auto"
                      />
                    }
                    last={index === balances.data.length - 1}
                  />
                );
              })}
              {!balances.data.length ? (
                <EmptyState
                  icon="wallet"
                  title="No balances yet"
                  text="Add an expense to calculate."
                />
              ) : null}
            </Card>
          </Section>

          <Section
            title="Suggested repayments"
            meta="Simplified debts to settle the group. Tap a row to pre-fill a settlement."
            action={
              debts.length ? (
                <Button
                  label="Record settlement"
                  size="sm"
                  icon="swap"
                  onPress={() => openSettlement()}
                />
              ) : undefined
            }
          >
            <Card flush>
              {debts.map((debt, index) => {
                const isYouPay = debt.from_user === userId;
                const isYouReceive = debt.to_user === userId;
                const from = names[debt.from_user] || "Member";
                const to = names[debt.to_user] || "member";
                return (
                  <ListRow
                    key={`${debt.from_user}-${debt.to_user}-${index}`}
                    leading={
                      <Avatar name={from} tone={isYouPay ? "brand" : "warm"} />
                    }
                    title={
                      isYouPay
                        ? `You pay ${to}`
                        : isYouReceive
                          ? `${from} pays you`
                          : `${from} pays ${to}`
                    }
                    meta={
                      isYouPay
                        ? "You owe this amount"
                        : isYouReceive
                          ? "You are owed this amount"
                          : "Between members"
                    }
                    trailing={
                      <Amount
                        minor={debt.amount}
                        currency={group.currency}
                        tone={
                          isYouPay ? "out" : isYouReceive ? "in" : "neutral"
                        }
                      />
                    }
                    onPress={() => openSettlement(undefined, debt)}
                    last={index === debts.length - 1}
                  />
                );
              })}
              {!debts.length ? (
                <EmptyState
                  icon="check-circle"
                  title="All settled"
                  text="No repayments are needed. Everyone is even."
                />
              ) : null}
            </Card>
          </Section>
        </>
      ) : null}

      {tab === "members" ? (
        <Section
          title="Members"
          meta={`${members.length} in this ledger`}
          action={
            <Button
              label="Add member"
              size="sm"
              icon="user-add"
              onPress={() => setMemberOpen(true)}
            />
          }
        >
          <Card flush>
            {members.map((member, index) => {
              const isYou = member.id === userId;
              return (
                <ListRow
                  key={member.id}
                  leading={
                    <Avatar
                      name={member.name || "?"}
                      uri={member.avatar_url}
                      tone={isYou ? "brand" : "cool"}
                    />
                  }
                  title={isYou ? `${member.name} · You` : member.name}
                  trailing={
                    <Badge
                      tone={member.role === "MEMBER" ? "neutral" : "brand"}
                    >
                      {labelize(member.role)}
                    </Badge>
                  }
                  last={index === members.length - 1}
                />
              );
            })}
          </Card>
        </Section>
      ) : null}

      {tab === "settlements" ? (
        <Section
          title="Settlement history"
          meta="Payments that settled balances"
          action={
            <Button
              label="Settle up"
              size="sm"
              icon="swap"
              testID="settlement-create"
              onPress={() => openSettlement()}
            />
          }
        >
          <Card flush>
            {settlements.map((settlement, index) => {
              const from = names[settlement.from_user] || "Member";
              const to = names[settlement.to_user] || "member";
              const label = formatAmount(
                settlement.amount,
                settlement.currency,
              );
              return (
                <ListRow
                  key={settlement.id}
                  leading={<Avatar name={from} tone="warm" />}
                  title={`${from} paid ${to}`}
                  meta={`${shortDate(settlement.settled_at.slice(0, 10))}${settlement.note ? ` · ${settlement.note}` : ""}`}
                  trailing={
                    <Stack row gap={1} align="center">
                      <Amount
                        minor={settlement.amount}
                        currency={settlement.currency}
                      />
                      <IconButton
                        label={`Edit settlement ${label}`}
                        icon="edit"
                        tone="brand"
                        testID={`settlement-edit-${settlement.id}`}
                        onPress={() => openSettlement(settlement)}
                      />
                      <IconButton
                        label={`Delete settlement ${label}`}
                        icon="delete"
                        tone="danger"
                        testID={`settlement-delete-${settlement.id}`}
                        onPress={() => void deleteSettlement(settlement)}
                      />
                    </Stack>
                  }
                  last={index === settlements.length - 1}
                />
              );
            })}
            {!settlements.length ? (
              <EmptyState
                icon="swap"
                title="No settlements yet"
                text="Record a payment when someone pays another member."
                action={
                  <Button
                    label="Settle up"
                    variant="primary"
                    onPress={() => openSettlement()}
                  />
                }
              />
            ) : null}
          </Card>
        </Section>
      ) : null}

      {expenseOpen ? (
        <ExpenseSheet
          group={group}
          members={members}
          userId={userId}
          onClose={() => setExpenseOpen(false)}
          onSaved={async () => {
            await reload();
            toast({ message: "Expense saved." });
          }}
        />
      ) : null}
      {settlementOpen ? (
        <SettlementSheet
          group={group}
          members={members}
          debts={debts}
          names={names}
          settlement={editingSettlement}
          prefill={prefillDebt}
          onClose={() => setSettlementOpen(false)}
          onSaved={async () => {
            await reload();
            toast({
              message: editingSettlement
                ? "Settlement saved."
                : "Settlement recorded.",
            });
          }}
        />
      ) : null}
      {memberOpen ? (
        <MemberSheet
          groupId={id}
          friends={friends}
          members={members}
          onClose={() => setMemberOpen(false)}
          onSaved={async () => {
            await reload();
            toast({ message: "Member added." });
          }}
        />
      ) : null}
    </Screen>
  );
}

const SPLIT_LABELS: Record<SplitMode, string> = {
  EQUAL: "Equal",
  EXACT: "Exact",
  PERCENTAGE: "Percent",
  SHARES: "Shares",
};

function ExpenseSheet({
  group,
  members,
  userId,
  onClose,
  onSaved,
}: {
  group: Group;
  members: Member[];
  userId: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const s = useStyles();
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [payer, setPayer] = useState(userId || members[0]?.id || "");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [mode, setMode] = useState<SplitMode>("EQUAL");
  const [selected, setSelected] = useState(members.map((m) => m.id));
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState<{
    field?: "description" | "amount";
    message: string;
  }>();
  const [busy, setBusy] = useState(false);

  const cents = Math.round(Number(amount.replace(/,/g, "")) * 100);
  const fewParticipants = selected.length < 2;

  useEffect(() => {
    if (selected.length < 2 && mode !== "EQUAL") {
      setMode("EQUAL");
      setValues({});
    }
  }, [selected.length, mode]);

  const save = async () => {
    if (busy) return;
    if (!description.trim()) {
      setError({ field: "description", message: "Add a description." });
      return;
    }
    if (!Number.isFinite(cents) || cents <= 0) {
      setError({ field: "amount", message: "Enter an amount greater than 0." });
      return;
    }
    if (!payer) {
      setError({ message: "Choose who paid." });
      return;
    }
    const built = buildSplits(mode, selected, values, cents);
    if (!built.ok) {
      setError({ message: built.error });
      return;
    }
    setBusy(true);
    try {
      await apiFetch(`/api/v1/groups/${group.id}/expenses`, {
        method: "POST",
        headers: {
          "Idempotency-Key": `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        },
        body: JSON.stringify({
          description: description.trim(),
          amount: cents,
          currency: group.currency,
          paid_by: payer,
          expense_date: date,
          notes,
          split_mode: mode,
          splits: built.splits,
        }),
      });
      await onSaved();
      onClose();
    } catch (cause) {
      setError({
        message:
          cause instanceof Error ? cause.message : "Could not save expense.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      visible
      title="Add shared expense"
      description={`New expense · ${group.currency}`}
      onClose={onClose}
      testID="group-expense-sheet"
      footer={
        <FormActions
          error={error && !error.field ? error.message : undefined}
          onCancel={onClose}
          primary={
            <Button
              label="Save expense"
              variant="primary"
              full
              loading={busy}
              testID="group-expense-submit"
              onPress={() => void save()}
            />
          }
        />
      }
    >
      <Input
        label="Description"
        testID="group-expense-description"
        value={description}
        onChangeText={(v) => {
          setDescription(v);
          if (error) setError(undefined);
        }}
        placeholder="Dinner, taxi, groceries…"
        error={error?.field === "description" ? error.message : undefined}
      />
      <AmountInput
        label="Amount"
        currency={group.currency}
        testID="group-expense-amount"
        value={amount}
        onChangeText={(v) => {
          setAmount(v.replace(/[^0-9.,]/g, ""));
          if (error) setError(undefined);
        }}
        error={error?.field === "amount" ? error.message : undefined}
      />
      <Input
        label="Date"
        value={date}
        onChangeText={setDate}
        placeholder="YYYY-MM-DD"
      />
      <Input
        label="Notes"
        optional
        value={notes}
        onChangeText={setNotes}
        multiline
        placeholder="Optional"
      />

      <Field label="Paid by">
        <ChipRow wrap label="Paid by">
          {members.map((m, index) => (
            <Chip
              key={m.id}
              label={m.name}
              selected={payer === m.id}
              testID={`group-expense-payer-${index}`}
              onPress={() => setPayer(m.id)}
            />
          ))}
        </ChipRow>
      </Field>

      <Field
        label="Split method"
        hint={
          fewParticipants
            ? "Add at least one more participant to use Exact, % or Shares."
            : "Select participants and, if needed, enter amounts/percentages/shares."
        }
      >
        <Segmented
          label="Split method"
          options={SPLIT_MODES.map((item) => ({
            value: item,
            label: SPLIT_LABELS[item],
            testID: `group-expense-split-${item.toLowerCase()}`,
          }))}
          value={mode}
          onChange={(item) => {
            if (fewParticipants && item !== "EQUAL") return;
            setMode(item);
          }}
        />
      </Field>

      <Field label="Participants">
        <ChipRow wrap label="Participants">
          {members.map((member, index) => {
            const isSelected = selected.includes(member.id);
            return (
              <Chip
                key={member.id}
                label={member.name}
                selected={isSelected}
                icon={isSelected ? "check" : undefined}
                testID={`group-expense-participant-${index}`}
                onPress={() =>
                  setSelected(
                    isSelected
                      ? selected.filter((id) => id !== member.id)
                      : [...selected, member.id],
                  )
                }
              />
            );
          })}
        </ChipRow>
      </Field>

      {mode !== "EQUAL"
        ? members.map((member, index) =>
            selected.includes(member.id) ? (
              <Input
                key={member.id}
                testID={`group-expense-split-value-${index}`}
                label={`${member.name} · ${
                  mode === "EXACT"
                    ? "Amount"
                    : mode === "PERCENTAGE"
                      ? "%"
                      : "Shares"
                }`}
                value={values[member.id] || ""}
                onChangeText={(v) =>
                  setValues({
                    ...values,
                    [member.id]: v.replace(/[^0-9.,]/g, ""),
                  })
                }
                keyboardType="decimal-pad"
                inputMode="decimal"
                placeholder={mode === "EXACT" ? "0.00" : "0"}
              />
            ) : null,
          )
        : null}
      {mode === "EQUAL" ? (
        <Text style={s.help}>
          {selected.length} participant{selected.length === 1 ? "" : "s"} share
          this equally.
        </Text>
      ) : null}
    </Sheet>
  );
}

function SettlementSheet({
  group,
  members,
  debts,
  names,
  settlement,
  prefill,
  onClose,
  onSaved,
}: {
  group: Group;
  members: Member[];
  debts: Debt[];
  names: Record<string, string>;
  settlement?: Settlement;
  prefill?: Debt;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const first = prefill ?? debts[0];
  const [from, setFrom] = useState(
    settlement?.from_user || first?.from_user || members[0]?.id || "",
  );
  const [to, setTo] = useState(
    settlement?.to_user ||
      first?.to_user ||
      members.find((member) => member.id !== members[0]?.id)?.id ||
      "",
  );
  const [amount, setAmount] = useState(
    settlement
      ? String(settlement.amount / 100)
      : first
        ? String(first.amount / 100)
        : "",
  );
  const [note, setNote] = useState(settlement?.note || "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const editing = Boolean(settlement);

  const cents = Math.round(Number(amount.replace(/,/g, "")) * 100);

  const save = async () => {
    if (busy) return;
    if (!from || !to || !cents || cents <= 0) {
      setError("Choose payer, recipient, and an amount greater than 0.");
      return;
    }
    if (from === to) {
      setError("Payer and recipient must be different.");
      return;
    }
    setBusy(true);
    try {
      await apiFetch(
        settlement
          ? `/api/v1/settlements/${settlement.id}`
          : `/api/v1/groups/${group.id}/settlements`,
        {
          method: settlement ? "PATCH" : "POST",
          body: JSON.stringify(
            settlement
              ? { amount: cents, note }
              : {
                  from_user: from,
                  to_user: to,
                  amount: cents,
                  currency: group.currency,
                  note,
                  settled_at: new Date().toISOString().slice(0, 10),
                },
          ),
        },
      );
      await onSaved();
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not record settlement.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      visible
      title={editing ? "Edit settlement" : "Record settlement"}
      description={`${group.name} · ${group.currency}`}
      onClose={onClose}
      testID="settlement-sheet"
      footer={
        <FormActions
          error={error || undefined}
          onCancel={onClose}
          primary={
            <Button
              label={editing ? "Save settlement" : "Record settlement"}
              variant="primary"
              full
              loading={busy}
              testID="settlement-submit"
              onPress={() => void save()}
            />
          }
        />
      }
    >
      {from && to ? (
        <Card tone="muted">
          <Stat
            label={`${names[from] || "Member"} paying ${names[to] || "member"}`}
            value={
              Number.isFinite(cents) && cents > 0 ? (
                <Amount
                  minor={cents}
                  currency={group.currency}
                  tone="in"
                  size="title"
                />
              ) : (
                "—"
              )
            }
            hint="This will reduce the outstanding balance. You can adjust the amount."
          />
        </Card>
      ) : null}

      <Field
        label="Who paid?"
        hint={
          editing
            ? "Payer and recipient stay as recorded; change the amount or note."
            : undefined
        }
      >
        <ChipRow wrap label="Who paid?">
          {members.map((member) => (
            <Chip
              key={member.id}
              label={member.name}
              selected={from === member.id}
              testID={`settlement-from-${member.id}`}
              onPress={() => {
                if (editing) return;
                setFrom(member.id);
                setError("");
              }}
            />
          ))}
        </ChipRow>
      </Field>
      <Field label="Who received it?">
        <ChipRow wrap label="Who received it?">
          {members.map((member) => (
            <Chip
              key={member.id}
              label={member.name}
              selected={to === member.id}
              testID={`settlement-to-${member.id}`}
              onPress={() => {
                if (editing) return;
                setTo(member.id);
                setError("");
              }}
            />
          ))}
        </ChipRow>
      </Field>

      {debts.length && !editing ? (
        <Field label="Suggested debts — tap to fill">
          <Card flush>
            {debts.slice(0, 6).map((debt, idx, list) => {
              const selected = from === debt.from_user && to === debt.to_user;
              return (
                <ListRow
                  key={idx}
                  leading={<Avatar name={names[debt.from_user] || "?"} />}
                  title={`${names[debt.from_user] || "Member"} → ${names[debt.to_user] || "member"}`}
                  meta={selected ? "Selected" : undefined}
                  trailing={
                    <Amount minor={debt.amount} currency={group.currency} />
                  }
                  selected={selected}
                  chevron={false}
                  onPress={() => {
                    setFrom(debt.from_user);
                    setTo(debt.to_user);
                    setAmount(String(debt.amount / 100));
                    setError("");
                  }}
                  last={idx === list.length - 1}
                />
              );
            })}
          </Card>
        </Field>
      ) : null}

      <AmountInput
        label="Amount"
        currency={group.currency}
        value={amount}
        onChangeText={(v) => {
          setAmount(v.replace(/[^0-9.,]/g, ""));
          if (error) setError("");
        }}
        testID="settlement-amount"
      />
      <Input
        label="Note"
        optional
        value={note}
        onChangeText={setNote}
        placeholder="Cash, transfer, etc."
        testID="settlement-note"
      />
    </Sheet>
  );
}

function MemberSheet({
  groupId,
  friends,
  members,
  onClose,
  onSaved,
}: {
  groupId: string;
  friends: Friend[];
  members: Member[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const s = useStyles();
  const availableFriends = friends.filter(
    (f) => !members.some((m) => m.id === f.user_id),
  );
  const [friendID, setFriendID] = useState(availableFriends[0]?.user_id || "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!friendID || busy) return;
    setBusy(true);
    try {
      await apiFetch(`/api/v1/groups/${groupId}/members`, {
        method: "POST",
        body: JSON.stringify({ user_id: friendID }),
      });
      await onSaved();
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not add member.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      visible
      title="Add member"
      description="Choose an accepted friend to add to this ledger. Only friends can be added directly."
      onClose={onClose}
      testID="group-member-sheet"
      footer={
        <FormActions
          error={error || undefined}
          onCancel={onClose}
          primary={
            <Button
              label="Add member"
              variant="primary"
              full
              loading={busy}
              disabled={!friendID}
              onPress={() => void save()}
            />
          }
        />
      }
    >
      {availableFriends.length ? (
        <Field label="Friend">
          <ChipRow wrap label="Friends">
            {availableFriends.map((friend) => (
              <Chip
                key={friend.user_id}
                label={friend.name}
                selected={friendID === friend.user_id}
                leading={<Avatar name={friend.name} size={20} />}
                onPress={() => setFriendID(friend.user_id)}
              />
            ))}
          </ChipRow>
        </Field>
      ) : (
        <Text style={s.help}>
          All of your friends are already members. Add a new friend from More →
          Friends.
        </Text>
      )}
    </Sheet>
  );
}

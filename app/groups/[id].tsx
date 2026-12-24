import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Text } from "react-native";
import { apiFetch } from "../../src/api";
import {
  ExpenseFields,
  idempotencyKey,
  useExpenseForm,
} from "../../src/expenseForm";
import { asMissing, useScreenData } from "../../src/screenData";
import { useSession } from "../../src/session";
import { shareOf, toMajor, toMinor } from "../../src/splits";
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
  Sheet,
  SkeletonRows,
  Stack,
  Stat,
  Tabs,
  type,
  useConfirm,
  useSubmit,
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

const MISSING =
  "This group is not available. It may have been deleted, or you are no longer a member.";

const useStyles = createStyles((c) => ({
  share: {
    fontSize: type.caption.fontSize,
    lineHeight: type.caption.lineHeight,
  },
  shareLabel: { ...type.caption, color: c.muted },
  help: { ...type.meta, color: c.muted },
}));

export default function GroupDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useSession();
  const confirm = useConfirm();
  const toast = useToast();
  const s = useStyles();
  const { data, loading, error, reload } = useScreenData<GroupData>(
    async () => {
      try {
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
      } catch (cause) {
        throw asMissing(cause, MISSING);
      }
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
        ) : error === MISSING ? (
          <ErrorState
            title="Group not found"
            message={error}
            back={{
              label: "Back to groups",
              onPress: () => router.replace("/(tabs)/groups"),
            }}
          />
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
                        <Stack row gap={1} align="center">
                          <Text style={s.shareLabel} numberOfLines={1}>
                            {paidByMe ? "you lent" : "your share"}
                          </Text>
                          <Amount
                            minor={net}
                            currency={expense.currency}
                            tone="auto"
                            sign="always"
                            style={s.share}
                          />
                        </Stack>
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
  const form = useExpenseForm({
    initial: {
      payer: userId || members[0]?.id || "",
      expenseDate: new Date().toISOString().slice(0, 10),
      participants: members.map((m) => m.id),
    },
    descriptionMessage: "Add a description.",
    fallback: "Could not save expense.",
  });

  const save = () =>
    form.save(group.currency, async (body) => {
      await apiFetch(`/api/v1/groups/${group.id}/expenses`, {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey() },
        body: JSON.stringify(body),
      });
      await onSaved();
      onClose();
    });

  return (
    <Sheet
      visible
      title="Add shared expense"
      description={`New expense · ${group.currency}`}
      onClose={onClose}
      testID="group-expense-sheet"
      footer={
        <FormActions
          error={
            form.error && !form.error.field ? form.error.message : undefined
          }
          onCancel={onClose}
          primary={
            <Button
              label="Save expense"
              variant="primary"
              full
              loading={form.busy}
              testID="group-expense-submit"
              onPress={() => void save()}
            />
          }
        />
      }
    >
      <ExpenseFields
        form={form}
        members={members}
        currency={group.currency}
        testID="group-expense"
        memberKey={(_, index) => String(index)}
        inlineErrors
        pickers={
          <Input
            label="Date"
            value={form.expenseDate}
            onChangeText={(expenseDate) => form.patch({ expenseDate })}
            placeholder="YYYY-MM-DD"
          />
        }
      />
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
      ? toMajor(settlement.amount)
      : first
        ? toMajor(first.amount)
        : "",
  );
  const [note, setNote] = useState(settlement?.note || "");
  const { busy, error, run, setError } = useSubmit(
    "Could not record settlement.",
  );
  const editing = Boolean(settlement);

  const cents = toMinor(amount);

  const save = () => {
    if (busy) return;
    if (!from || !to || !cents || cents <= 0) {
      setError("Choose payer, recipient, and an amount greater than 0.");
      return;
    }
    if (from === to) {
      setError("Payer and recipient must be different.");
      return;
    }
    void run(async () => {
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
    });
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
              onPress={save}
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
                    setAmount(toMajor(debt.amount));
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
  const { busy, error, run } = useSubmit("Could not add member.");

  const save = () => {
    if (!friendID) return;
    void run(async () => {
      await apiFetch(`/api/v1/groups/${groupId}/members`, {
        method: "POST",
        body: JSON.stringify({ user_id: friendID }),
      });
      await onSaved();
      onClose();
    });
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
              onPress={save}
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

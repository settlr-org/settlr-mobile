import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Text } from "react-native";
import { apiFetch } from "../../../src/api";
import { shareApiFile } from "../../../src/files";
import { useScreenData } from "../../../src/screenData";
import { useSession } from "../../../src/session";
import type {
  ActivityEvent,
  Category,
  Friend,
  Group,
  Member,
} from "../../../src/types";
import { labelize, shortDate } from "../../../src/types";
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
  Switch,
  type,
  useConfirm,
  useTheme,
  useToast,
} from "../../../src/ui";

type Recurring = {
  id: string;
  description: string;
  amount: number;
  currency: string;
  frequency: string;
  next_run_at: string;
  active: boolean;
};
type Stats = {
  total_spent: number;
  average_expense: number;
  expense_count: number;
  by_category: { category: string; total: number; count: number }[];
};
type ManageData = {
  group: Group;
  members: Member[];
  friends: Friend[];
  categories: Category[];
  recurring: Recurring[];
  stats: Stats;
  events: ActivityEvent[];
};

const FREQUENCIES = ["DAILY", "WEEKLY", "MONTHLY", "YEARLY"] as const;

const useStyles = createStyles((c) => ({
  help: { ...type.meta, color: c.muted },
}));

export default function GroupManage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useSession();
  const confirm = useConfirm();
  const toast = useToast();
  const s = useStyles();
  const { data, loading, error, reload } = useScreenData<ManageData>(
    async () => {
      const [g, m, f, c, r, report, activity] = await Promise.all([
        apiFetch<Group>(`/api/v1/groups/${id}`),
        apiFetch<{ data: Member[] }>(`/api/v1/groups/${id}/members`),
        apiFetch<{ data: Friend[] }>("/api/v1/friends"),
        apiFetch<{ data: Category[] }>("/api/v1/categories"),
        apiFetch<{ data: Recurring[] }>(`/api/v1/groups/${id}/recurring`),
        apiFetch<Stats>(`/api/v1/groups/${id}/stats?range=all`),
        apiFetch<{ data: ActivityEvent[] }>(
          `/api/v1/groups/${id}/activity?limit=20`,
        ),
      ]);
      return {
        group: g,
        members: m.data,
        friends: f.data,
        categories: c.data,
        recurring: r.data,
        stats: report,
        events: activity.data,
      };
    },
    [id],
    "Unable to load group settings.",
  );
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [groupType, setGroupType] = useState("OTHER");
  const [currency, setCurrency] = useState("NPR");
  const [simplify, setSimplify] = useState(false);
  const [information, setInformation] = useState("");
  const [friendId, setFriendId] = useState("");
  const [inviteFriendId, setInviteFriendId] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const [memberSheet, setMemberSheet] = useState<Member>();

  // The form follows the last answer, as the old screen did on every load.
  useEffect(() => {
    if (!data) return;
    const { group, friends, members } = data;
    setName(group.name);
    setDescription(group.description);
    setGroupType(group.group_type);
    setCurrency(group.currency);
    setSimplify(group.simplify_debts);
    setInformation(group.information || "");
    const firstFree =
      friends.find(
        (friend) => !members.some((member) => member.id === friend.user_id),
      )?.user_id || "";
    setFriendId(firstFree);
    setInviteFriendId(firstFree);
  }, [data]);

  const fail = (cause: unknown, fallback: string) =>
    setActionError(cause instanceof Error ? cause.message : fallback);

  const save = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await apiFetch(`/api/v1/groups/${id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name,
          description,
          group_type: groupType,
          currency,
          information,
          simplify_debts: simplify,
        }),
      });
      await reload();
      setActionError("");
      toast({ message: "Group settings saved." });
    } catch (cause) {
      fail(cause, "Could not save group.");
    } finally {
      setBusy(false);
    }
  };
  const sendInvite = async () => {
    if (!inviteFriendId || busy) return;
    setBusy(true);
    try {
      await apiFetch(`/api/v1/groups/${id}/invites`, {
        method: "POST",
        body: JSON.stringify({ user_id: inviteFriendId }),
      });
      setActionError("");
      toast({ message: "Group invitation sent." });
    } catch (cause) {
      fail(cause, "Could not send invitation.");
    } finally {
      setBusy(false);
    }
  };
  const addFriend = async () => {
    if (!friendId || busy) return;
    setBusy(true);
    try {
      await apiFetch(`/api/v1/groups/${id}/members`, {
        method: "POST",
        body: JSON.stringify({ user_id: friendId }),
      });
      await reload();
      setActionError("");
      toast({ message: "Friend added to the group." });
    } catch (cause) {
      fail(cause, "Could not add this friend.");
    } finally {
      setBusy(false);
    }
  };
  const updateRecurring = async (item: Recurring, active: boolean) => {
    try {
      await apiFetch(`/api/v1/recurring/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ active }),
      });
      await reload();
    } catch (cause) {
      fail(cause, "Could not update schedule.");
    }
  };
  const setRole = async (member: Member) => {
    const role = member.role === "ADMIN" ? "MEMBER" : "ADMIN";
    setMemberSheet(undefined);
    try {
      await apiFetch(`/api/v1/groups/${id}/members/${member.id}`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      });
      await reload();
      toast({
        message: `${member.name} is now ${role === "ADMIN" ? "an admin" : "a member"}.`,
      });
    } catch (cause) {
      fail(cause, "Could not change this member's role.");
    }
  };
  const removeMember = async (member: Member) => {
    setMemberSheet(undefined);
    const ok = await confirm({
      title: `Remove ${member.name}?`,
      description: "They will no longer have access to this group.",
      confirmLabel: "Remove member",
      danger: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/api/v1/groups/${id}/members/${member.id}`, {
        method: "DELETE",
      });
      await reload();
      toast({ message: `${member.name} removed from the group.` });
    } catch (cause) {
      fail(cause, "Could not remove this member.");
    }
  };
  const exportFile = async (format: "csv" | "json", groupName: string) => {
    try {
      await shareApiFile(
        `/api/v1/groups/${id}/export.${format}`,
        `${groupName}.${format}`,
      );
    } catch (cause) {
      fail(cause, `Could not export ${format.toUpperCase()}.`);
    }
  };
  const leave = async () => {
    const ok = await confirm({
      title: "Leave group?",
      description:
        "You will lose access to this ledger. Existing financial records remain intact.",
      confirmLabel: "Leave group",
      danger: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/api/v1/groups/${id}/leave`, { method: "POST" });
      router.replace("/(tabs)/groups");
    } catch (cause) {
      fail(cause, "Could not leave the group.");
    }
  };
  const archive = async () => {
    const ok = await confirm({
      title: "Archive group?",
      description: "The group will no longer be active.",
      confirmLabel: "Archive",
      danger: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/api/v1/groups/${id}/archive`, { method: "POST" });
      router.replace("/(tabs)/groups");
    } catch (cause) {
      fail(cause, "Could not archive the group.");
    }
  };
  const remove = async () => {
    const ok = await confirm({
      title: "Delete group?",
      description: "This permanently removes the group.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/api/v1/groups/${id}`, { method: "DELETE" });
      router.replace("/(tabs)/groups");
    } catch (cause) {
      fail(cause, "Could not delete the group.");
    }
  };

  if (!data)
    return (
      <Screen onRefresh={reload}>
        <Header
          back
          small
          eyebrow="GROUP CONTROL ROOM"
          title="Group settings"
        />
        {loading ? (
          <Card flush>
            <SkeletonRows count={6} />
          </Card>
        ) : (
          <ErrorState message={error} retry={() => void reload()} />
        )}
      </Screen>
    );

  const { group, members, friends, categories, recurring, stats, events } =
    data;
  const myRole = members.find((member) => member.id === user?.id)?.role;
  const admin = myRole === "OWNER" || myRole === "ADMIN";
  const freeFriends = friends.filter(
    (friend) => !members.some((member) => member.id === friend.user_id),
  );

  return (
    <Screen onRefresh={reload}>
      <Header
        back
        small
        eyebrow="GROUP CONTROL ROOM"
        title={group.name || "Group settings"}
        description="Manage this shared ledger."
      />
      {error ? (
        <ErrorNotice message={error} retry={() => void reload()} />
      ) : null}
      {actionError ? <ErrorNotice message={actionError} /> : null}

      <Section title="Group details">
        <Card>
          <Stack gap={3}>
            <Input
              label="Name"
              testID="group-manage-name"
              value={name}
              onChangeText={setName}
              editable={admin}
            />
            <Input
              label="Description"
              testID="group-manage-description"
              value={description}
              onChangeText={setDescription}
              editable={admin}
            />
            <Input
              label="Group information"
              testID="group-manage-information"
              value={information}
              onChangeText={setInformation}
              multiline
              placeholder="Optional details for members"
              editable={admin}
            />
            <Input
              label="Type"
              testID="group-manage-type"
              value={groupType}
              onChangeText={setGroupType}
              autoCapitalize="characters"
              editable={admin}
            />
            <Input
              label="Currency"
              testID="group-manage-currency"
              value={currency}
              onChangeText={setCurrency}
              autoCapitalize="characters"
              editable={admin}
            />
            <Switch
              label="Simplify repayments"
              description="Combine debts so fewer payments settle the group."
              value={simplify}
              onChange={(value) => {
                if (admin) setSimplify(value);
              }}
            />
            {admin ? (
              <Button
                testID="group-manage-submit"
                label="Save group settings"
                variant="primary"
                full
                loading={busy}
                onPress={() => void save()}
              />
            ) : (
              <Text style={s.help}>
                Only group admins can change ledger settings.
              </Text>
            )}
          </Stack>
        </Card>
      </Section>

      <Section title="Members" meta={`${members.length} in this ledger`}>
        <Card flush>
          {members.map((member, index) => {
            const isYou = member.id === user?.id;
            const manageable = admin && !isYou && member.role !== "OWNER";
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
                meta={manageable ? "Tap for actions" : undefined}
                trailing={
                  <Badge tone={member.role === "MEMBER" ? "neutral" : "brand"}>
                    {labelize(member.role)}
                  </Badge>
                }
                onPress={manageable ? () => setMemberSheet(member) : undefined}
                last={index === members.length - 1}
              />
            );
          })}
        </Card>
      </Section>

      <Section title="Add an accepted friend">
        <Card>
          <Stack gap={3}>
            {freeFriends.length ? (
              <>
                <ChipRow wrap label="Friends">
                  {freeFriends.map((friend) => (
                    <Chip
                      key={friend.user_id}
                      label={friend.name}
                      selected={friendId === friend.user_id}
                      onPress={() => setFriendId(friend.user_id)}
                    />
                  ))}
                </ChipRow>
                <Button
                  label="Add to group"
                  icon="user-add"
                  loading={busy}
                  disabled={!friendId}
                  onPress={() => void addFriend()}
                />
              </>
            ) : (
              <Text style={s.help}>
                All of your friends are already members.
              </Text>
            )}
          </Stack>
        </Card>
      </Section>

      <Section
        title="Send a group invitation"
        meta="Invitations can only be sent to your accepted friends."
      >
        <Card>
          <Stack gap={3}>
            {freeFriends.length ? (
              <ChipRow wrap label="Friends to invite">
                {freeFriends.map((friend) => (
                  <Chip
                    key={friend.user_id}
                    label={friend.name}
                    selected={inviteFriendId === friend.user_id}
                    onPress={() => setInviteFriendId(friend.user_id)}
                  />
                ))}
              </ChipRow>
            ) : (
              <Text style={s.help}>No friends left to invite.</Text>
            )}
            <Button
              label="Send invitation"
              icon="mail"
              disabled={!inviteFriendId || busy}
              onPress={() => void sendInvite()}
            />
          </Stack>
        </Card>
      </Section>

      <RecurringSection
        group={group}
        members={members}
        categories={categories}
        recurring={recurring}
        onSaved={reload}
        onToggle={updateRecurring}
      />

      <Section
        title="Spending report"
        action={
          <Stack row gap={2}>
            <Button
              label="CSV"
              size="sm"
              icon="download"
              onPress={() => void exportFile("csv", group.name)}
            />
            <Button
              label="JSON"
              size="sm"
              icon="download"
              onPress={() => void exportFile("json", group.name)}
            />
          </Stack>
        }
      >
        <Card>
          <Stack row gap={4}>
            <Stat
              style={{ flex: 1 }}
              label="Total spent"
              value={
                <Amount minor={stats.total_spent} currency={group.currency} />
              }
            />
            <Stat
              style={{ flex: 1 }}
              label="Average"
              value={
                <Amount
                  minor={stats.average_expense}
                  currency={group.currency}
                />
              }
            />
            <Stat label="Expenses" value={String(stats.expense_count)} />
          </Stack>
        </Card>
        {stats.by_category.length ? (
          <Card flush>
            {stats.by_category.map((row, index) => (
              <ListRow
                key={row.category}
                title={row.category}
                meta={`${row.count} entr${row.count === 1 ? "y" : "ies"}`}
                trailing={
                  <Amount minor={row.total} currency={group.currency} />
                }
                last={index === stats.by_category.length - 1}
              />
            ))}
          </Card>
        ) : null}
      </Section>

      <Section title="Group activity">
        <Card flush>
          {events.map((event, index) => (
            <ListRow
              key={event.id}
              title={labelize(event.type)}
              meta={new Date(event.created_at).toLocaleString()}
              last={index === events.length - 1}
            />
          ))}
          {!events.length ? (
            <EmptyState
              icon="bars"
              title="No activity yet"
              text="Group changes will appear here."
            />
          ) : null}
        </Card>
      </Section>

      {myRole !== "OWNER" || admin ? (
        <Section title="Danger zone">
          <Card>
            <Stack gap={2}>
              {myRole !== "OWNER" ? (
                <Button
                  label="Leave group"
                  variant="danger"
                  full
                  onPress={() => void leave()}
                />
              ) : null}
              {admin ? (
                <>
                  <Button
                    label="Archive group"
                    variant="danger"
                    full
                    onPress={() => void archive()}
                  />
                  <Button
                    label="Delete group"
                    variant="danger"
                    full
                    onPress={() => void remove()}
                  />
                </>
              ) : null}
            </Stack>
          </Card>
        </Section>
      ) : null}

      <Sheet
        visible={memberSheet !== undefined}
        title={memberSheet?.name ?? ""}
        description={memberSheet ? labelize(memberSheet.role) : undefined}
        onClose={() => setMemberSheet(undefined)}
        testID="member-actions"
      >
        {memberSheet ? (
          <Card flush>
            <ListRow
              title={
                memberSheet.role === "ADMIN" ? "Make member" : "Make admin"
              }
              meta={
                memberSheet.role === "ADMIN"
                  ? "Takes away group settings access"
                  : "Can change settings and members"
              }
              onPress={() => void setRole(memberSheet)}
            />
            <ListRow
              title="Remove from group"
              meta="They will no longer have access to this group"
              onPress={() => void removeMember(memberSheet)}
              last
            />
          </Card>
        ) : null}
      </Sheet>
    </Screen>
  );
}

function RecurringSection({
  group,
  members,
  categories,
  recurring,
  onSaved,
  onToggle,
}: {
  group: Group;
  members: Member[];
  categories: Category[];
  recurring: Recurring[];
  onSaved: () => Promise<void>;
  onToggle: (item: Recurring, active: boolean) => Promise<void>;
}) {
  const s = useStyles();
  const { colors } = useTheme();
  const confirm = useConfirm();
  const toast = useToast();
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [frequency, setFrequency] =
    useState<(typeof FREQUENCIES)[number]>("MONTHLY");
  const [paidBy, setPaidBy] = useState(members[0]?.id || "");
  const [categoryId, setCategoryId] = useState(categories[0]?.id || "");
  const [newCategoryName, setNewCategoryName] = useState("Recurring");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const create = async () => {
    if (busy) return;
    const cents = Math.round(Number(amount) * 100);
    if (
      !description.trim() ||
      !Number.isFinite(cents) ||
      cents <= 0 ||
      !paidBy
    ) {
      setError("Enter a description, amount, and payer.");
      return;
    }
    if (!categoryId && !newCategoryName.trim()) {
      setError("Choose a category or enter a category name.");
      return;
    }
    setBusy(true);
    try {
      let selectedCategoryId = categoryId;
      if (!selectedCategoryId) {
        const category = await apiFetch<Category>("/api/v1/categories", {
          method: "POST",
          body: JSON.stringify({
            name: newCategoryName.trim(),
            icon: "sync",
            color: colors.primary,
          }),
        });
        selectedCategoryId = category.id;
        setCategoryId(category.id);
      }
      await apiFetch(`/api/v1/groups/${group.id}/recurring`, {
        method: "POST",
        body: JSON.stringify({
          description: description.trim(),
          amount: cents,
          currency: group.currency,
          paid_by: paidBy,
          category_id: selectedCategoryId,
          frequency,
          start_date: new Date().toISOString().slice(0, 10),
          split_mode: "EQUAL",
          splits: members.map((member) => ({ user_id: member.id })),
        }),
      });
      setDescription("");
      setAmount("");
      setError("");
      await onSaved();
      toast({ message: "Schedule created." });
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not create recurring expense.",
      );
    } finally {
      setBusy(false);
    }
  };
  const remove = async (item: Recurring) => {
    const ok = await confirm({
      title: "Delete recurring expense?",
      description: `“${item.description}” will no longer be scheduled.`,
      confirmLabel: "Delete schedule",
      danger: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/api/v1/recurring/${item.id}`, { method: "DELETE" });
      await onSaved();
      toast({ message: "Schedule deleted." });
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not delete schedule.",
      );
    }
  };

  return (
    <Section
      title="Recurring expenses"
      meta="Each schedule posts the expense for you."
    >
      <Card flush>
        {recurring.map((item, index) => (
          <ListRow
            key={item.id}
            title={item.description}
            meta={`${formatAmount(item.amount, item.currency)} · ${labelize(item.frequency)} · next ${shortDate(item.next_run_at.slice(0, 10))}`}
            trailing={
              <Stack row gap={1} align="center">
                {!item.active ? <Badge tone="warning">Paused</Badge> : null}
                <Button
                  label={item.active ? "Pause" : "Resume"}
                  size="sm"
                  onPress={() => void onToggle(item, !item.active)}
                />
                <IconButton
                  label="Delete"
                  icon="delete"
                  tone="danger"
                  onPress={() => void remove(item)}
                />
              </Stack>
            }
            last={index === recurring.length - 1}
          />
        ))}
        {!recurring.length ? (
          <EmptyState
            icon="sync"
            title="No schedules yet"
            text="Create one below and it posts the expense for you."
          />
        ) : null}
      </Card>
      <Card>
        <Stack gap={3}>
          <Text style={s.help}>New schedule</Text>
          <Input
            label="Description"
            testID="recurring-description"
            value={description}
            onChangeText={setDescription}
            placeholder="Monthly rent"
          />
          <AmountInput
            label="Amount"
            currency={group.currency}
            testID="recurring-amount"
            value={amount}
            onChangeText={setAmount}
          />
          <Field label="Paid by">
            <ChipRow wrap label="Paid by">
              {members.map((member) => (
                <Chip
                  key={member.id}
                  label={member.name}
                  selected={paidBy === member.id}
                  onPress={() => setPaidBy(member.id)}
                />
              ))}
            </ChipRow>
          </Field>
          <Field label="Frequency">
            <Segmented
              label="Frequency"
              options={FREQUENCIES.map((item) => ({
                value: item,
                label: labelize(item),
              }))}
              value={frequency}
              onChange={setFrequency}
            />
          </Field>
          {categories.length ? (
            <Field label="Category">
              <ChipRow label="Category">
                {categories.map((category) => (
                  <Chip
                    key={category.id}
                    label={category.name}
                    selected={categoryId === category.id}
                    onPress={() => setCategoryId(category.id)}
                  />
                ))}
              </ChipRow>
            </Field>
          ) : (
            <Input
              label="Category name"
              testID="recurring-category-name"
              hint="Your first recurring schedule will create this category."
              value={newCategoryName}
              onChangeText={setNewCategoryName}
              maxLength={50}
            />
          )}
          {error ? <ErrorNotice message={error} /> : null}
          <Button
            testID="recurring-submit"
            label="Create schedule"
            variant="primary"
            full
            loading={busy}
            onPress={() => void create()}
          />
        </Stack>
      </Card>
    </Section>
  );
}

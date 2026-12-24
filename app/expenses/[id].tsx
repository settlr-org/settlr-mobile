import AntDesign from "@expo/vector-icons/AntDesign";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { apiFetch, apiUpload } from "../../src/api";
import { pickAttachment, shareApiFile } from "../../src/files";
import { useScreenData } from "../../src/screenData";
import { useSession } from "../../src/session";
import { asSplitMode, buildSplits } from "../../src/splits";
import type {
  Attachment,
  Category,
  Comment,
  Expense,
  Group,
  Member,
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
  space,
  Stack,
  type,
  useConfirm,
  useTheme,
  useToast,
} from "../../src/ui";

type ExpenseData = {
  expense: Expense;
  group: Group;
  members: Member[];
  categories: Category[];
  comments: Comment[];
  attachments: Attachment[];
};

const useStyles = createStyles((c) => ({
  heroMeta: { ...type.meta, color: c.ink, fontWeight: "600" },
  heroHelp: { ...type.meta, color: c.muted },
  splitDetail: { ...type.meta, ...type.data, color: c.ink },
  noteLabel: {
    ...type.caption,
    color: c.muted,
    textTransform: "uppercase",
    marginBottom: space[1],
  },
  note: { ...type.body, color: c.ink },
  noteEmpty: { ...type.body, color: c.muted },
  comment: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: space[3],
    paddingHorizontal: space[4],
    paddingVertical: space[3],
  },
  commentBody: { flex: 1, minWidth: 0, gap: 2 },
  commentName: { ...type.meta, fontWeight: "600", color: c.ink },
  commentText: { ...type.body, color: c.ink },
  commentTime: { ...type.meta, color: c.muted },
  commentDivider: {
    height: 1,
    backgroundColor: c.divider,
    marginLeft: space[4],
  },
}));

export default function ExpenseDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useSession();
  const confirm = useConfirm();
  const toast = useToast();
  const s = useStyles();
  const { data, loading, error, reload } = useScreenData<ExpenseData>(
    async () => {
      const e = await apiFetch<Expense>(`/api/v1/expenses/${id}`);
      const [g, m, c, cm, a] = await Promise.all([
        apiFetch<Group>(`/api/v1/groups/${e.group_id}`),
        apiFetch<{ data: Member[] }>(`/api/v1/groups/${e.group_id}/members`),
        apiFetch<{ data: Category[] }>("/api/v1/categories"),
        apiFetch<{ data: Comment[] }>(`/api/v1/expenses/${id}/comments`),
        apiFetch<{ data: Attachment[] }>(`/api/v1/expenses/${id}/attachments`),
      ]);
      return {
        expense: e,
        group: g,
        members: m.data,
        categories: c.data,
        comments: cm.data,
        attachments: a.data,
      };
    },
    [id],
    "Could not load expense.",
  );
  const [editing, setEditing] = useState(false);
  const [actionError, setActionError] = useState("");

  if (!data)
    return (
      <Screen onRefresh={reload}>
        <Header back small title="Expense" />
        {loading ? (
          <Card flush>
            <SkeletonRows count={4} />
          </Card>
        ) : (
          <ErrorState
            message={error || "Expense not found."}
            retry={() => void reload()}
          />
        )}
      </Screen>
    );

  const { expense, group, members, categories, comments, attachments } = data;
  const paidByName =
    members.find((m) => m.id === expense.paid_by)?.name || "a group member";
  const categoryName = categories.find(
    (c) => c.id === expense.category_id,
  )?.name;
  const splits = expense.splits ?? [];
  const equalEach = splits.length
    ? Math.round(expense.amount / splits.length)
    : expense.amount;

  const remove = async () => {
    const ok = await confirm({
      title: "Delete expense?",
      description: `“${expense.description}” will be permanently removed and balances will be recalculated.`,
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/api/v1/expenses/${id}`, { method: "DELETE" });
      router.replace(`/groups/${group.id}`);
    } catch (cause) {
      setActionError(
        cause instanceof Error ? cause.message : "Could not delete expense.",
      );
    }
  };

  return (
    <Screen onRefresh={reload}>
      <Header
        back
        small
        eyebrow={group.name}
        title={expense.description}
        action={
          <IconButton
            label="Edit expense"
            icon="edit"
            tone="brand"
            testID="expense-edit"
            onPress={() => setEditing(true)}
          />
        }
      />

      {error ? (
        <ErrorNotice message={error} retry={() => void reload()} />
      ) : null}
      {actionError ? <ErrorNotice message={actionError} /> : null}

      <Card hero>
        <Stack gap={3}>
          <Stack row align="center" gap={3}>
            <Avatar name={paidByName} size={44} tone="brand" />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Amount
                minor={expense.amount}
                currency={expense.currency}
                size="display"
              />
              <Text style={s.heroMeta} numberOfLines={1}>
                Paid by {paidByName}
                {categoryName ? ` · ${categoryName}` : ""}
              </Text>
            </View>
          </Stack>
          <Stack row align="center" gap={2} wrap>
            <Badge tone="brand">{`${labelize(expense.split_mode)} split`}</Badge>
            <Text style={s.heroHelp}>{shortDate(expense.expense_date)}</Text>
          </Stack>
          <Text style={s.heroHelp}>
            {expense.split_mode === "EQUAL" && splits.length
              ? `Equal split · ${formatAmount(equalEach, expense.currency)} each`
              : `${labelize(expense.split_mode)} split`}
          </Text>
        </Stack>
      </Card>

      <Section
        title="How it was split"
        meta="Everyone’s portion is shown with the method used."
      >
        <Card flush>
          {splits.map((split, index) => {
            const name =
              members.find((m) => m.id === split.user_id)?.name || "Member";
            const detail =
              expense.split_mode === "EXACT" && split.amount !== undefined
                ? formatAmount(split.amount, expense.currency)
                : expense.split_mode === "PERCENTAGE" &&
                    split.percentage !== undefined
                  ? `${split.percentage}%`
                  : expense.split_mode === "SHARES" &&
                      split.shares !== undefined
                    ? `${split.shares} share${split.shares === 1 ? "" : "s"}`
                    : formatAmount(equalEach, expense.currency);
            return (
              <ListRow
                key={split.user_id}
                leading={<Avatar name={name} />}
                title={name}
                meta={split.user_id === expense.paid_by ? "Paid" : undefined}
                trailing={<Text style={s.splitDetail}>{detail}</Text>}
                last={index === splits.length - 1}
              />
            );
          })}
          {!splits.length ? (
            <EmptyState icon="team" title="No split details" />
          ) : null}
        </Card>
        <Card tone="muted">
          <Text style={s.noteLabel}>Notes</Text>
          <Text style={expense.notes?.trim() ? s.note : s.noteEmpty}>
            {expense.notes?.trim() || "No notes added."}
          </Text>
        </Card>
      </Section>

      <Comments
        expenseId={id}
        comments={comments}
        userId={user?.id}
        onSaved={reload}
      />
      <Attachments expenseId={id} attachments={attachments} onSaved={reload} />

      <Button
        testID="expense-delete"
        label="Delete expense"
        variant="danger"
        icon="delete"
        full
        onPress={() => void remove()}
      />

      {editing ? (
        <Editor
          expense={expense}
          categories={categories}
          members={members}
          onClose={() => setEditing(false)}
          onSaved={async () => {
            await reload();
            toast({ message: "Expense updated." });
          }}
        />
      ) : null}
    </Screen>
  );
}

function Editor({
  expense,
  categories,
  members,
  onClose,
  onSaved,
}: {
  expense: Expense;
  categories: Category[];
  members: Member[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [description, setDescription] = useState(expense.description);
  const [amount, setAmount] = useState(String(expense.amount / 100));
  const [paidBy, setPaidBy] = useState(expense.paid_by);
  const [date, setDate] = useState(expense.expense_date);
  const [notes, setNotes] = useState(expense.notes || "");
  const [category, setCategory] = useState(expense.category_id || "");
  const [splitValues, setSplitValues] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const split of expense.splits || []) {
      if (expense.split_mode === "EXACT" && split.amount !== undefined)
        init[split.user_id] = String(split.amount / 100);
      else if (
        expense.split_mode === "PERCENTAGE" &&
        split.percentage !== undefined
      )
        init[split.user_id] = String(split.percentage);
      else if (expense.split_mode === "SHARES" && split.shares !== undefined)
        init[split.user_id] = String(split.shares);
    }
    return init;
  });
  const [error, setError] = useState<{
    field?: "description" | "amount";
    message: string;
  }>();
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (busy) return;
    if (!description.trim()) {
      setError({ field: "description", message: "Description is required." });
      return;
    }
    const cents = Math.round(Number(amount.replace(/,/g, "")) * 100);
    if (!Number.isFinite(cents) || cents <= 0) {
      setError({ field: "amount", message: "Enter an amount greater than 0." });
      return;
    }
    const ids = (expense.splits || []).map((split) => split.user_id);
    const built = ids.length
      ? buildSplits(asSplitMode(expense.split_mode), ids, splitValues, cents)
      : { ok: true as const, splits: [] };
    if (!built.ok) {
      setError({ message: built.error });
      return;
    }
    setBusy(true);
    try {
      await apiFetch(`/api/v1/expenses/${expense.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          description: description.trim(),
          amount: cents,
          currency: expense.currency,
          paid_by: paidBy,
          expense_date: date,
          notes,
          category_id: category || null,
          split_mode: expense.split_mode,
          splits: built.splits,
        }),
      });
      await onSaved();
      onClose();
    } catch (cause) {
      setError({
        message:
          cause instanceof Error ? cause.message : "Could not update expense.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      visible
      title="Edit expense"
      description={`${labelize(expense.split_mode)} split · ${expense.currency}`}
      onClose={onClose}
      testID="expense-edit-sheet"
      footer={
        <FormActions
          error={error && !error.field ? error.message : undefined}
          onCancel={onClose}
          primary={
            <Button
              label="Save changes"
              variant="primary"
              full
              loading={busy}
              testID="expense-edit-submit"
              onPress={() => void save()}
            />
          }
        />
      }
    >
      <Input
        label="Description"
        testID="expense-edit-description"
        value={description}
        onChangeText={(v) => {
          setDescription(v);
          if (error) setError(undefined);
        }}
        placeholder="Description"
        error={error?.field === "description" ? error.message : undefined}
      />
      <AmountInput
        label="Amount"
        currency={expense.currency}
        testID="expense-edit-amount"
        value={amount}
        onChangeText={(v) => {
          setAmount(v.replace(/[^0-9.,]/g, ""));
          if (error) setError(undefined);
        }}
        error={error?.field === "amount" ? error.message : undefined}
      />
      <Field label="Paid by">
        <ChipRow wrap label="Paid by">
          {members.map((m) => (
            <Chip
              key={m.id}
              label={m.name}
              selected={paidBy === m.id}
              onPress={() => setPaidBy(m.id)}
            />
          ))}
        </ChipRow>
      </Field>
      <Input
        label="Date"
        value={date}
        onChangeText={setDate}
        placeholder="YYYY-MM-DD"
      />
      {expense.split_mode !== "EQUAL"
        ? (expense.splits || []).map((split) => (
            <Input
              key={split.user_id}
              label={`${labelize(expense.split_mode)} for ${members.find((m) => m.id === split.user_id)?.name || split.user_id}`}
              value={splitValues[split.user_id] || ""}
              onChangeText={(v) =>
                setSplitValues({
                  ...splitValues,
                  [split.user_id]: v.replace(/[^0-9.,]/g, ""),
                })
              }
              keyboardType="decimal-pad"
              inputMode="decimal"
              placeholder={
                expense.split_mode === "EXACT"
                  ? expense.currency
                  : expense.split_mode === "PERCENTAGE"
                    ? "%"
                    : "shares"
              }
            />
          ))
        : null}
      <Input
        label="Notes"
        optional
        value={notes}
        onChangeText={setNotes}
        multiline
        placeholder="Optional"
      />
      {categories.length ? (
        <Field label="Category" optional hint="Tap again to clear.">
          <ChipRow label="Category">
            {categories.map((item) => {
              const active = category === item.id;
              return (
                <Chip
                  key={item.id}
                  label={item.name}
                  selected={active}
                  icon={active ? "check" : undefined}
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

function Comments({
  expenseId,
  comments,
  userId,
  onSaved,
}: {
  expenseId: string;
  comments: Comment[];
  userId?: string;
  onSaved: () => Promise<void>;
}) {
  const s = useStyles();
  const confirm = useConfirm();
  const toast = useToast();
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const add = async () => {
    if (!body.trim() || busy) return;
    setBusy(true);
    try {
      await apiFetch(`/api/v1/expenses/${expenseId}/comments`, {
        method: "POST",
        body: JSON.stringify({ body: body.trim() }),
      });
      setBody("");
      setError("");
      await onSaved();
      toast({ message: "Comment posted." });
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not add comment.",
      );
    } finally {
      setBusy(false);
    }
  };
  const remove = async (comment: Comment) => {
    const ok = await confirm({
      title: "Delete comment?",
      description: "This comment will be permanently removed.",
      confirmLabel: "Delete comment",
      danger: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/api/v1/comments/${comment.id}`, { method: "DELETE" });
      await onSaved();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not delete comment.",
      );
    }
  };
  return (
    <Section
      title="Comments"
      meta={`${comments.length} comment${comments.length === 1 ? "" : "s"}`}
    >
      <Card flush>
        {comments.map((c, index) => (
          <View key={c.id}>
            <View style={s.comment} accessibilityLabel={`${c.name}: ${c.body}`}>
              <Avatar name={c.name} size={32} tone="warm" />
              <View style={s.commentBody}>
                <Text style={s.commentName} numberOfLines={1}>
                  {c.name}
                </Text>
                <Text style={s.commentText}>{c.body}</Text>
                <Text style={s.commentTime}>
                  {new Date(c.created_at).toLocaleDateString()}
                </Text>
              </View>
              {c.user_id === userId ? (
                <IconButton
                  label="Delete comment"
                  icon="delete"
                  tone="danger"
                  testID={`comment-delete-${c.id}`}
                  onPress={() => void remove(c)}
                />
              ) : null}
            </View>
            {index < comments.length - 1 ? (
              <View style={s.commentDivider} />
            ) : null}
          </View>
        ))}
        {!comments.length ? (
          <EmptyState
            icon="message"
            title="No comments yet"
            text="Add context for this expense."
          />
        ) : null}
      </Card>
      <Card>
        <Stack gap={3}>
          <Input
            label="Add a comment"
            testID="comment-body"
            value={body}
            onChangeText={setBody}
            placeholder="Write a comment…"
            multiline
          />
          <Button
            label="Post comment"
            icon="message"
            testID="comment-submit"
            disabled={!body.trim()}
            loading={busy}
            onPress={() => void add()}
          />
          {error ? <ErrorNotice message={error} /> : null}
        </Stack>
      </Card>
    </Section>
  );
}

function Attachments({
  expenseId,
  attachments,
  onSaved,
}: {
  expenseId: string;
  attachments: Attachment[];
  onSaved: () => Promise<void>;
}) {
  const { colors } = useTheme();
  const confirm = useConfirm();
  const toast = useToast();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"photo" | "document" | null>(null);
  const upload = async (source: "document" | "photo") => {
    if (busy) return;
    setBusy(source);
    setError("");
    try {
      const file = await pickAttachment(source);
      if (!file) return;
      await apiUpload(`/api/v1/expenses/${expenseId}/attachments`, file);
      await onSaved();
      toast({ message: "Attachment added." });
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not upload attachment.",
      );
    } finally {
      setBusy(null);
    }
  };
  const remove = async (file: Attachment) => {
    const ok = await confirm({
      title: "Remove attachment?",
      description: `Remove “${file.file_name}” from this expense. This cannot be undone.`,
      confirmLabel: "Remove",
      danger: true,
    });
    if (!ok) return;
    try {
      await apiFetch(`/api/v1/attachments/${file.id}`, { method: "DELETE" });
      await onSaved();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not remove attachment.",
      );
    }
  };
  const download = (file: Attachment) =>
    void shareApiFile(file.file_url, file.file_name).catch((cause: unknown) =>
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not download attachment.",
      ),
    );
  return (
    <Section
      title="Attachments"
      meta={`Receipts and documents · ${attachments.length}`}
    >
      <Card flush>
        {attachments.map((file, index) => (
          <ListRow
            key={file.id}
            leading={
              <AntDesign
                name={file.mime_type.includes("pdf") ? "file-pdf" : "picture"}
                size={20}
                color={colors.primaryStrong}
              />
            }
            title={file.file_name}
            meta={`${Math.ceil(file.size_bytes / 1024)} KB · ${file.mime_type}`}
            trailing={
              <IconButton
                label={`Remove ${file.file_name}`}
                icon="delete"
                tone="danger"
                onPress={() => void remove(file)}
              />
            }
            chevron={false}
            onPress={() => download(file)}
            accessibilityLabel={`Download ${file.file_name}`}
            last={index === attachments.length - 1}
          />
        ))}
        {!attachments.length ? (
          <EmptyState
            icon="file"
            title="No attachments"
            text="Add a receipt or document to keep proof with this expense."
          />
        ) : null}
      </Card>
      <Stack row gap={2}>
        <View style={{ flex: 1 }}>
          <Button
            label="Photo"
            icon="camera"
            testID="attachment-photo"
            loading={busy === "photo"}
            disabled={busy === "document"}
            onPress={() => void upload("photo")}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            label="Document"
            icon="file"
            testID="attachment-document"
            loading={busy === "document"}
            disabled={busy === "photo"}
            onPress={() => void upload("document")}
          />
        </View>
      </Stack>
      {error ? <ErrorNotice message={error} /> : null}
    </Section>
  );
}

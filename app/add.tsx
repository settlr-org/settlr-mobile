import AntDesign from "@expo/vector-icons/AntDesign";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { apiFetch } from "../src/api";
import {
  ExpenseFields,
  idempotencyKey,
  useExpenseForm,
} from "../src/expenseForm";
import { useSession } from "../src/session";
import { shortDate } from "../src/types";
import {
  Avatar,
  Button,
  Card,
  ChooserSheet,
  createStyles,
  EmptyState,
  FieldRow,
  FormActions,
  Header,
  Input,
  ListRow,
  PickerField,
  radius,
  Screen,
  Section,
  Segmented,
  Sheet,
  SkeletonRows,
  space,
  useTheme,
} from "../src/ui";

type Group = { id: string; name: string; currency: string };
type Member = { id: string; name: string };
type Kind = "shared" | "personal" | "wallet";
type Chooser = "group" | "payer" | "category" | "date" | null;

const isoDay = (date: Date) => date.toISOString().slice(0, 10);

const useStyles = createStyles((c) => ({
  iconSquare: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: c.brandSoft,
    alignItems: "center",
    justifyContent: "center",
  },
}));

export default function Add() {
  const { user } = useSession();
  const { colors } = useTheme();
  const s = useStyles();
  const [groups, setGroups] = useState<Group[]>([]);
  const [groupsLoading, setGroupsLoading] = useState(true);
  const [groupId, setGroupId] = useState("");
  const [members, setMembers] = useState<Member[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>(
    [],
  );
  const [loadError, setLoadError] = useState("");
  const [kind, setKind] = useState<Kind>("shared");
  const [chooser, setChooser] = useState<Chooser>(null);
  const form = useExpenseForm({
    initial: { expenseDate: isoDay(new Date()) },
    descriptionMessage: "Add a description for this expense.",
    fallback: "Could not save expense.",
    prefill: true,
  });
  const { patch } = form;

  useEffect(() => {
    apiFetch<{ data: Group[] }>("/api/v1/groups")
      .then((r) => {
        setGroups(r.data);
        setGroupId(r.data[0]?.id || "");
      })
      .catch((e) => setLoadError(e.message))
      .finally(() => setGroupsLoading(false));
  }, []);

  useEffect(() => {
    apiFetch<{ data: { id: string; name: string }[] }>("/api/v1/categories")
      .then((r) => setCategories(r.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (groupId)
      apiFetch<{ data: Member[] }>(`/api/v1/groups/${groupId}/members`)
        .then((r) => {
          setMembers(r.data);
          patch({
            participants: r.data.map((m) => m.id),
            payer: user?.id || r.data[0]?.id || "",
          });
        })
        .catch((e) => setLoadError(e.message));
  }, [groupId, user?.id, patch]);

  const group = groups.find((g) => g.id === groupId);
  const currency = group?.currency || "NPR";
  const memberName = (id: string) =>
    id === user?.id
      ? "You"
      : members.find((item) => item.id === id)?.name || "Member";

  const changeKind = (next: Kind) => {
    if (next === "personal") {
      router.replace("/(tabs)/personal?new=1");
      return;
    }
    if (next === "wallet") {
      router.replace("/wallet/transaction");
      return;
    }
    setKind(next);
  };

  const save = () =>
    form.save(currency, async (body) => {
      await apiFetch(`/api/v1/groups/${groupId}/expenses`, {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey() },
        body: JSON.stringify(body),
      });
      router.replace(`/groups/${groupId}`);
    });

  const submitDisabled =
    form.busy || !members.length || !form.participants.length;
  const hasGroups = !groupsLoading && groups.length > 0;
  const today = isoDay(new Date());
  const yesterday = isoDay(new Date(Date.now() - 86_400_000));

  return (
    <Screen
      testID="add"
      footer={
        hasGroups ? (
          <FormActions
            error={form.error?.message || loadError || undefined}
            onCancel={() => {
              if (!form.busy) router.back();
            }}
            primary={
              <Button
                label="Save expense"
                variant="primary"
                full
                loading={form.busy}
                disabled={submitDisabled}
                onPress={() => void save()}
                testID="expense-submit"
              />
            }
          />
        ) : undefined
      }
    >
      <Header back title="Add" />
      <Segmented<Kind>
        label="Where does this belong?"
        value={kind}
        onChange={changeKind}
        testID="add-kind"
        options={[
          { value: "shared", label: "Shared expense", testID: "add-shared" },
          { value: "personal", label: "Personal", testID: "add-personal" },
          { value: "wallet", label: "Wallet", testID: "add-wallet" },
        ]}
      />

      {groupsLoading ? (
        <Card flush>
          <SkeletonRows count={3} />
        </Card>
      ) : !groups.length ? (
        <Card>
          <EmptyState
            icon="team"
            title="Create a group first"
            text={
              loadError ||
              "Shared expenses need a group. Create one in seconds."
            }
            action={
              <Button
                label="Create"
                variant="primary"
                icon="plus"
                onPress={() => router.replace("/(tabs)/groups?new=1")}
                testID="add-create-group"
              />
            }
            testID="add-no-groups"
          />
        </Card>
      ) : (
        <Section title="Add an expense" style={{ gap: space[4] }}>
          <ExpenseFields
            form={form}
            members={members}
            currency={currency}
            testID="expense"
            userId={user?.id}
            payerChips={false}
            amountHint="Use numbers only. Example: 12.34"
            pickers={
              <>
                <FieldRow>
                  <PickerField
                    label="Group"
                    value={group?.name}
                    onPress={() => setChooser("group")}
                    testID="expense-group-picker"
                  />
                  <PickerField
                    label="Paid by"
                    value={form.payer ? memberName(form.payer) : undefined}
                    placeholder="Choose who paid"
                    onPress={() => setChooser("payer")}
                    testID="expense-payer-picker"
                  />
                </FieldRow>
                <FieldRow>
                  <PickerField
                    label="Category"
                    optional
                    value={
                      form.categoryId
                        ? categories.find((c) => c.id === form.categoryId)?.name
                        : "None"
                    }
                    onPress={() => setChooser("category")}
                    testID="expense-category-picker"
                  />
                  <PickerField
                    label="Date"
                    value={shortDate(form.expenseDate)}
                    icon="calendar"
                    onPress={() => setChooser("date")}
                    testID="expense-date-picker"
                  />
                </FieldRow>
              </>
            }
          />
        </Section>
      )}

      <ChooserSheet
        visible={chooser === "group"}
        title="Group"
        options={groups.map((item) => ({
          value: item.id,
          label: item.name,
          meta: item.currency,
          leading: (
            <View style={s.iconSquare}>
              <AntDesign name="team" size={16} color={colors.primaryStrong} />
            </View>
          ),
        }))}
        value={groupId}
        onChange={(id) => setGroupId(id)}
        onClose={() => setChooser(null)}
        testID="expense-group"
      />

      <ChooserSheet
        visible={chooser === "payer"}
        title="Paid by"
        options={members.map((member) => ({
          value: member.id,
          label: memberName(member.id),
          leading: <Avatar name={member.name} />,
        }))}
        value={form.payer}
        onChange={(payer) => {
          patch({ payer });
          form.clearError();
        }}
        onClose={() => setChooser(null)}
        testID="expense-payer"
      />

      <ChooserSheet
        visible={chooser === "category"}
        title="Category"
        options={categories.map((item) => ({
          value: item.id,
          label: item.name,
        }))}
        value={form.categoryId}
        onChange={(categoryId) => patch({ categoryId })}
        onClose={() => setChooser(null)}
        allowNone="None"
        testID="expense-category"
      />

      <Sheet
        visible={chooser === "date"}
        title="Date"
        onClose={() => setChooser(null)}
        testID="expense-date-sheet"
      >
        <Card flush>
          <ListRow
            title="Today"
            meta={shortDate(today)}
            selected={form.expenseDate === today}
            chevron={false}
            onPress={() => {
              patch({ expenseDate: today });
              setChooser(null);
            }}
            testID="expense-date-today"
          />
          <ListRow
            title="Yesterday"
            meta={shortDate(yesterday)}
            selected={form.expenseDate === yesterday}
            chevron={false}
            onPress={() => {
              patch({ expenseDate: yesterday });
              setChooser(null);
            }}
            testID="expense-date-yesterday"
            last
          />
        </Card>
        <Input
          label="Or type a date"
          testID="expense-date"
          value={form.expenseDate}
          onChangeText={(expenseDate) => patch({ expenseDate })}
          placeholder="YYYY-MM-DD"
          autoCorrect={false}
          autoCapitalize="none"
          hint="YYYY-MM-DD"
        />
        <Button
          label="Done"
          variant="primary"
          full
          onPress={() => setChooser(null)}
        />
      </Sheet>
    </Screen>
  );
}

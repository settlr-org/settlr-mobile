import AntDesign from "@expo/vector-icons/AntDesign";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Keyboard, Text, View } from "react-native";
import { apiFetch } from "../src/api";
import { useSession } from "../src/session";
import {
  buildSplits,
  type SplitMode,
  splitDefaults,
  toMinor,
} from "../src/splits";
import { shortDate } from "../src/types";
import {
  AmountInput,
  Avatar,
  Button,
  Card,
  Chip,
  ChipRow,
  createStyles,
  EmptyState,
  Field,
  FieldRow,
  FormActions,
  Header,
  Input,
  LinkText,
  ListRow,
  PickerField,
  radius,
  Screen,
  Segmented,
  Sheet,
  SkeletonRows,
  space,
  Stack,
  type,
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
  help: { ...type.meta, color: c.muted },
  summaryTitle: { ...type.heading, color: c.ink },
}));

export default function Add() {
  const { user } = useSession();
  const { colors } = useTheme();
  const s = useStyles();
  const [groups, setGroups] = useState<Group[]>([]);
  const [groupsLoading, setGroupsLoading] = useState(true);
  const [groupId, setGroupId] = useState("");
  const [members, setMembers] = useState<Member[]>([]);
  const [payer, setPayer] = useState("");
  const [participants, setParticipants] = useState<string[]>([]);
  const [splitMode, setSplitMode] = useState<SplitMode>("EQUAL");
  const [splitValues, setSplitValues] = useState<Record<string, string>>({});
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [notes, setNotes] = useState("");
  const [expenseDate, setExpenseDate] = useState(isoDay(new Date()));
  const [categories, setCategories] = useState<{ id: string; name: string }[]>(
    [],
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useState<Kind>("shared");
  const [chooser, setChooser] = useState<Chooser>(null);

  useEffect(() => {
    apiFetch<{ data: Group[] }>("/api/v1/groups")
      .then((r) => {
        setGroups(r.data);
        setGroupId(r.data[0]?.id || "");
      })
      .catch((e) => setError(e.message))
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
          setParticipants(r.data.map((m) => m.id));
          setPayer(user?.id || r.data[0]?.id || "");
        })
        .catch((e) => setError(e.message));
  }, [groupId, user?.id]);

  const group = groups.find((g) => g.id === groupId);
  const currency = group?.currency || "NPR";
  const cents = toMinor(amount);
  const perPerson =
    participants.length && Number.isFinite(cents) && cents > 0
      ? (cents / participants.length / 100).toFixed(2)
      : null;
  const splitTitle =
    splitMode === "EQUAL"
      ? "Split equally"
      : splitMode === "EXACT"
        ? "Split exact amounts"
        : splitMode === "PERCENTAGE"
          ? "Split by percentage"
          : "Split by shares";
  const memberName = (id: string) =>
    id === user?.id
      ? "You"
      : members.find((item) => item.id === id)?.name || "Member";

  useEffect(() => {
    if (participants.length < 2 && splitMode !== "EQUAL") {
      setSplitMode("EQUAL");
      setSplitValues({});
    }
  }, [participants.length, splitMode]);

  const changeSplitMode = (mode: SplitMode) => {
    if (participants.length < 2 && mode !== "EQUAL") return;
    setSplitMode(mode);
    setSplitValues(splitDefaults(mode, participants, cents));
    setError("");
  };

  const toggleParticipant = (id: string) => {
    const next = participants.includes(id)
      ? participants.filter((item) => item !== id)
      : [...participants, id];
    setParticipants(next);
    if (splitMode !== "EQUAL") {
      setSplitValues((current) => ({
        ...splitDefaults(
          splitMode,
          next.filter((item) => !current[item]),
          cents,
        ),
        ...Object.fromEntries(
          Object.entries(current).filter(([item]) => next.includes(item)),
        ),
      }));
    }
  };

  const selectEveryone = () => {
    const everyone = members.map((member) => member.id);
    setParticipants(everyone);
    if (splitMode !== "EQUAL") {
      setSplitValues(splitDefaults(splitMode, everyone, cents));
    }
  };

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

  const save = async () => {
    if (busy) return;
    if (!description.trim()) {
      setError("Add a description for this expense.");
      return;
    }
    if (!Number.isFinite(cents) || cents <= 0) {
      setError("Enter an amount greater than 0.");
      return;
    }
    if (!payer) {
      setError("Choose who paid.");
      return;
    }
    const built = buildSplits(splitMode, participants, splitValues, cents);
    if (!built.ok) {
      setError(built.error);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const idempotency = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      await apiFetch(`/api/v1/groups/${groupId}/expenses`, {
        method: "POST",
        headers: { "Idempotency-Key": idempotency },
        body: JSON.stringify({
          description: description.trim(),
          amount: cents,
          currency,
          paid_by: payer,
          expense_date: expenseDate,
          category_id: categoryId || undefined,
          notes: notes.trim() || undefined,
          split_mode: splitMode,
          splits: built.splits,
        }),
      });
      router.replace(`/groups/${groupId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save expense.");
    } finally {
      setBusy(false);
    }
  };

  const submitDisabled = busy || !members.length || !participants.length;
  const hasGroups = !groupsLoading && groups.length > 0;
  const today = isoDay(new Date());
  const yesterday = isoDay(new Date(Date.now() - 86_400_000));
  const splitUnit =
    splitMode === "EXACT"
      ? currency
      : splitMode === "PERCENTAGE"
        ? "%"
        : "shares";

  return (
    <Screen
      testID="add"
      footer={
        hasGroups ? (
          <FormActions
            error={error}
            onCancel={() => {
              if (!busy) router.back();
            }}
            primary={
              <Button
                label="Save expense"
                variant="primary"
                full
                loading={busy}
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
              error || "Shared expenses need a group. Create one in seconds."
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
        <View accessibilityLabel="Add an expense" style={{ gap: space[4] }}>
          <AmountInput
            label="Amount"
            currency={currency}
            testID="expense-amount"
            value={amount}
            onChangeText={(v) => {
              setAmount(v.replace(/[^0-9.,]/g, ""));
              if (error) setError("");
            }}
            returnKeyType="done"
            onSubmitEditing={Keyboard.dismiss}
            hint="Use numbers only. Example: 12.34"
            accessibilityLabel="Expense amount"
          />
          <Input
            label="Description"
            testID="expense-description"
            value={description}
            onChangeText={(v) => {
              setDescription(v);
              if (error) setError("");
            }}
            placeholder="Dinner, taxi, groceries…"
            returnKeyType="next"
            maxLength={120}
          />
          <FieldRow>
            <PickerField
              label="Group"
              value={group?.name}
              onPress={() => setChooser("group")}
              testID="expense-group"
            />
            <PickerField
              label="Paid by"
              value={payer ? memberName(payer) : undefined}
              placeholder="Choose who paid"
              onPress={() => setChooser("payer")}
              testID="expense-payer"
            />
          </FieldRow>
          <FieldRow>
            <PickerField
              label="Category"
              optional
              value={
                categoryId
                  ? categories.find((c) => c.id === categoryId)?.name
                  : "None"
              }
              onPress={() => setChooser("category")}
              testID="expense-category"
            />
            <PickerField
              label="Date"
              value={shortDate(expenseDate)}
              icon="calendar"
              onPress={() => setChooser("date")}
              testID="expense-date-picker"
            />
          </FieldRow>
          <Input
            label="Notes"
            optional
            testID="expense-notes"
            value={notes}
            onChangeText={setNotes}
            placeholder="Add a note…"
            multiline
            numberOfLines={2}
          />

          <Field
            label="Split with"
            hint={`${participants.length} selected · everyone included by default`}
          >
            <Stack gap={2}>
              {members.length ? (
                <ChipRow wrap label="Participants">
                  {members.map((member) => (
                    <Chip
                      key={member.id}
                      label={memberName(member.id)}
                      selected={participants.includes(member.id)}
                      onPress={() => toggleParticipant(member.id)}
                      leading={<Avatar name={member.name} size={20} />}
                      testID={`expense-participant-${member.id}`}
                    />
                  ))}
                </ChipRow>
              ) : (
                <Text style={s.help}>No members found.</Text>
              )}
              {members.length ? (
                <LinkText
                  label="Select everyone"
                  onPress={selectEveryone}
                  testID="expense-select-everyone"
                />
              ) : null}
            </Stack>
          </Field>

          <Field
            label="Split method"
            hint={
              participants.length < 2
                ? "Add at least one more participant to use Exact, % or Shares."
                : undefined
            }
          >
            <Segmented<SplitMode>
              label="Split method"
              value={splitMode}
              onChange={changeSplitMode}
              testID="expense-split-mode"
              options={[
                {
                  value: "EQUAL",
                  label: "Equal",
                  testID: "expense-split-equal",
                },
                {
                  value: "EXACT",
                  label: "Exact",
                  testID: "expense-split-exact",
                },
                {
                  value: "PERCENTAGE",
                  label: "%",
                  testID: "expense-split-percentage",
                },
                {
                  value: "SHARES",
                  label: "Shares",
                  testID: "expense-split-shares",
                },
              ]}
            />
          </Field>

          <Card tone="muted">
            <Stack row align="center" gap={3}>
              <View style={s.iconSquare}>
                <AntDesign name="team" size={16} color={colors.primaryStrong} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={s.summaryTitle}>{splitTitle}</Text>
                <Text style={s.help} numberOfLines={2}>
                  {participants.length
                    ? `Split between ${participants.length} ${participants.length === 1 ? "person" : "people"}`
                    : "Select at least one person"}
                  {splitMode === "EQUAL" && perPerson
                    ? ` · ${currency} ${perPerson} each`
                    : ""}
                </Text>
              </View>
            </Stack>
          </Card>

          {splitMode !== "EQUAL" ? (
            <Card>
              <Stack gap={3}>
                <Text style={s.summaryTitle}>
                  {splitMode === "EXACT"
                    ? `Enter each share in ${currency}`
                    : splitMode === "PERCENTAGE"
                      ? "Enter percentages for each person"
                      : "Enter shares for each person"}
                </Text>
                {participants.map((id) => {
                  const onChange = (value: string) => {
                    setSplitValues((current) => ({
                      ...current,
                      [id]: value.replace(/[^0-9.,]/g, ""),
                    }));
                    if (error) setError("");
                  };
                  return splitMode === "EXACT" ? (
                    <AmountInput
                      key={id}
                      label={memberName(id)}
                      currency={currency}
                      testID={`expense-split-value-${id}`}
                      value={splitValues[id] || ""}
                      onChangeText={onChange}
                      accessibilityLabel={`exact for ${memberName(id)}`}
                    />
                  ) : (
                    <Input
                      key={id}
                      label={memberName(id)}
                      prefix={splitUnit}
                      testID={`expense-split-value-${id}`}
                      value={splitValues[id] || ""}
                      onChangeText={onChange}
                      keyboardType="decimal-pad"
                      inputMode="decimal"
                      placeholder="0"
                      accessibilityLabel={`${splitMode.toLowerCase()} for ${memberName(id)}`}
                    />
                  );
                })}
              </Stack>
            </Card>
          ) : null}
        </View>
      )}

      <Sheet
        visible={chooser === "group"}
        title="Group"
        onClose={() => setChooser(null)}
        testID="expense-group-sheet"
      >
        <Card flush>
          {groups.map((item, i) => (
            <ListRow
              key={item.id}
              leading={
                <View style={s.iconSquare}>
                  <AntDesign
                    name="team"
                    size={16}
                    color={colors.primaryStrong}
                  />
                </View>
              }
              title={item.name}
              meta={item.currency}
              selected={item.id === groupId}
              chevron={false}
              onPress={() => {
                setGroupId(item.id);
                setChooser(null);
              }}
              testID={`expense-group-${item.id}`}
              last={i === groups.length - 1}
            />
          ))}
        </Card>
      </Sheet>

      <Sheet
        visible={chooser === "payer"}
        title="Paid by"
        onClose={() => setChooser(null)}
        testID="expense-payer-sheet"
      >
        <Card flush>
          {members.map((member, i) => (
            <ListRow
              key={member.id}
              leading={<Avatar name={member.name} />}
              title={memberName(member.id)}
              selected={member.id === payer}
              chevron={false}
              onPress={() => {
                setPayer(member.id);
                setChooser(null);
              }}
              testID={`expense-payer-${member.id}`}
              last={i === members.length - 1}
            />
          ))}
        </Card>
      </Sheet>

      <Sheet
        visible={chooser === "category"}
        title="Category"
        onClose={() => setChooser(null)}
        testID="expense-category-sheet"
      >
        <Card flush>
          <ListRow
            title="None"
            selected={!categoryId}
            chevron={false}
            onPress={() => {
              setCategoryId("");
              setChooser(null);
            }}
            testID="expense-category-none"
            last={categories.length === 0}
          />
          {categories.map((item, i) => (
            <ListRow
              key={item.id}
              title={item.name}
              selected={item.id === categoryId}
              chevron={false}
              onPress={() => {
                setCategoryId(item.id);
                setChooser(null);
              }}
              testID={`expense-category-${item.id}`}
              last={i === categories.length - 1}
            />
          ))}
        </Card>
      </Sheet>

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
            selected={expenseDate === today}
            chevron={false}
            onPress={() => {
              setExpenseDate(today);
              setChooser(null);
            }}
            testID="expense-date-today"
          />
          <ListRow
            title="Yesterday"
            meta={shortDate(yesterday)}
            selected={expenseDate === yesterday}
            chevron={false}
            onPress={() => {
              setExpenseDate(yesterday);
              setChooser(null);
            }}
            testID="expense-date-yesterday"
            last
          />
        </Card>
        <Input
          label="Or type a date"
          testID="expense-date"
          value={expenseDate}
          onChangeText={setExpenseDate}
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

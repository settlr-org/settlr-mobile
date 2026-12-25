import AntDesign from "@expo/vector-icons/AntDesign";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { apiFetch } from "../../src/api";
import { useScreenData } from "../../src/screenData";
import {
  Amount,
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
  Input,
  ListRow,
  radius,
  Screen,
  Section,
  Sheet,
  SkeletonRows,
  useTheme,
} from "../../src/ui";

type Group = {
  id: string;
  name: string;
  description: string;
  currency: string;
  group_type: string;
};
type OverviewBalance = {
  data: { group_id: string; balance: number; currency: string }[];
};

const GROUP_TYPES = ["HOME", "TRIP", "COUPLE", "EVENT", "OTHER"] as const;
const typeIcon = (groupType: string) =>
  groupType === "TRIP"
    ? "environment"
    : groupType === "HOME"
      ? "home"
      : groupType === "COUPLE"
        ? "heart"
        : groupType === "EVENT"
          ? "calendar"
          : "team";

const useStyles = createStyles((c) => ({
  iconSquare: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    backgroundColor: c.brandSoft,
    alignItems: "center",
    justifyContent: "center",
  },
}));

export default function Groups() {
  const { new: createOnOpen } = useLocalSearchParams<{ new?: string }>();
  const { colors } = useTheme();
  const s = useStyles();
  const [show, setShow] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [currency, setCurrency] = useState("NPR");
  const [groupType, setGroupType] = useState("OTHER");
  const [information, setInformation] = useState("");
  const [creating, setCreating] = useState(false);
  const [modalError, setModalError] = useState("");
  const {
    data,
    loading,
    error,
    reload: load,
  } = useScreenData(
    async () => {
      const [groupResponse, balanceResponse] = await Promise.all([
        apiFetch<{ data: Group[] }>("/api/v1/groups"),
        apiFetch<OverviewBalance>("/api/v1/me/balances"),
      ]);
      return {
        groups: groupResponse.data,
        balances: Object.fromEntries(
          balanceResponse.data.map((balance) => [
            balance.group_id,
            balance.balance,
          ]),
        ) as Record<string, number>,
      };
    },
    [],
    "Could not load groups.",
  );
  const groups = data?.groups ?? [];
  const balances = data?.balances ?? {};
  useEffect(() => {
    if (createOnOpen === "1") setShow(true);
  }, [createOnOpen]);

  const open = () => {
    setModalError("");
    setShow(true);
  };
  const close = () => {
    if (!creating) setShow(false);
  };

  const create = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setModalError("Group name is required.");
      return;
    }
    if (currency.trim().length !== 3) {
      setModalError("Use a 3-letter currency like NPR or USD.");
      return;
    }
    if (creating) return;
    setCreating(true);
    setModalError("");
    try {
      await apiFetch("/api/v1/groups", {
        method: "POST",
        body: JSON.stringify({
          name: trimmed,
          description: description.trim(),
          currency: currency.toUpperCase().trim(),
          group_type: groupType,
          information: information.trim() || undefined,
        }),
      });
      setShow(false);
      setName("");
      setDescription("");
      setCurrency("NPR");
      setGroupType("OTHER");
      setInformation("");
      await load();
    } catch (e) {
      setModalError(e instanceof Error ? e.message : "Could not create group.");
    } finally {
      setCreating(false);
    }
  };

  const isCreateDisabled =
    !name.trim() || currency.trim().length !== 3 || creating;
  const nameError =
    !name.trim() && name.length > 0 ? "Group name is required." : undefined;
  const currencyError =
    currency.length !== 3 && currency.length > 0
      ? "Use a 3-letter currency like NPR or USD."
      : undefined;

  return (
    <Screen onRefresh={load} testID="groups">
      <Header
        title="Groups"
        description={
          data
            ? `${groups.length} ${groups.length === 1 ? "group" : "groups"} · balances show who owes whom`
            : undefined
        }
        action={
          <Button
            label="New"
            icon="plus"
            size="sm"
            variant="primary"
            onPress={open}
            testID="groups-create"
          />
        }
      />

      {error && data ? (
        <ErrorNotice message={error} retry={() => void load()} />
      ) : null}

      <Section
        title="Your groups"
        meta={loading ? undefined : `${groups.length} active`}
      >
        {loading ? (
          <Card flush>
            <SkeletonRows count={4} />
          </Card>
        ) : !data ? (
          <ErrorState message={error} retry={() => void load()} />
        ) : groups.length ? (
          <Card flush>
            {groups.map((group, i) => {
              const balance = balances[group.id] || 0;
              const label =
                balance > 0
                  ? "You are owed"
                  : balance < 0
                    ? "You owe"
                    : "Settled";
              return (
                <ListRow
                  key={group.id}
                  leading={
                    <View style={s.iconSquare}>
                      <AntDesign
                        name={typeIcon(group.group_type)}
                        size={18}
                        color={colors.primaryStrong}
                      />
                    </View>
                  }
                  title={group.name}
                  meta={`${(group.group_type || "GROUP").toUpperCase()} · ${group.currency} · ${
                    group.description ||
                    "Shared expenses, balances and repayments."
                  }`}
                  trailing={
                    <>
                      {balance !== 0 ? (
                        <Amount
                          minor={balance}
                          currency={group.currency}
                          tone="auto"
                          sign="always"
                        />
                      ) : null}
                      <Badge
                        tone={
                          balance > 0
                            ? "positive"
                            : balance < 0
                              ? "negative"
                              : "neutral"
                        }
                      >
                        {label}
                      </Badge>
                    </>
                  }
                  onPress={() => router.push(`/groups/${group.id}`)}
                  accessibilityLabel={`${group.name}, ${label}${
                    balance !== 0
                      ? ` ${formatAmount(Math.abs(balance), group.currency)}`
                      : ""
                  }`}
                  testID={`group-row-${group.id}`}
                  last={i === groups.length - 1}
                />
              );
            })}
          </Card>
        ) : (
          <Card>
            <EmptyState
              icon="team"
              title="Create your first group"
              text="Start with a home, a trip or any shared expense. Add members, then record your first expense."
              action={
                <Button
                  label="New group"
                  variant="primary"
                  icon="plus"
                  onPress={open}
                  testID="groups-empty-create"
                />
              }
              testID="groups-empty"
            />
          </Card>
        )}
      </Section>

      <Sheet
        visible={show}
        title="New group"
        description="You can add members after creating."
        onClose={close}
        testID="group"
        footer={
          <FormActions
            error={modalError}
            onCancel={close}
            primary={
              <Button
                label="Create group"
                variant="primary"
                full
                loading={creating}
                disabled={isCreateDisabled}
                onPress={() => void create()}
                testID="group-submit"
              />
            }
          />
        }
      >
        <Input
          label="Group name"
          testID="group-name"
          value={name}
          onChangeText={(v) => {
            setName(v);
            if (modalError) setModalError("");
          }}
          placeholder="Weekend trip, Flat 3B…"
          returnKeyType="next"
          error={nameError}
        />
        <Input
          label="Description"
          optional
          testID="group-description"
          value={description}
          onChangeText={setDescription}
          placeholder="What is this group for?"
          multiline
          numberOfLines={3}
        />
        <Input
          label="Currency"
          testID="group-currency"
          value={currency}
          onChangeText={(v) => {
            setCurrency(v.toUpperCase().slice(0, 3));
            if (modalError) setModalError("");
          }}
          placeholder="NPR"
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={3}
          hint="3-letter code. Example: NPR, USD, EUR."
          error={currencyError}
        />
        <Field label="Group type">
          <ChipRow wrap label="Group type">
            {GROUP_TYPES.map((item) => (
              <Chip
                key={item}
                label={item}
                selected={groupType === item}
                onPress={() => setGroupType(item)}
                testID={`group-type-${item.toLowerCase()}`}
              />
            ))}
          </ChipRow>
        </Field>
        <Input
          label="House rules / Info"
          optional
          testID="group-information"
          value={information}
          onChangeText={setInformation}
          placeholder="House rules, settlement info, etc."
          multiline
          numberOfLines={2}
        />
      </Sheet>
    </Screen>
  );
}

import AntDesign from "@expo/vector-icons/AntDesign";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { apiFetch } from "../src/api";
import {
  Amount,
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorNotice,
  Header,
  Input,
  ListRow,
  Screen,
  Section,
  Stack,
  space,
  useTheme,
} from "../src/ui";

type Results = {
  users?: { id: string; name: string; email?: string }[];
  groups?: { id: string; name: string; description?: string }[];
  expenses?: {
    id: string;
    group_id: string;
    description: string;
    amount: number;
    currency: string;
  }[];
};

export default function Search() {
  const { colors } = useTheme();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Results>();
  const [fieldError, setFieldError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const search = async () => {
    if (query.trim().length < 2) {
      setFieldError("Enter at least two characters.");
      return;
    }
    setFieldError("");
    setBusy(true);
    try {
      setResults(
        await apiFetch<Results>(
          `/api/v1/search?q=${encodeURIComponent(query.trim())}`,
        ),
      );
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Search failed.");
    } finally {
      setBusy(false);
    }
  };
  const users = results?.users ?? [];
  const groups = results?.groups ?? [];
  const expenses = results?.expenses ?? [];
  const nothing =
    results && !users.length && !groups.length && !expenses.length;
  return (
    <Screen>
      <Header
        back
        title="Search"
        description="People, groups, and expenses in one place."
      />
      <Stack row gap={2} align="flex-end">
        <View style={{ flex: 1 }}>
          <Input
            testID="search-input"
            label="Search"
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => void search()}
            placeholder="Name, group, or expense"
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            error={fieldError}
          />
        </View>
        <Button
          testID="search-submit"
          label="Search"
          variant="primary"
          icon="search"
          loading={busy}
          onPress={() => void search()}
          style={fieldError ? { marginBottom: space[5] } : undefined}
        />
      </Stack>
      {error ? (
        <ErrorNotice message={error} retry={() => void search()} />
      ) : null}
      {!results ? (
        <EmptyState
          icon="search"
          title="Start a search"
          text="Search by a person, group, or expense name."
        />
      ) : nothing ? (
        <EmptyState
          icon="search"
          title="No matches"
          text={`Nothing matched “${query.trim()}”. Try another name.`}
        />
      ) : null}
      {users.length ? (
        <Section title="People" meta={`${users.length} found`}>
          <Card flush>
            {users.map((item, i) => (
              <ListRow
                key={item.id}
                leading={<Avatar name={item.name} />}
                title={item.name}
                meta={item.email}
                onPress={() => router.push(`/friends/${item.id}`)}
                last={i === users.length - 1}
              />
            ))}
          </Card>
        </Section>
      ) : null}
      {groups.length ? (
        <Section title="Groups" meta={`${groups.length} found`}>
          <Card flush>
            {groups.map((item, i) => (
              <ListRow
                key={item.id}
                leading={
                  <AntDesign
                    name="team"
                    size={18}
                    color={colors.primaryStrong}
                  />
                }
                title={item.name}
                meta={item.description}
                onPress={() => router.push(`/groups/${item.id}`)}
                last={i === groups.length - 1}
              />
            ))}
          </Card>
        </Section>
      ) : null}
      {expenses.length ? (
        <Section title="Expenses" meta={`${expenses.length} found`}>
          <Card flush>
            {expenses.map((item, i) => (
              <ListRow
                key={item.id}
                leading={
                  <AntDesign
                    name="wallet"
                    size={18}
                    color={colors.primaryStrong}
                  />
                }
                title={item.description}
                trailing={
                  <Amount minor={item.amount} currency={item.currency} />
                }
                onPress={() => router.push(`/expenses/${item.id}`)}
                last={i === expenses.length - 1}
              />
            ))}
          </Card>
        </Section>
      ) : null}
    </Screen>
  );
}

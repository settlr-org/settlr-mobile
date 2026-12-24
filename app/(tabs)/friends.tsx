import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { apiFetch } from "../../src/api";
import { useScreenData } from "../../src/screenData";
import type { Friend, FriendRequest } from "../../src/types";
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorNotice,
  ErrorState,
  Header,
  Input,
  ListRow,
  Screen,
  Section,
  SkeletonRows,
  Stack,
  useToast,
} from "../../src/ui";

type SearchUser = { id: string; name: string; email?: string };

export default function Friends() {
  const toast = useToast();
  const [results, setResults] = useState<SearchUser[]>([]);
  const [query, setQuery] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [error, setError] = useState("");
  const [searching, setSearching] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [acting, setActing] = useState("");
  const {
    data,
    loading,
    error: loadError,
    reload: load,
  } = useScreenData(
    async () => {
      const [f, r] = await Promise.all([
        apiFetch<{ data: Friend[] }>("/api/v1/friends"),
        apiFetch<{ data: FriendRequest[] }>("/api/v1/friends/requests"),
      ]);
      return { friends: f.data, requests: r.data };
    },
    [],
    "Could not load friends.",
  );
  const friends = data?.friends ?? [];
  const requests = data?.requests ?? [];
  // Pull-to-refresh starts clean: an action's error goes too.
  const refresh = () => {
    setError("");
    return load();
  };

  const search = async () => {
    if (query.trim().length < 2) return;
    setSearching(true);
    try {
      const res = await apiFetch<{ data: SearchUser[] }>(
        `/api/v1/users/search?q=${encodeURIComponent(query.trim())}`,
      );
      setResults(res.data);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Search failed.");
    } finally {
      setSearching(false);
    }
  };

  const act = async (path: string, method = "POST") => {
    setActing(path);
    try {
      await apiFetch(path, { method });
      await load();
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed.");
    } finally {
      setActing("");
    }
  };

  const inviteByEmail = async () => {
    if (!inviteEmail.trim()) return;
    setInviting(true);
    try {
      await apiFetch("/api/v1/friends/invite", {
        method: "POST",
        body: JSON.stringify({ email: inviteEmail.trim() }),
      });
      toast({ message: `Invitation sent to ${inviteEmail.trim()}.` });
      setInviteEmail("");
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send invitation.");
    } finally {
      setInviting(false);
    }
  };

  return (
    <Screen onRefresh={refresh}>
      <Header
        back
        title="Friends"
        description="Find people, manage requests, and keep direct ledgers."
      />
      {error ? <ErrorNotice message={error} /> : null}
      {loadError && data ? (
        <ErrorNotice message={loadError} retry={() => void refresh()} />
      ) : null}

      <Section title="Find people" meta="Search by name or email">
        <Stack row gap={2} align="flex-end">
          <View style={{ flex: 1 }}>
            <Input
              testID="friends-search-input"
              label="Name or email"
              value={query}
              onChangeText={setQuery}
              placeholder="Name or email address"
              autoCapitalize="none"
              autoCorrect={false}
              onSubmitEditing={() => void search()}
              returnKeyType="search"
            />
          </View>
          <Button
            testID="friends-search-submit"
            label="Search"
            variant="primary"
            icon="search"
            loading={searching}
            onPress={() => void search()}
          />
        </Stack>
        {results.length ? (
          <Card flush>
            {results.map((u, i) => (
              <ListRow
                key={u.id}
                testID={`friend-result-${u.id}`}
                accessibilityLabel={`Open ${u.name}`}
                leading={<Avatar name={u.name} />}
                title={u.name}
                meta={u.email || "Settlr member"}
                trailing={
                  <Button
                    testID={`friend-add-${u.id}`}
                    label="Add"
                    size="sm"
                    icon="user-add"
                    loading={acting === `/api/v1/friends/${u.id}/request`}
                    onPress={() => void act(`/api/v1/friends/${u.id}/request`)}
                  />
                }
                onPress={() => router.push(`/friends/${u.id}`)}
                last={i === results.length - 1}
              />
            ))}
          </Card>
        ) : null}
      </Section>

      <Section
        title="Requests"
        meta={loading ? undefined : `${requests.length} waiting`}
      >
        <Card flush>
          {loading && !data ? (
            <SkeletonRows count={2} />
          ) : loadError && !data ? (
            <ErrorState message={loadError} retry={() => void refresh()} />
          ) : requests.length ? (
            requests.map((r, i) => (
              <ListRow
                key={r.friendship_id}
                leading={<Avatar name={r.name} tone="warm" />}
                title={r.name}
                meta="Wants to connect"
                trailing={
                  <Stack row gap={2}>
                    <Button
                      label="Accept"
                      accessibilityLabel={`Accept ${r.name}`}
                      size="sm"
                      variant="primary"
                      loading={
                        acting === `/api/v1/friends/${r.from_user}/accept`
                      }
                      onPress={() =>
                        void act(`/api/v1/friends/${r.from_user}/accept`)
                      }
                    />
                    <Button
                      label="Decline"
                      accessibilityLabel={`Decline ${r.name}`}
                      size="sm"
                      loading={
                        acting === `/api/v1/friends/${r.from_user}/reject`
                      }
                      onPress={() =>
                        void act(`/api/v1/friends/${r.from_user}/reject`)
                      }
                    />
                  </Stack>
                }
                last={i === requests.length - 1}
              />
            ))
          ) : (
            <EmptyState
              icon="user-add"
              title="No pending requests"
              text="New requests will appear here."
            />
          )}
        </Card>
      </Section>

      <Section
        title="Your friends"
        meta={loading ? undefined : `${friends.length} connected`}
      >
        <Card flush>
          {loading && !data ? (
            <SkeletonRows count={4} />
          ) : loadError && !data ? (
            <ErrorState message={loadError} retry={() => void refresh()} />
          ) : friends.length ? (
            friends.map((f, i) => (
              <ListRow
                key={f.user_id}
                leading={<Avatar name={f.name} uri={f.avatar_url} />}
                title={f.name}
                meta="Direct expenses and settlements"
                trailing={<Badge tone="positive">Connected</Badge>}
                onPress={() => router.push(`/friends/${f.user_id}`)}
                last={i === friends.length - 1}
              />
            ))
          ) : (
            <EmptyState
              icon="team"
              title="No friends yet"
              text="Search for someone you know and send a friend request."
            />
          )}
        </Card>
      </Section>

      <Section title="Invite by email" meta="Add a friend directly">
        <Card>
          <Stack gap={3}>
            <Input
              testID="friends-invite-email"
              label="Email address"
              value={inviteEmail}
              onChangeText={setInviteEmail}
              placeholder="friend@example.com"
              autoCapitalize="none"
              keyboardType="email-address"
              autoCorrect={false}
              onSubmitEditing={() => void inviteByEmail()}
              returnKeyType="send"
            />
            <Button
              testID="friends-invite-submit"
              label="Send invitation"
              icon="mail"
              loading={inviting}
              onPress={() => void inviteByEmail()}
            />
          </Stack>
        </Card>
      </Section>
    </Screen>
  );
}

import AntDesign from "@expo/vector-icons/AntDesign";
import { router } from "expo-router";
import { useState } from "react";
import { apiFetch } from "../src/api";
import { useScreenData } from "../src/screenData";
import type { Friend, Group } from "../src/types";
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorNotice,
  ErrorState,
  Header,
  LinkText,
  ListRow,
  PickerField,
  Screen,
  Section,
  Sheet,
  SkeletonRows,
  Stack,
  useTheme,
  useToast,
} from "../src/ui";

type Invite = {
  id: string;
  group_id: string;
  group_name: string;
  email: string;
  created_at: string;
};

export default function Invites() {
  const { colors } = useTheme();
  const toast = useToast();
  const [chosenGroup, chooseGroup] = useState("");
  const [chosenFriend, chooseFriend] = useState("");
  const [picker, setPicker] = useState<"group" | "friend" | null>(null);
  const [formError, setFormError] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [acting, setActing] = useState("");
  const [dismissed, setDismissed] = useState<string[]>([]);
  const {
    data,
    loading,
    error: loadError,
    reload: load,
  } = useScreenData(
    async () => {
      const [g, f, i] = await Promise.all([
        apiFetch<{ data: Group[] }>("/api/v1/groups"),
        apiFetch<{ data: Friend[] }>("/api/v1/friends"),
        apiFetch<{ data: Invite[] }>("/api/v1/invites"),
      ]);
      return { groups: g.data, friends: f.data, invites: i.data };
    },
    [],
    "Could not load invitations.",
  );
  const groups = data?.groups ?? [];
  const friends = data?.friends ?? [];
  const received = (data?.invites ?? []).filter(
    (invite) => !dismissed.includes(invite.id),
  );
  // The first group and friend stand in until the user chooses one that exists.
  const groupId =
    (groups.some((group) => group.id === chosenGroup) && chosenGroup) ||
    groups[0]?.id ||
    "";
  const friendId =
    (friends.some((friend) => friend.user_id === chosenFriend) &&
      chosenFriend) ||
    friends[0]?.user_id ||
    "";
  const group = groups.find((item) => item.id === groupId);
  const friend = friends.find((item) => item.user_id === friendId);
  // Retry and pull-to-refresh start clean: an action's error goes too.
  const refresh = () => {
    setError("");
    setFormError("");
    return load();
  };

  const invite = async () => {
    if (!groupId || !friendId) {
      setFormError("Choose a group and a friend.");
      return;
    }
    setFormError("");
    setSending(true);
    try {
      await apiFetch(`/api/v1/groups/${groupId}/invites`, {
        method: "POST",
        body: JSON.stringify({ user_id: friendId }),
      });
      toast({
        message: `Invitation sent to ${friend?.name || "your friend"}.`,
      });
    } catch (cause) {
      setFormError(
        cause instanceof Error ? cause.message : "Could not send invitation.",
      );
    } finally {
      setSending(false);
    }
  };
  const accept = async (inviteId: string) => {
    setError("");
    setActing(inviteId);
    try {
      const result = await apiFetch<{ group_id: string }>(
        `/api/v1/invites/id/${inviteId}/accept`,
        { method: "POST" },
      );
      setDismissed((list) => [...list, inviteId]);
      router.push(`/groups/${result.group_id}`);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not accept invitation.",
      );
    } finally {
      setActing("");
    }
  };
  const decline = async (inviteId: string) => {
    setError("");
    setActing(inviteId);
    try {
      await apiFetch(`/api/v1/invites/id/${inviteId}/decline`, {
        method: "POST",
      });
      setDismissed((list) => [...list, inviteId]);
      toast({ message: "Invitation declined." });
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not decline invitation.",
      );
    } finally {
      setActing("");
    }
  };

  return (
    <Screen onRefresh={refresh}>
      <Header
        back
        title="Invites"
        description="Group invitations, sent and received."
      />
      {error ? <ErrorNotice message={error} /> : null}
      {loadError && data ? (
        <ErrorNotice message={loadError} retry={() => void refresh()} />
      ) : null}

      <Section
        title="Invitations for you"
        meta={loading ? undefined : `${received.length} awaiting your response`}
      >
        <Card flush>
          {loading && !data ? (
            <SkeletonRows count={2} />
          ) : loadError && !data ? (
            <ErrorState message={loadError} retry={() => void refresh()} />
          ) : received.length ? (
            received.map((inv, i) => (
              <ListRow
                key={inv.id}
                leading={
                  <AntDesign
                    name="mail"
                    size={18}
                    color={colors.primaryStrong}
                  />
                }
                title={inv.group_name}
                meta={`Sent to ${inv.email}`}
                trailing={
                  <Stack row gap={2}>
                    <Button
                      label="Accept"
                      size="sm"
                      variant="primary"
                      loading={acting === inv.id}
                      disabled={Boolean(acting) && acting !== inv.id}
                      onPress={() => void accept(inv.id)}
                    />
                    <Button
                      label="Decline"
                      size="sm"
                      disabled={Boolean(acting)}
                      onPress={() => void decline(inv.id)}
                    />
                  </Stack>
                }
                last={i === received.length - 1}
              />
            ))
          ) : (
            <EmptyState
              icon="mail"
              title="No pending invites"
              text="Group invitations sent to your email will appear here."
            />
          )}
        </Card>
      </Section>

      <Section
        title="Invite a friend to a group"
        meta="Accepted friends receive a secure link that expires in seven days"
      >
        <Card>
          {loading && !data ? (
            <SkeletonRows count={2} />
          ) : !groups.length ? (
            <EmptyState
              icon="team"
              title="No groups yet"
              text="Create a group before inviting people."
              action={
                <Button
                  label="Go to groups"
                  onPress={() => router.push("/(tabs)/groups")}
                />
              }
            />
          ) : !friends.length ? (
            <EmptyState
              icon="team"
              title="No friends yet"
              text="Add a friend before sending a group invitation."
              action={
                <Button
                  label="Go to friends"
                  onPress={() => router.push("/(tabs)/friends")}
                />
              }
            />
          ) : (
            <Stack gap={3}>
              <PickerField
                label="Group"
                value={group?.name}
                onPress={() => setPicker("group")}
                testID="invite-group"
              />
              <PickerField
                label="Friend"
                value={friend?.name}
                onPress={() => setPicker("friend")}
                testID="invite-friend"
              />
              {formError ? <ErrorNotice message={formError} /> : null}
              <Button
                label="Send invitation"
                icon="mail"
                variant="primary"
                loading={sending}
                onPress={() => void invite()}
              />
            </Stack>
          )}
        </Card>
      </Section>
      <Stack align="center">
        <LinkText
          label="Go to friends"
          onPress={() => router.push("/(tabs)/friends")}
        />
      </Stack>

      <Sheet
        visible={picker === "group"}
        title="Choose a group"
        onClose={() => setPicker(null)}
        testID="invite-group-sheet"
      >
        <Card flush>
          {groups.map((item, i) => (
            <ListRow
              key={item.id}
              leading={<Avatar name={item.name} uri={item.avatar_url} />}
              title={item.name}
              meta={item.currency}
              selected={item.id === groupId}
              chevron={false}
              onPress={() => {
                chooseGroup(item.id);
                setPicker(null);
              }}
              last={i === groups.length - 1}
            />
          ))}
        </Card>
      </Sheet>
      <Sheet
        visible={picker === "friend"}
        title="Choose a friend"
        onClose={() => setPicker(null)}
        testID="invite-friend-sheet"
      >
        <Card flush>
          {friends.map((item, i) => (
            <ListRow
              key={item.user_id}
              leading={<Avatar name={item.name} uri={item.avatar_url} />}
              title={item.name}
              selected={item.user_id === friendId}
              chevron={false}
              onPress={() => {
                chooseFriend(item.user_id);
                setPicker(null);
              }}
              last={i === friends.length - 1}
            />
          ))}
        </Card>
      </Sheet>
    </Screen>
  );
}

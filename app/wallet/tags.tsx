import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  Button,
  Card,
  ConfirmAction,
  EmptyState,
  ErrorNotice,
  ErrorState,
  Header,
  IconButton,
  Input,
  ListRow,
  Screen,
  Section,
  SkeletonRows,
  Stack,
  useToast,
} from "../../src/ui";
import { PALETTE, Tag, errorText, walletWrite } from "../../src/wallet";
import { useWalletRefs } from "../../src/wallet/data";
import { ColorDot, ColourPicker } from "../../src/wallet/ui";

export default function Tags() {
  const toast = useToast();
  const { refs, error: refsError, reload } = useWalletRefs();
  const [name, setName] = useState("");
  const [color, setColor] = useState(PALETTE[1]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [nameError, setNameError] = useState("");

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const create = async () => {
    if (busy) return;
    if (!name.trim()) {
      setNameError("Enter a tag name.");
      return;
    }
    setBusy(true);
    setError("");
    setNameError("");
    try {
      await walletWrite<Tag>("/api/v1/tags", "POST", {
        name: name.trim(),
        color,
        icon: "tag",
      });
      setName("");
      toast({ message: "Tag added." });
      await reload();
    } catch (cause) {
      setError(errorText(cause, "Could not create the tag."));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (tag: Tag) => {
    setBusy(true);
    setError("");
    try {
      await walletWrite(`/api/v1/tags/${tag.id}`, "DELETE");
      await reload();
    } catch (cause) {
      setError(errorText(cause, "Could not delete the tag."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      onRefresh={async () => {
        await reload();
      }}
    >
      <Header
        back
        eyebrow="WALLET"
        title="Tags"
        description="Label transactions across categories, like “Holiday” or “Work”."
      />
      {refsError && refs ? (
        <ErrorNotice message={refsError} retry={() => void reload()} />
      ) : null}
      {error ? <ErrorNotice message={error} /> : null}
      <Section title="New tag">
        <Card>
          <Stack gap={4}>
            <Input
              label="Name"
              testID="tag-name"
              value={name}
              onChangeText={(v) => {
                setName(v);
                if (nameError) setNameError("");
              }}
              placeholder="Holiday"
              maxLength={40}
              onSubmitEditing={() => void create()}
              returnKeyType="done"
              error={nameError}
            />
            <ColourPicker options={PALETTE} value={color} onChange={setColor} />
            <Button
              label={busy ? "Saving…" : "Add tag"}
              variant="primary"
              loading={busy}
              disabled={busy || !name.trim()}
              onPress={() => void create()}
              testID="tag-submit"
            />
          </Stack>
        </Card>
      </Section>
      <Section title="Your tags">
        {refsError && !refs ? (
          <ErrorState message={refsError} retry={() => void reload()} />
        ) : (
          <Card flush>
            {!refs && !refsError ? <SkeletonRows count={3} /> : null}
            {refs && !refs.tags.length ? (
              <EmptyState
                icon="tags"
                title="No tags yet"
                text="Tags are optional; categories already group your spending."
              />
            ) : null}
            {refs?.tags.map((tag, i) => (
              <ListRow
                key={tag.id}
                leading={<ColorDot color={tag.color} />}
                title={tag.name}
                trailing={
                  <ConfirmAction
                    title="Delete tag?"
                    description={`“${tag.name}” is removed from every transaction that uses it.`}
                    label="Delete tag"
                    danger
                    onConfirm={() => remove(tag)}
                  >
                    {(open) => (
                      <IconButton
                        label={`Delete ${tag.name}`}
                        icon="delete"
                        tone="danger"
                        onPress={open}
                        testID={`tag-delete-${tag.id}`}
                      />
                    )}
                  </ConfirmAction>
                }
                testID={`tag-${tag.id}`}
                last={i === refs.tags.length - 1}
              />
            ))}
          </Card>
        )}
      </Section>
    </Screen>
  );
}

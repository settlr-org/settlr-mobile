import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import AntDesign from "@expo/vector-icons/AntDesign";
import { colors } from "../../src/theme";
import {
  Button,
  Card,
  ConfirmAction,
  Empty,
  ErrorNotice,
  Field,
  Loading,
  PageTitle,
  Screen,
} from "../../src/ui-legacy";
import { PALETTE, Tag, errorText, walletWrite } from "../../src/wallet";
import { Label, useWalletRefs } from "../../src/wallet-ui-legacy";

export default function Tags() {
  const { refs, error: refsError, reload } = useWalletRefs();
  const [name, setName] = useState("");
  const [color, setColor] = useState(PALETTE[1]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const create = async () => {
    if (busy) return;
    if (!name.trim()) {
      setError("Enter a tag name.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await walletWrite<Tag>("/api/v1/tags", "POST", {
        name: name.trim(),
        color,
        icon: "tag",
      });
      setName("");
      await reload();
    } catch (cause) {
      setError(errorText(cause, "Could not create the tag."));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (tag: Tag) => {
    setBusy(true);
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
    <Screen>
      <PageTitle
        back
        eyebrow="WALLET"
        title="Tags"
        description="Label transactions across categories, like “Holiday” or “Work”."
      />
      {refsError ? (
        <ErrorNotice message={refsError} retry={() => void reload()} />
      ) : null}
      <Card>
        <Field
          label="New tag"
          testID="tag-name"
          value={name}
          onChangeText={setName}
          placeholder="Holiday"
          maxLength={40}
          onSubmitEditing={() => void create()}
          returnKeyType="done"
        />
        <Label>Colour</Label>
        <View style={s.swatches}>
          {PALETTE.map((value) => (
            <Pressable
              key={value}
              onPress={() => setColor(value)}
              accessibilityRole="button"
              accessibilityLabel={`Colour ${value}`}
              accessibilityState={{ selected: color === value }}
              style={[
                s.swatch,
                { backgroundColor: value },
                color === value && s.swatchActive,
              ]}
            >
              {color === value ? (
                <AntDesign name="check" size={14} color={colors.white} />
              ) : null}
            </Pressable>
          ))}
        </View>
        {error ? <ErrorNotice message={error} /> : null}
        <Button
          label={busy ? "Saving…" : "Add tag"}
          disabled={busy || !name.trim()}
          onPress={() => void create()}
          testID="tag-submit"
        />
      </Card>
      <Card>
        {!refs && !refsError ? <Loading /> : null}
        {refs && !refs.tags.length ? (
          <Empty
            icon="tags"
            title="No tags yet"
            text="Tags are optional; categories already group your spending."
          />
        ) : null}
        {refs?.tags.map((tag) => (
          <View key={tag.id} style={s.row}>
            <View
              style={[s.dot, { backgroundColor: tag.color || colors.teal }]}
            />
            <Text style={s.name}>{tag.name}</Text>
            <ConfirmAction
              title="Delete tag?"
              description={`“${tag.name}” is removed from every transaction that uses it.`}
              label="Delete tag"
              danger
              onConfirm={() => remove(tag)}
            >
              {(open) => (
                <Pressable
                  onPress={open}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityLabel={`Delete ${tag.name}`}
                  hitSlop={8}
                  style={s.delete}
                >
                  <AntDesign name="delete" size={16} color={colors.coral} />
                </Pressable>
              )}
            </ConfirmAction>
          </View>
        ))}
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  swatches: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  swatch: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  swatchActive: { borderWidth: 2, borderColor: colors.ink },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 48,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  name: { flex: 1, fontSize: 13, fontWeight: "700", color: colors.ink },
  delete: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
});

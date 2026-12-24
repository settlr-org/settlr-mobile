import { router, useFocusEffect } from "expo-router";
import { useCallback } from "react";
import {
  Card,
  EmptyState,
  ErrorNotice,
  ErrorState,
  Header,
  Screen,
  SkeletonRows,
  Stack,
} from "../../src/ui";
import { useWalletRefs } from "../../src/wallet/data";
import { AccountTile } from "../../src/wallet/ui";

export default function ArchivedAccounts() {
  const { refs, error, reload } = useWalletRefs();
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );
  const archived = (refs?.accounts ?? []).filter((a) => a.archived);
  return (
    <Screen
      onRefresh={async () => {
        await reload();
      }}
    >
      <Header
        back
        eyebrow="WALLET"
        title="Archived accounts"
        description="Closed accounts that still hold their history."
      />
      {error && refs ? (
        <ErrorNotice message={error} retry={() => void reload()} />
      ) : null}
      {error && !refs ? (
        <ErrorState message={error} retry={() => void reload()} />
      ) : null}
      {!refs && !error ? (
        <Card flush>
          <SkeletonRows count={3} />
        </Card>
      ) : null}
      {refs && !archived.length ? (
        <Card>
          <EmptyState icon="inbox" title="Nothing archived" />
        </Card>
      ) : null}
      <Stack gap={3}>
        {archived.map((account) => (
          <AccountTile
            key={account.id}
            account={account}
            wide
            hidden={refs?.settings.hide_balance}
            onPress={() => router.push(`/wallet/account/${account.id}`)}
          />
        ))}
      </Stack>
    </Screen>
  );
}

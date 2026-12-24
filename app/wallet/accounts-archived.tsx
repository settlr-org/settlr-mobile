import { router, useFocusEffect } from "expo-router";
import { useCallback } from "react";
import {
  Card,
  Empty,
  ErrorNotice,
  Loading,
  PageTitle,
  Screen,
} from "../../src/ui-legacy";
import { AccountTile, useWalletRefs } from "../../src/wallet-ui-legacy";

export default function ArchivedAccounts() {
  const { refs, error, reload } = useWalletRefs();
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );
  const archived = (refs?.accounts ?? []).filter((a) => a.archived);
  return (
    <Screen>
      <PageTitle
        back
        eyebrow="WALLET"
        title="Archived accounts"
        description="Closed accounts that still hold their history."
      />
      {error ? (
        <ErrorNotice message={error} retry={() => void reload()} />
      ) : null}
      <Card>
        {!refs && !error ? <Loading /> : null}
        {refs && !archived.length ? (
          <Empty icon="inbox" title="Nothing archived" />
        ) : null}
        {archived.map((account) => (
          <AccountTile
            key={account.id}
            account={account}
            hidden={refs?.settings.hide_balance}
            onPress={() => router.push(`/wallet/account/${account.id}`)}
          />
        ))}
      </Card>
    </Screen>
  );
}

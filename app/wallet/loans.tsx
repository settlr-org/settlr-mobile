import { router } from "expo-router";
import { useState } from "react";
import { apiFetch } from "../../src/api";
import { useScreenData } from "../../src/screenData";
import {
  Amount,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorNotice,
  ErrorState,
  Header,
  Screen,
  SkeletonRows,
  Stack,
  Stat,
  Switch,
} from "../../src/ui";
import { LoanList, formatMoney, loanProgress } from "../../src/wallet";
import { useWalletRefs } from "../../src/wallet/data";
import { ColorDot, ProgressRow } from "../../src/wallet/ui";

export default function Loans() {
  const { refs } = useWalletRefs();
  const [includePaidOff, setIncludePaidOff] = useState(false);
  const {
    data: list,
    loading,
    error,
    reload: load,
  } = useScreenData(
    () =>
      apiFetch<LoanList>(
        `/api/v1/loans${includePaidOff ? "?include_paid_off=true" : ""}`,
      ),
    [includePaidOff],
    "Could not load loans.",
  );

  const hidden = refs?.settings.hide_balance;
  return (
    <Screen onRefresh={load}>
      <Header
        back
        eyebrow="WALLET"
        title="Loans"
        description="Money you lent or borrowed outside your groups."
        action={
          <Button
            label="New"
            icon="plus"
            size="sm"
            variant="primary"
            onPress={() => router.push("/wallet/loan-edit")}
            testID="loan-new"
          />
        }
      />
      {error && list ? (
        <ErrorNotice message={error} retry={() => void load()} />
      ) : null}
      {list ? (
        <Card>
          <Stack row gap={4}>
            <Stat
              label="Owed to you"
              style={{ flex: 1 }}
              value={
                <Amount
                  minor={list.lend_remaining}
                  currency={list.currency}
                  tone="in"
                  size="title"
                  hidden={hidden}
                />
              }
            />
            <Stat
              label="You owe"
              style={{ flex: 1 }}
              value={
                <Amount
                  minor={list.borrow_remaining}
                  currency={list.currency}
                  tone={list.borrow_remaining > 0 ? "out" : "neutral"}
                  size="title"
                  hidden={hidden}
                />
              }
            />
          </Stack>
        </Card>
      ) : null}
      <Switch
        label="Show paid off"
        value={includePaidOff}
        onChange={setIncludePaidOff}
        testID="loans-paid-off"
      />
      {error && !list ? (
        <ErrorState message={error} retry={() => void load()} />
      ) : (
        <Card flush>
          {loading ? <SkeletonRows count={3} /> : null}
          {list && !list.data.length ? (
            <EmptyState
              icon="swap"
              title="No loans"
              text="Track money lent to a cousin or borrowed from a friend outside Settlr."
              action={
                <Button
                  label="New loan"
                  variant="primary"
                  onPress={() => router.push("/wallet/loan-edit")}
                />
              }
            />
          ) : null}
          {list?.data.map((loan, i) => {
            const progress = loanProgress(loan);
            return (
              <ProgressRow
                key={loan.id}
                leading={<ColorDot color={loan.color} />}
                title={loan.name}
                meta={`${loan.type === "LEND" ? "You lent" : "You borrowed"} ${formatMoney(loan.total, loan.currency, { hidden })}${loan.paid_off ? " · Paid off" : ""}`}
                trailing={
                  loan.paid_off ? (
                    <Badge tone="positive">Settled</Badge>
                  ) : (
                    <Stack gap={1} align="flex-end">
                      <Amount
                        minor={loan.remaining}
                        currency={loan.currency}
                        tone={loan.type === "BORROW" ? "out" : "neutral"}
                        hidden={hidden}
                      />
                      <Badge>Left</Badge>
                    </Stack>
                  )
                }
                value={progress.width}
                max={100}
                onPress={() => router.push(`/wallet/loan/${loan.id}`)}
                accessibilityLabel={`${loan.name}, ${progress.percent}% repaid`}
                testID={`loan-${loan.id}`}
                last={i === list.data.length - 1}
              />
            );
          })}
        </Card>
      )}
    </Screen>
  );
}

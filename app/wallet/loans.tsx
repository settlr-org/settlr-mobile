import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { apiFetch } from "../../src/api";
import { colors } from "../../src/theme";
import {
  Button,
  Card,
  Empty,
  ErrorNotice,
  Loading,
  PageTitle,
  Screen,
} from "../../src/ui-legacy";
import {
  Loan,
  LoanList,
  errorText,
  formatMoney,
  loanProgress,
} from "../../src/wallet";
import { Progress, Stat, useWalletRefs } from "../../src/wallet-ui-legacy";

export default function Loans() {
  const { refs } = useWalletRefs();
  const [list, setList] = useState<LoanList>();
  const [includePaidOff, setIncludePaidOff] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      setList(
        await apiFetch<LoanList>(
          `/api/v1/loans${includePaidOff ? "?include_paid_off=true" : ""}`,
        ),
      );
    } catch (cause) {
      setError(errorText(cause, "Could not load loans."));
    }
  }, [includePaidOff]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const hidden = refs?.settings.hide_balance;
  return (
    <Screen>
      <PageTitle
        back
        eyebrow="WALLET"
        title="Loans"
        description="Money you lent or borrowed outside your groups."
        action={
          <Button
            label="New"
            icon="plus"
            onPress={() => router.push("/wallet/loan-edit")}
            testID="loan-new"
          />
        }
      />
      {error ? <ErrorNotice message={error} retry={() => void load()} /> : null}
      {list ? (
        <View style={s.stats}>
          <Stat
            label="Owed to you"
            value={formatMoney(list.lend_remaining, list.currency, { hidden })}
            tone="teal"
          />
          <Stat
            label="You owe"
            value={formatMoney(list.borrow_remaining, list.currency, {
              hidden,
            })}
            tone={list.borrow_remaining > 0 ? "coral" : "ink"}
          />
        </View>
      ) : null}
      <View style={s.switchRow}>
        <Text style={s.switchLabel}>Show paid off</Text>
        <Switch
          value={includePaidOff}
          onValueChange={setIncludePaidOff}
          trackColor={{ true: colors.teal, false: colors.line }}
          testID="loans-paid-off"
        />
      </View>
      <Card>
        {!list && !error ? <Loading /> : null}
        {list && !list.data.length ? (
          <Empty
            icon="swap"
            title="No loans"
            text="Track money lent to a cousin or borrowed from a friend outside Settlr."
          />
        ) : null}
        {list?.data.map((loan) => (
          <LoanRow
            key={loan.id}
            loan={loan}
            hidden={hidden}
            onPress={() => router.push(`/wallet/loan/${loan.id}`)}
          />
        ))}
      </Card>
    </Screen>
  );
}

function LoanRow({
  loan,
  hidden,
  onPress,
}: {
  loan: Loan;
  hidden?: boolean;
  onPress: () => void;
}) {
  const progress = loanProgress(loan);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${loan.name}, ${progress.percent}% repaid`}
      style={s.row}
      testID={`loan-${loan.id}`}
    >
      <View style={s.rowHead}>
        <View style={[s.dot, { backgroundColor: loan.color || colors.teal }]} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={s.title} numberOfLines={1}>
            {loan.name}
          </Text>
          <Text style={s.meta}>
            {loan.type === "LEND" ? "You lent" : "You borrowed"}{" "}
            {formatMoney(loan.total, loan.currency, { hidden })}
            {loan.paid_off ? " · Paid off" : ""}
          </Text>
        </View>
        <Text
          style={[
            s.amount,
            loan.type === "BORROW" && !loan.paid_off && { color: colors.coral },
          ]}
        >
          {loan.paid_off
            ? "Settled"
            : `${formatMoney(loan.remaining, loan.currency, { hidden })} left`}
        </Text>
      </View>
      <Progress
        percent={progress.width}
        tone={loan.paid_off ? "teal" : loan.type === "BORROW" ? "gold" : "teal"}
      />
    </Pressable>
  );
}

const s = StyleSheet.create({
  stats: { flexDirection: "row", gap: 8 },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 4,
  },
  switchLabel: { fontSize: 12, fontWeight: "700", color: colors.ink },
  row: {
    gap: 6,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  rowHead: { flexDirection: "row", alignItems: "center", gap: 10 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  title: { fontSize: 13, fontWeight: "700", color: colors.ink },
  meta: { fontSize: 11, color: colors.muted, marginTop: 2 },
  amount: { fontSize: 12, fontWeight: "800", color: colors.ink },
});

import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { apiFetch } from "../../src/api";
import { colors } from "../../src/theme";
import {
  Card,
  Empty,
  ErrorNotice,
  Loading,
  PageTitle,
  Screen,
} from "../../src/ui-legacy";
import {
  Report,
  TrendBucket,
  buildLedgerQuery,
  errorText,
  formatMoney,
  missingRatesText,
} from "../../src/wallet";
import {
  PeriodBar,
  Progress,
  Section,
  Segment,
  Stat,
  usePeriod,
  useWalletRefs,
} from "../../src/wallet-ui-legacy";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export default function Reports() {
  const { refs } = useWalletRefs();
  const { period, previous, next } = usePeriod(
    refs?.settings.month_start_day ?? 1,
  );
  const [breakdown, setBreakdown] = useState<"expense" | "income">("expense");
  const [report, setReport] = useState<Report>();
  const [trend, setTrend] = useState<TrendBucket[]>();
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const query = buildLedgerQuery({ period });
      const [r, t] = await Promise.all([
        apiFetch<Report>(`/api/v1/reports${query}&breakdown=${breakdown}`),
        apiFetch<{ buckets: TrendBucket[] }>(
          `/api/v1/reports/trend${query}&bucket=week`,
        ),
      ]);
      setReport(r);
      setTrend(t.buckets ?? []);
    } catch (cause) {
      setError(errorText(cause, "Could not load the report."));
    }
  }, [period, breakdown]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const hideIncome = refs?.settings.hide_income;
  const rows = report?.by_category ?? [];
  const top = rows.reduce((max, r) => Math.max(max, r.amount), 0);
  const peak = (trend ?? []).reduce(
    (max, b) => Math.max(max, b.income, b.expense),
    0,
  );

  return (
    <Screen>
      <PageTitle
        back
        eyebrow="WALLET"
        title="Reports"
        description="Where the money went this month."
      />
      {error ? <ErrorNotice message={error} retry={() => void load()} /> : null}
      <PeriodBar period={period} onPrevious={previous} onNext={next} />
      {!report && !error ? <Loading /> : null}
      {report ? (
        <>
          <View style={s.stats}>
            <Stat
              label="Income"
              value={formatMoney(report.income, report.currency, {
                sign: "+",
                hidden: hideIncome,
              })}
              tone="teal"
            />
            <Stat
              label="Spent"
              value={formatMoney(report.expense, report.currency, {
                sign: "-",
              })}
              tone={report.expense > report.income ? "coral" : "ink"}
            />
          </View>
          <View style={s.stats}>
            <Stat
              label="Net"
              value={formatMoney(report.net, report.currency, {
                sign: "always",
                hidden: hideIncome,
              })}
              tone={report.net < 0 ? "coral" : "teal"}
              hint={`${report.count} ${report.count === 1 ? "entry" : "entries"}${
                report.transfers_in || report.transfers_out
                  ? ` · transfers ${formatMoney(report.transfers_in, report.currency)} in, ${formatMoney(report.transfers_out, report.currency)} out`
                  : ""
              }`}
            />
          </View>
          {report.missing_rates?.length ? (
            <Text style={s.warning}>
              No exchange rate for {missingRatesText(report.missing_rates)};
              those amounts are left out.
            </Text>
          ) : null}
          <Card>
            <Section title="By category">
              <Segment
                options={[
                  { value: "expense", label: "Spending" },
                  { value: "income", label: "Income" },
                ]}
                value={breakdown}
                onChange={setBreakdown}
                testID="report-breakdown"
              />
              {!rows.length ? (
                <Empty
                  icon="pie-chart"
                  title="Nothing to show"
                  text="No entries in this period."
                />
              ) : null}
              {rows.map((row) => (
                <View key={row.category_id ?? "none"} style={s.catRow}>
                  <View style={s.catHead}>
                    <View
                      style={[
                        s.dot,
                        { backgroundColor: row.color || colors.muted },
                      ]}
                    />
                    <Text style={s.catName} numberOfLines={1}>
                      {row.name || "Uncategorised"}
                    </Text>
                    <Text style={s.catPercent}>{Math.round(row.percent)}%</Text>
                    <Text style={s.catAmount}>
                      {formatMoney(row.amount, report.currency)}
                    </Text>
                  </View>
                  <Progress
                    percent={top ? (row.amount / top) * 100 : 0}
                    tone={breakdown === "income" ? "teal" : "gold"}
                  />
                  <Text style={s.catMeta}>
                    {row.count} {row.count === 1 ? "entry" : "entries"}
                  </Text>
                </View>
              ))}
            </Section>
          </Card>
          {trend && trend.length ? (
            <Card>
              <Section title="Week by week">
                {trend.map((bucket) => {
                  const start = new Date(bucket.start);
                  const label = `${start.getDate()} ${MONTHS[start.getMonth()]}`;
                  return (
                    <View key={bucket.start} style={s.bucket}>
                      <Text style={s.bucketLabel}>{label}</Text>
                      <View style={{ flex: 1, gap: 4 }}>
                        <View style={s.barRow}>
                          <View
                            style={[
                              s.bar,
                              {
                                width: `${peak ? (bucket.income / peak) * 100 : 0}%`,
                                backgroundColor: colors.teal,
                              },
                            ]}
                          />
                          <Text style={s.barText}>
                            {formatMoney(bucket.income, report.currency, {
                              sign: "+",
                              hidden: hideIncome,
                            })}
                          </Text>
                        </View>
                        <View style={s.barRow}>
                          <View
                            style={[
                              s.bar,
                              {
                                width: `${peak ? (bucket.expense / peak) * 100 : 0}%`,
                                backgroundColor: colors.coral,
                              },
                            ]}
                          />
                          <Text style={s.barText}>
                            {formatMoney(bucket.expense, report.currency, {
                              sign: "-",
                            })}
                          </Text>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </Section>
            </Card>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  stats: { flexDirection: "row", gap: 8 },
  warning: {
    color: colors.ink,
    fontSize: 11,
    backgroundColor: colors.goldSoft,
    padding: 10,
    borderRadius: 10,
  },
  catRow: {
    gap: 5,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  catHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  catName: { flex: 1, fontSize: 13, fontWeight: "700", color: colors.ink },
  catPercent: { fontSize: 11, color: colors.muted, fontWeight: "700" },
  catAmount: { fontSize: 13, fontWeight: "800", color: colors.ink },
  catMeta: { fontSize: 11, color: colors.muted },
  bucket: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    paddingVertical: 6,
  },
  bucketLabel: {
    width: 48,
    fontSize: 11,
    fontWeight: "700",
    color: colors.muted,
  },
  barRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  bar: { height: 8, borderRadius: 4, minWidth: 2 },
  barText: { fontSize: 10, color: colors.muted },
});

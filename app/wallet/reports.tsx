import { useState } from "react";
import { Text, View } from "react-native";
import { apiFetch } from "../../src/api";
import { useScreenData } from "../../src/screenData";
import {
  Amount,
  Card,
  EmptyState,
  ErrorNotice,
  ErrorState,
  Header,
  Screen,
  Section,
  Segmented,
  Skeleton,
  SkeletonRows,
  Stack,
  Stat,
  createStyles,
  space,
  type,
} from "../../src/ui";
import {
  Report,
  TrendBucket,
  buildLedgerQuery,
  formatMoney,
  missingRatesText,
} from "../../src/wallet";
import { usePeriod, useWalletRefs } from "../../src/wallet/data";
import {
  Bar,
  ColorDot,
  Help,
  PeriodBar,
  WarningNotice,
} from "../../src/wallet/ui";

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

const useStyles = createStyles((c) => ({
  catRow: {
    gap: space[1],
    paddingHorizontal: space[4],
    paddingVertical: space[3],
  },
  catHead: { flexDirection: "row", alignItems: "center", gap: space[2] },
  catName: { flex: 1, ...type.body, fontWeight: "600", color: c.ink },
  catPercent: { ...type.meta, color: c.muted },
  divider: { height: 1, backgroundColor: c.divider, marginLeft: space[4] },
  bucket: {
    flexDirection: "row",
    gap: space[3],
    alignItems: "center",
    paddingHorizontal: space[4],
    paddingVertical: space[2],
  },
  bucketLabel: { width: 48, ...type.caption, color: c.muted },
  barRow: { flexDirection: "row", alignItems: "center", gap: space[2] },
  barText: { ...type.caption, color: c.muted, width: 96, textAlign: "right" },
}));

export default function Reports() {
  const s = useStyles();
  const { refs } = useWalletRefs();
  const { period, previous, next } = usePeriod(
    refs?.settings.month_start_day ?? 1,
  );
  const [breakdown, setBreakdown] = useState<"expense" | "income">("expense");
  const {
    data,
    loading,
    error,
    reload: load,
  } = useScreenData(
    async () => {
      const query = buildLedgerQuery({ period });
      const [report, trend] = await Promise.all([
        apiFetch<Report>(`/api/v1/reports${query}&breakdown=${breakdown}`),
        apiFetch<{ buckets: TrendBucket[] }>(
          `/api/v1/reports/trend${query}&bucket=week`,
        ),
      ]);
      return { report, trend: trend.buckets ?? [] };
    },
    [period, breakdown],
    "Could not load the report.",
  );

  const hideIncome = refs?.settings.hide_income;
  const report = data?.report;
  const trend = data?.trend;
  const rows = report?.by_category ?? [];
  const top = rows.reduce((max, r) => Math.max(max, r.amount), 0);
  const peak = (trend ?? []).reduce(
    (max, b) => Math.max(max, b.income, b.expense),
    0,
  );

  return (
    <Screen onRefresh={load}>
      <Header
        back
        eyebrow="WALLET"
        title="Reports"
        description="Where the money went this month."
      />
      {error && data ? (
        <ErrorNotice message={error} retry={() => void load()} />
      ) : null}
      <PeriodBar period={period} onPrevious={previous} onNext={next} />
      {error && !data ? (
        <ErrorState message={error} retry={() => void load()} />
      ) : null}
      {loading ? (
        <>
          <Card>
            <Stack row gap={4}>
              <Skeleton width="45%" height={28} />
              <Skeleton width="45%" height={28} />
            </Stack>
          </Card>
          <Card flush>
            <SkeletonRows count={4} />
          </Card>
        </>
      ) : null}
      {report ? (
        <>
          <Card>
            <Stack gap={4}>
              <Stack row gap={4}>
                <Stat
                  label="Income"
                  style={{ flex: 1 }}
                  value={
                    <Amount
                      minor={report.income}
                      currency={report.currency}
                      sign="always"
                      tone="in"
                      size="title"
                      hidden={hideIncome}
                    />
                  }
                />
                <Stat
                  label="Spent"
                  style={{ flex: 1 }}
                  value={
                    <Amount
                      minor={-Math.abs(report.expense)}
                      currency={report.currency}
                      sign="auto"
                      tone={report.expense > report.income ? "out" : "neutral"}
                      size="title"
                    />
                  }
                />
              </Stack>
              <Stat
                label="Net"
                value={
                  <Amount
                    minor={report.net}
                    currency={report.currency}
                    sign="always"
                    tone="auto"
                    size="title"
                    hidden={hideIncome}
                  />
                }
                hint={`${report.count} ${report.count === 1 ? "entry" : "entries"}${
                  report.transfers_in || report.transfers_out
                    ? ` · transfers ${formatMoney(report.transfers_in, report.currency)} in, ${formatMoney(report.transfers_out, report.currency)} out`
                    : ""
                }`}
              />
            </Stack>
          </Card>
          {report.missing_rates?.length ? (
            <WarningNotice>
              {`No exchange rate for ${missingRatesText(report.missing_rates)}; those amounts are left out.`}
            </WarningNotice>
          ) : null}
          <Section
            title="By category"
            action={
              <View style={{ width: 180 }}>
                <Segmented
                  options={[
                    {
                      value: "expense",
                      label: "Spending",
                      testID: "report-breakdown-expense",
                    },
                    {
                      value: "income",
                      label: "Income",
                      testID: "report-breakdown-income",
                    },
                  ]}
                  value={breakdown}
                  onChange={setBreakdown}
                  label="Breakdown"
                  testID="report-breakdown"
                />
              </View>
            }
          >
            <Card flush>
              {!rows.length ? (
                <EmptyState
                  icon="pie-chart"
                  title="Nothing to show"
                  text="No entries in this period."
                />
              ) : null}
              {rows.map((row, i) => (
                <View key={row.category_id ?? "none"}>
                  <View
                    style={s.catRow}
                    accessible
                    accessibilityLabel={`${row.name || "Uncategorised"}, ${Math.round(row.percent)}%, ${formatMoney(row.amount, report.currency)}`}
                  >
                    <View style={s.catHead}>
                      <ColorDot color={row.color} />
                      <Text style={s.catName} numberOfLines={1}>
                        {row.name || "Uncategorised"}
                      </Text>
                      <Text style={s.catPercent}>
                        {Math.round(row.percent)}%
                      </Text>
                      <Amount minor={row.amount} currency={report.currency} />
                    </View>
                    <Bar
                      ratio={top ? row.amount / top : 0}
                      tone={breakdown === "income" ? "primary" : "accent"}
                    />
                    <Help>
                      {`${row.count} ${row.count === 1 ? "entry" : "entries"}`}
                    </Help>
                  </View>
                  {i < rows.length - 1 ? <View style={s.divider} /> : null}
                </View>
              ))}
            </Card>
          </Section>
          {trend && trend.length ? (
            <Section title="Week by week">
              <Card flush>
                {trend.map((bucket, i) => {
                  const start = new Date(bucket.start);
                  const label = `${start.getDate()} ${MONTHS[start.getMonth()]}`;
                  return (
                    <View key={bucket.start}>
                      <View
                        style={s.bucket}
                        accessible
                        accessibilityLabel={`Week of ${label}: income ${formatMoney(bucket.income, report.currency, { hidden: hideIncome })}, spent ${formatMoney(bucket.expense, report.currency)}`}
                      >
                        <Text style={s.bucketLabel}>{label}</Text>
                        <View style={{ flex: 1, gap: space[1] }}>
                          <View style={s.barRow}>
                            <Bar ratio={peak ? bucket.income / peak : 0} />
                            <Text style={s.barText} numberOfLines={1}>
                              {formatMoney(bucket.income, report.currency, {
                                sign: "+",
                                hidden: hideIncome,
                              })}
                            </Text>
                          </View>
                          <View style={s.barRow}>
                            <Bar
                              ratio={peak ? bucket.expense / peak : 0}
                              tone="accent"
                            />
                            <Text style={s.barText} numberOfLines={1}>
                              {formatMoney(bucket.expense, report.currency, {
                                sign: "-",
                              })}
                            </Text>
                          </View>
                        </View>
                      </View>
                      {i < trend.length - 1 ? <View style={s.divider} /> : null}
                    </View>
                  );
                })}
              </Card>
            </Section>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

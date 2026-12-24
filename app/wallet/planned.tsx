import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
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
  LinkText,
  ListRow,
  Screen,
  Section,
  SkeletonRows,
  useToast,
} from "../../src/ui";
import {
  Overview,
  PayResult,
  PlannedPayment,
  buildLedgerQuery,
  cadenceLabel,
  dueLabel,
  errorText,
  walletWrite,
} from "../../src/wallet";
import {
  byId,
  labelType,
  plannedSign,
  usePeriod,
  useWalletRefs,
} from "../../src/wallet/data";
import { PlannedRow } from "../../src/wallet/ui";

export default function Planned() {
  const toast = useToast();
  const { refs, error: refsError, reload } = useWalletRefs();
  const { period } = usePeriod(refs?.settings.month_start_day ?? 1);
  const {
    data,
    loading,
    error,
    reload: load,
  } = useScreenData(
    async () => {
      const [p, o] = await Promise.all([
        apiFetch<{ data: PlannedPayment[] }>("/api/v1/planned"),
        apiFetch<Overview>(`/api/v1/overview${buildLedgerQuery({ period })}`),
      ]);
      return { plans: p.data, overview: o };
    },
    [period],
    "Could not load planned payments.",
  );
  const [actionError, setActionError] = useState("");
  const [busyId, setBusyId] = useState("");

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const act = async (id: string, action: "pay" | "skip", title: string) => {
    setBusyId(id);
    setActionError("");
    try {
      await walletWrite<PayResult>(
        `/api/v1/transactions/${id}/${action}`,
        "POST",
        action === "pay" ? {} : undefined,
      );
      toast({
        message: action === "pay" ? `Paid “${title}”.` : `Skipped “${title}”.`,
      });
      await load();
    } catch (cause) {
      setActionError(errorText(cause, `Could not ${action} “${title}”.`));
    } finally {
      setBusyId("");
    }
  };

  const skipOverdue = async () => {
    setBusyId("all");
    setActionError("");
    try {
      const { skipped } = await walletWrite<{ skipped: number }>(
        "/api/v1/transactions/skip-overdue",
        "POST",
      );
      toast({
        message: `Skipped ${skipped} overdue ${skipped === 1 ? "payment" : "payments"}.`,
      });
      await load();
    } catch (cause) {
      setActionError(errorText(cause, "Could not skip overdue payments."));
    } finally {
      setBusyId("");
    }
  };

  const accounts = useMemo(() => byId(refs?.accounts ?? []), [refs]);
  const hidden = refs?.settings.hide_balance;
  const plans = data?.plans;
  const overdue = data?.overview.overdue ?? [];
  const upcoming = data?.overview.upcoming ?? [];

  return (
    <Screen onRefresh={() => Promise.all([reload(), load()]).then(() => {})}>
      <Header
        back
        eyebrow="WALLET"
        title="Planned payments"
        description="Bills, salary and subscriptions that repeat."
        action={
          <Button
            label="New"
            icon="plus"
            size="sm"
            variant="primary"
            onPress={() => router.push("/wallet/planned-edit")}
            testID="planned-new"
          />
        }
      />
      {refsError ? (
        <ErrorNotice message={refsError} retry={() => void reload()} />
      ) : null}
      {error && data ? (
        <ErrorNotice message={error} retry={() => void load()} />
      ) : null}
      {actionError ? <ErrorNotice message={actionError} /> : null}
      {error && !data ? (
        <ErrorState message={error} retry={() => void load()} />
      ) : null}
      {overdue.length ? (
        <Section
          title={`Overdue · ${overdue.length}`}
          action={
            busyId === "all" ? undefined : (
              <LinkText
                label="Skip all"
                onPress={() => void skipOverdue()}
                testID="planned-skip-all"
              />
            )
          }
        >
          <Card flush>
            {overdue.map((item, i) => (
              <PlannedRow
                key={item.id}
                item={item}
                accounts={accounts}
                busy={busyId === item.id || busyId === "all"}
                hidden={hidden}
                onPay={() => void act(item.id, "pay", item.title)}
                onSkip={() => void act(item.id, "skip", item.title)}
                last={i === overdue.length - 1}
              />
            ))}
          </Card>
        </Section>
      ) : null}
      {upcoming.length ? (
        <Section title={`Due this month · ${upcoming.length}`}>
          <Card flush>
            {upcoming.map((item, i) => (
              <PlannedRow
                key={item.id}
                item={item}
                accounts={accounts}
                busy={busyId === item.id}
                hidden={hidden}
                onPay={() => void act(item.id, "pay", item.title)}
                onSkip={() => void act(item.id, "skip", item.title)}
                last={i === upcoming.length - 1}
              />
            ))}
          </Card>
        </Section>
      ) : null}
      <Section title="All schedules">
        <Card flush>
          {loading ? <SkeletonRows count={4} /> : null}
          {plans && !plans.length ? (
            <EmptyState
              icon="calendar"
              title="Nothing planned"
              text="Add rent, salary or a subscription and Settlr will remind you when it is due."
              action={
                <Button
                  label="New plan"
                  variant="primary"
                  onPress={() => router.push("/wallet/planned-edit")}
                />
              }
            />
          ) : null}
          {plans?.map((plan, i) => {
            const account = plan.account_id
              ? accounts[plan.account_id]
              : undefined;
            const sign = plannedSign(plan.type);
            return (
              <ListRow
                key={plan.id}
                title={plan.title || labelType(plan.type)}
                meta={`${cadenceLabel(plan)}${
                  plan.next_due_at ? ` · ${dueLabel(plan.next_due_at)}` : ""
                }${account ? ` · ${account.name}` : ""}`}
                trailing={
                  <>
                    <Amount
                      minor={
                        sign === "-" ? -Math.abs(plan.amount) : plan.amount
                      }
                      currency={plan.currency}
                      tone={sign === "+" ? "in" : "neutral"}
                      sign={sign === "+" ? "always" : "auto"}
                      hidden={hidden}
                    />
                    {!plan.active ? <Badge tone="warning">Paused</Badge> : null}
                  </>
                }
                onPress={() =>
                  router.push(`/wallet/planned-edit?id=${plan.id}`)
                }
                accessibilityLabel={`${plan.title}, ${cadenceLabel(plan)}${
                  plan.active ? "" : ", paused"
                }`}
                testID={`plan-${plan.id}`}
                last={i === plans.length - 1}
              />
            );
          })}
        </Card>
      </Section>
    </Screen>
  );
}

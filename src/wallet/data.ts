// Wallet data hooks and helpers shared by the wallet screens (no UI here).
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "../api";
import {
  Account,
  DEFAULT_SETTINGS,
  Page,
  Period,
  Tag,
  WalletCategory,
  WalletSettings,
  errorText,
  periodContaining,
  shiftPeriod,
  sortAccounts,
} from "../wallet";

export type WalletRefs = {
  accounts: Account[];
  categories: WalletCategory[];
  tags: Tag[];
  settings: WalletSettings;
};

/** Accounts, categories, tags and wallet settings in one load. */
export function useWalletRefs() {
  const [refs, setRefs] = useState<WalletRefs>();
  const [error, setError] = useState("");
  const reload = useCallback(async () => {
    setError("");
    try {
      const [a, c, t, s] = await Promise.all([
        apiFetch<Page<Account>>("/api/v1/accounts"),
        apiFetch<Page<WalletCategory>>("/api/v1/categories"),
        apiFetch<Page<Tag>>("/api/v1/tags"),
        apiFetch<WalletSettings>("/api/v1/me/settings"),
      ]);
      const next = {
        accounts: sortAccounts(a.data),
        categories: c.data,
        tags: t.data,
        settings: { ...DEFAULT_SETTINGS, ...s },
      };
      setRefs(next);
      return next;
    } catch (cause) {
      setError(errorText(cause, "Could not load your wallet."));
      return undefined;
    }
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { refs, error, reload };
}

/** The current budgeting month, honouring the user's month start day. */
export function usePeriod(startDay = 1) {
  const [period, setPeriod] = useState<Period>(() =>
    periodContaining(new Date(), startDay),
  );
  useEffect(() => {
    setPeriod((p) => periodContaining(p.from, startDay));
  }, [startDay]);
  return {
    period,
    previous: () => setPeriod((p) => shiftPeriod(p, -1, startDay)),
    next: () => setPeriod((p) => shiftPeriod(p, 1, startDay)),
    today: () => setPeriod(periodContaining(new Date(), startDay)),
  };
}

export const labelType = (t: string) =>
  t === "INCOME"
    ? "Income"
    : t === "EXPENSE"
      ? "Expense"
      : t === "TRANSFER"
        ? "Transfer"
        : "Settlement";

export const byId = <T extends { id: string }>(items: T[]) =>
  Object.fromEntries(items.map((i) => [i.id, i])) as Record<string, T>;

/** The sign a planned amount carries: income in, expense out, transfers as signed. */
export const plannedSign = (type: string): "+" | "-" | "auto" =>
  type === "INCOME" ? "+" : type === "EXPENSE" ? "-" : "auto";

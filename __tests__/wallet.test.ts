import { describe, expect, it, vi } from "vitest";

// The helpers under test are pure; the API module pulls in Expo natives that
// do not exist under Node, so it is stubbed.
vi.mock("../src/api", () => ({ apiFetch: vi.fn(), clearApiCache: vi.fn() }));

import {
  buildLedgerQuery,
  cadenceLabel,
  dueLabel,
  entryDirection,
  evaluateExpression,
  formatMoney,
  isDateInput,
  loanProgress,
  parseAmount,
  periodContaining,
  periodLabel,
  scheduleFields,
  shiftPeriod,
  sortAccounts,
  toMinor,
} from "../src/wallet";

describe("amounts", () => {
  it("evaluates calculator expressions", () => {
    expect(evaluateExpression("1200*4")).toBe(4800);
    expect(evaluateExpression("(30+12.5)/2")).toBe(21.25);
    expect(evaluateExpression("1,200 × 3")).toBe(3600);
    expect(evaluateExpression("-5")).toBe(-5);
    expect(evaluateExpression("1/0")).toBeNull();
    expect(evaluateExpression("abc")).toBeNull();
    expect(evaluateExpression("")).toBeNull();
  });
  it("parses positive minor units only", () => {
    expect(parseAmount("12.345")).toBe(1235);
    expect(parseAmount("0")).toBeNull();
    expect(parseAmount("-3")).toBeNull();
    expect(toMinor(0.1 + 0.2)).toBe(30);
  });
  it("formats with the currency code and explicit signs", () => {
    expect(formatMoney(123456, "NPR")).toBe("NPR 1,234.56");
    expect(formatMoney(-500, "USD")).toBe("− USD 5.00");
    expect(formatMoney(500, "USD", { sign: "+" })).toBe("+ USD 5.00");
    expect(formatMoney(500, "USD", { sign: "always" })).toBe("+ USD 5.00");
    expect(formatMoney(0, "USD", { sign: "always" })).toBe("USD 0.00");
    expect(formatMoney(500, "USD", { hidden: true })).toBe("USD •••••");
  });
});

describe("periods", () => {
  it("builds calendar months and custom start days", () => {
    const march = periodContaining(new Date(2026, 2, 15));
    expect(march.from).toEqual(new Date(2026, 2, 1));
    expect(march.to).toEqual(new Date(2026, 3, 1));
    expect(periodLabel(march)).toBe("Mar 2026");
    const payday = periodContaining(new Date(2026, 2, 10), 25);
    expect(payday.from).toEqual(new Date(2026, 1, 25));
    expect(payday.to).toEqual(new Date(2026, 2, 25));
    expect(periodLabel(payday)).toBe("25 Feb – 24 Mar 2026");
  });
  it("shifts by whole months", () => {
    const jan = periodContaining(new Date(2026, 0, 31));
    expect(shiftPeriod(jan, 1).from).toEqual(new Date(2026, 1, 1));
    expect(shiftPeriod(jan, -1).from).toEqual(new Date(2025, 11, 1));
  });
  it("validates date inputs", () => {
    expect(isDateInput("2026-02-30")).toBe(false);
    expect(isDateInput("2026-02-28")).toBe(true);
    expect(isDateInput("28/02/2026")).toBe(false);
  });
});

describe("queries", () => {
  it("omits empty filters and dedupes lists", () => {
    expect(buildLedgerQuery({})).toBe("");
    const q = buildLedgerQuery({
      types: ["EXPENSE", "EXPENSE"],
      accounts: [" a ", ""],
      q: " rent ",
      limit: 30,
    });
    expect(q).toBe("?type=EXPENSE&account=a&q=rent&limit=30");
  });
});

describe("ledger rows", () => {
  it("knows which way money moved", () => {
    expect(entryDirection({ type: "INCOME", account_amount: null })).toBe("in");
    expect(entryDirection({ type: "EXPENSE", account_amount: null })).toBe(
      "out",
    );
    expect(entryDirection({ type: "SETTLEMENT", account_amount: -5 })).toBe(
      "out",
    );
    expect(entryDirection({ type: "TRANSFER", account_amount: null })).toBe(
      "neutral",
    );
    expect(
      entryDirection({ type: "TRANSFER", account_amount: null }, "a", "a"),
    ).toBe("out");
    expect(
      entryDirection({ type: "TRANSFER", account_amount: null }, "a", "b"),
    ).toBe("in");
  });
  it("sorts archived accounts last", () => {
    const base = {
      currency: "NPR",
      color: "",
      icon: "",
      include_in_balance: true,
      is_default: false,
      balance: 0,
      base_currency: "NPR",
    };
    const sorted = sortAccounts([
      { ...base, id: "1", name: "Old", archived: true, sort_order: 0 },
      { ...base, id: "2", name: "Cash", archived: false, sort_order: 2 },
      { ...base, id: "3", name: "Bank", archived: false, sort_order: 1 },
    ]);
    expect(sorted.map((a) => a.name)).toEqual(["Bank", "Cash", "Old"]);
  });
});

describe("plans and loans", () => {
  it("labels cadences and due dates", () => {
    expect(
      cadenceLabel({ one_time: true, interval_n: null, interval_unit: null }),
    ).toBe("One-time");
    expect(
      cadenceLabel({ one_time: false, interval_n: 1, interval_unit: "MONTH" }),
    ).toBe("Monthly");
    expect(
      cadenceLabel({ one_time: false, interval_n: 2, interval_unit: "WEEK" }),
    ).toBe("Every 2 weeks");
    const now = new Date(2026, 5, 10, 9);
    expect(dueLabel(new Date(2026, 5, 10, 18).toISOString(), now)).toBe(
      "Due today",
    );
    expect(dueLabel(new Date(2026, 5, 11).toISOString(), now)).toBe(
      "Due tomorrow",
    );
    expect(dueLabel(new Date(2026, 5, 8).toISOString(), now)).toBe(
      "Overdue · 2 days",
    );
    expect(dueLabel(new Date(2026, 6, 20).toISOString(), now)).toBe(
      "Due 20 Jul",
    );
  });
  it("validates schedules", () => {
    expect(
      scheduleFields({
        oneTime: true,
        n: "1",
        unit: "MONTH",
        start: "2026-01-05",
      }),
    ).toEqual({
      ok: true,
      value: { start_at: "2026-01-05", one_time: true },
    });
    expect(
      scheduleFields({
        oneTime: false,
        n: "0",
        unit: "MONTH",
        start: "2026-01-05",
      }).ok,
    ).toBe(false);
    expect(
      scheduleFields({ oneTime: false, n: "2", unit: "WEEK", start: "bad" }).ok,
    ).toBe(false);
  });
  it("caps loan progress", () => {
    expect(loanProgress({ total: 1000, paid: 250, paid_off: false })).toEqual({
      width: 25,
      percent: 25,
    });
    expect(loanProgress({ total: 0, paid: 0, paid_off: true })).toEqual({
      width: 100,
      percent: 0,
    });
  });
});

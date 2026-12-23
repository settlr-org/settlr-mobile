// Wallet (accounts, transactions, unified ledger, budgets, planned payments,
// loans) — types and pure helpers shared by the wallet screens. Everything
// here is framework-free so it can be unit tested; mirrors settlr-web/lib/wallet.ts.
import { apiFetch } from "./api";
import type { Category } from "./types";

export type TxnType = "INCOME" | "EXPENSE" | "TRANSFER";
export type LedgerType = TxnType | "SETTLEMENT";
export type LedgerKind = "TRANSACTION" | "GROUP_EXPENSE" | "SETTLEMENT";
export type IntervalUnit = "DAY" | "WEEK" | "MONTH" | "YEAR";
export type LoanType = "LEND" | "BORROW";

export type Account = {
  id: string;
  name: string;
  currency: string;
  color: string;
  icon: string;
  include_in_balance: boolean;
  is_default: boolean;
  sort_order: number;
  archived: boolean;
  balance: number;
  balance_base?: number | null;
  base_currency: string;
  missing_rates?: string[];
};

export type TagRef = { id: string; name: string; color?: string };
export type Tag = {
  id: string;
  name: string;
  color?: string;
  icon?: string;
  sort_order?: number;
};

export type WalletCategory = Category & {
  grouping?: string;
  sort_order?: number | null;
};

export type Transaction = {
  id: string;
  type: TxnType;
  account_id: string | null;
  to_account_id: string | null;
  amount: number;
  currency: string;
  to_amount: number | null;
  category_id: string | null;
  title: string;
  description: string;
  occurred_at: string | null;
  due_at?: string | null;
  source: string;
  planned_payment_id?: string | null;
  loan_id?: string | null;
  tags?: TagRef[];
};

export type LedgerEntry = {
  id: string;
  kind: LedgerKind;
  type: LedgerType;
  account_id: string | null;
  to_account_id: string | null;
  amount: number;
  currency: string;
  to_amount: number | null;
  to_currency: string | null;
  account_amount: number | null;
  category_id: string | null;
  title: string;
  description: string;
  occurred_at: string | null;
  source: string;
  group_id: string | null;
  group_name: string | null;
  expense_id?: string | null;
  settlement_id?: string | null;
  read_only: boolean;
  loan_id?: string | null;
  planned_payment_id?: string | null;
  tags?: TagRef[];
};

export type Page<T> = { data: T[]; next_cursor?: string };

export type WalletSettings = {
  month_start_day: number;
  hide_balance: boolean;
  hide_income: boolean;
  treat_transfers_as_flow: boolean;
};

export const DEFAULT_SETTINGS: WalletSettings = {
  month_start_day: 1,
  hide_balance: false,
  hide_income: false,
  treat_transfers_as_flow: false,
};

export type Cadence = {
  one_time: boolean;
  interval_n: number | null;
  interval_unit: IntervalUnit | null;
};

export type PlanRef = Cadence & {
  id: string;
  title: string;
  start_at: string;
  active: boolean;
};

export type PlannedItem = Transaction & {
  planned?: boolean;
  plan?: PlanRef | null;
};

export type PlannedPayment = Cadence & {
  id: string;
  type: TxnType;
  account_id: string | null;
  to_account_id: string | null;
  amount: number;
  currency: string;
  to_amount: number | null;
  category_id: string | null;
  title: string;
  description: string;
  start_at: string;
  active: boolean;
  tags?: TagRef[];
  next: PlannedItem | null;
  next_due_at: string | null;
};

export type PayResult = { transaction?: Transaction; next: PlannedItem | null };

export type Overview = {
  currency: string;
  from: string;
  to: string;
  balance: number;
  income: number;
  expense: number;
  missing_rates?: string[];
  upcoming?: PlannedItem[];
  overdue?: PlannedItem[];
  upcoming_income?: number;
  upcoming_expense?: number;
  overdue_income?: number;
  overdue_expense?: number;
  projected_balance?: number;
};

export type AccountSummary = {
  account_id: string;
  currency: string;
  balance: number;
  income: number;
  expense: number;
  inflow: number;
  outflow: number;
  entries: LedgerEntry[];
  next_cursor?: string;
  missing_rates?: string[];
  upcoming?: PlannedItem[];
  overdue?: PlannedItem[];
};

export type Budget = {
  id: string;
  name: string;
  amount: number;
  currency: string;
  category_ids: string[];
  account_ids: string[];
  sort_order: number;
  from: string;
  to: string;
  spent: number;
  remaining: number;
  percent: number;
  missing_rates?: string[];
};

export type BudgetList = {
  data: Budget[];
  from: string;
  to: string;
  currency: string;
  total_amount: number;
  total_spent: number;
  total_remaining: number;
  missing_rates?: string[];
};

export type Loan = {
  id: string;
  name: string;
  type: LoanType;
  amount: number;
  currency: string;
  color: string;
  icon: string;
  note: string;
  account_id: string | null;
  transaction_id: string | null;
  occurred_at: string;
  sort_order: number;
  total: number;
  paid: number;
  remaining: number;
  percent: number;
  paid_off: boolean;
  records_count: number;
};

export type LoanList = {
  data: Loan[];
  currency: string;
  lend_remaining: number;
  borrow_remaining: number;
  missing_rates?: string[];
};

export type LoanRecordType = "INCREASE" | "DECREASE";
export type LoanRecord = {
  id: string;
  loan_id: string;
  type: LoanRecordType;
  amount: number;
  note: string;
  occurred_at: string;
  account_id: string | null;
  transaction_id: string | null;
};

export type CategoryRow = {
  category_id: string | null;
  name: string;
  icon?: string;
  color?: string;
  amount: number;
  count: number;
  percent: number;
};

export type Report = {
  currency: string;
  income: number;
  expense: number;
  net: number;
  transfers_in: number;
  transfers_out: number;
  count: number;
  treat_transfers_as_flow: boolean;
  missing_rates?: string[];
  by_category: CategoryRow[];
};

export type TrendBucket = {
  start: string;
  end: string;
  income: number;
  expense: number;
  net: number;
};

export type Rates = { base: string; rates: Record<string, number> };

// ---------------------------------------------------------------- amounts

/**
 * Evaluates a calculator expression such as "1200*4", "(30+12.5)/2" or
 * "1,200 × 3". Supports + − * / × ÷, parentheses, unary minus and decimals;
 * commas are thousands separators. Returns null for anything else.
 */
export function evaluateExpression(input: string): number | null {
  const source = input
    .replace(/[×xX]/g, "*")
    .replace(/÷/g, "/")
    .replace(/[−–]/g, "-")
    .replace(/,/g, "")
    .replace(/\s+/g, "");
  if (!source) return null;
  let pos = 0;
  const peek = () => source[pos];
  const fail = (): never => {
    throw new Error("invalid");
  };
  const number = (): number => {
    const match = /^(\d+\.?\d*|\.\d+)/.exec(source.slice(pos));
    if (!match) fail();
    pos += match![0].length;
    return Number(match![0]);
  };
  const factor = (): number => {
    if (peek() === "-") {
      pos++;
      return -factor();
    }
    if (peek() === "+") {
      pos++;
      return factor();
    }
    if (peek() === "(") {
      pos++;
      const value = expression();
      if (peek() !== ")") fail();
      pos++;
      return value;
    }
    return number();
  };
  const term = (): number => {
    let value = factor();
    while (peek() === "*" || peek() === "/") {
      const op = source[pos++];
      const right = factor();
      if (op === "/" && right === 0) fail();
      value = op === "*" ? value * right : value / right;
    }
    return value;
  };
  const expression = (): number => {
    let value = term();
    while (peek() === "+" || peek() === "-") {
      const op = source[pos++];
      const right = term();
      value = op === "+" ? value + right : value - right;
    }
    return value;
  };
  try {
    const value = expression();
    if (pos !== source.length || !Number.isFinite(value)) return null;
    return value;
  } catch {
    return null;
  }
}

/** Major units (12.345) to integer minor units (1235). */
export const toMinor = (major: number) =>
  Math.round((major + Math.sign(major) * Number.EPSILON) * 100);

/** Parses an amount field (number or expression) to positive minor units, else null. */
export function parseAmount(input: string): number | null {
  const value = evaluateExpression(input);
  if (value === null) return null;
  const minor = toMinor(value);
  return minor > 0 ? minor : null;
}

/** Minor units as a plain editable number string ("1234.5", no grouping). */
export const minorToInput = (minor: number) => String(Math.round(minor) / 100);

export const HIDDEN_AMOUNT = "•••••";

/**
 * Formats minor units with the currency code (design rule: always show the
 * code). `sign` adds an explicit "+ " / "− " prefix; "auto" signs negatives only.
 */
export function formatMoney(
  minor: number,
  currency = "NPR",
  options: { sign?: "+" | "-" | "auto" | "always"; hidden?: boolean } = {},
): string {
  if (options.hidden) return `${currency} ${HIDDEN_AMOUNT}`;
  const abs = Math.abs(minor) / 100;
  const body = `${currency} ${abs.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
  const sign =
    options.sign === "+"
      ? "+ "
      : options.sign === "-"
        ? "− "
        : options.sign === "always"
          ? minor < 0
            ? "− "
            : minor > 0
              ? "+ "
              : ""
          : minor < 0
            ? "− "
            : "";
  return `${sign}${body}`;
}

/** Direction of a ledger row for colouring and sign: in, out or neutral. */
export function entryDirection(
  entry: Pick<LedgerEntry, "type" | "account_amount">,
  accountId?: string,
  entryAccountId?: string | null,
): "in" | "out" | "neutral" {
  if (entry.type === "INCOME") return "in";
  if (entry.type === "EXPENSE") return "out";
  if (entry.type === "SETTLEMENT") {
    if (entry.account_amount == null) return "neutral";
    return entry.account_amount < 0 ? "out" : "in";
  }
  if (accountId) return entryAccountId === accountId ? "out" : "in";
  return "neutral";
}

// ---------------------------------------------------------------- periods

export type Period = { from: Date; to: Date };

const startOfDay = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** The budgeting "month" that contains `date`, starting on `startDay` (1–28). */
export function periodContaining(date: Date, startDay = 1): Period {
  const day = Math.min(Math.max(Math.trunc(startDay) || 1, 1), 28);
  let from = new Date(date.getFullYear(), date.getMonth(), day);
  if (startOfDay(date) < from)
    from = new Date(date.getFullYear(), date.getMonth() - 1, day);
  const to = new Date(from.getFullYear(), from.getMonth() + 1, day);
  return { from, to };
}

/** Moves a month period by `delta` months. */
export function shiftPeriod(
  period: Period,
  delta: number,
  startDay = 1,
): Period {
  const anchor = new Date(
    period.from.getFullYear(),
    period.from.getMonth() + delta,
    Math.min(Math.max(startDay, 1), 28),
  );
  return periodContaining(anchor, startDay);
}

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

/** "October 2026" for calendar months, else "15 Oct – 14 Nov 2026". */
export function periodLabel(period: Period): string {
  const lastDay = new Date(
    period.to.getFullYear(),
    period.to.getMonth(),
    period.to.getDate() - 1,
  );
  const calendarMonth =
    period.from.getDate() === 1 &&
    period.to.getDate() === 1 &&
    period.to.getMonth() === (period.from.getMonth() + 1) % 12;
  if (calendarMonth)
    return `${MONTHS[period.from.getMonth()]} ${period.from.getFullYear()}`;
  const sameYear = period.from.getFullYear() === lastDay.getFullYear();
  const start = `${period.from.getDate()} ${MONTHS[period.from.getMonth()]}${
    sameYear ? "" : ` ${period.from.getFullYear()}`
  }`;
  const end = `${lastDay.getDate()} ${MONTHS[lastDay.getMonth()]} ${lastDay.getFullYear()}`;
  return `${start} – ${end}`;
}

/** Query params for a period: RFC 3339 instants, `to` exclusive. */
export const periodParams = (period: Period) => ({
  from: period.from.toISOString(),
  to: period.to.toISOString(),
});

/** YYYY-MM-DD in local time. */
export const dateInput = (d: Date) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");

export const isDateInput = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00`);
  return !Number.isNaN(d.getTime()) && dateInput(d) === value;
};

/** A local YYYY-MM-DD at noon as an RFC 3339 instant (keeps the calendar day in any zone). */
export const dateToInstant = (value: string) =>
  new Date(`${value}T12:00:00`).toISOString();

// ---------------------------------------------------------------- queries

export type LedgerFilters = {
  q?: string;
  types?: LedgerType[];
  accounts?: string[];
  categories?: string[];
  period?: Period;
  cursor?: string;
  limit?: number;
  hideAdjustments?: boolean;
};

/** Builds the query string for GET /ledger, /overview and /reports (empty filters are omitted). */
export function buildLedgerQuery(filters: LedgerFilters): string {
  const parts: string[] = [];
  const add = (key: string, value: string) =>
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
  if (filters.period) {
    const { from, to } = periodParams(filters.period);
    add("from", from);
    add("to", to);
  }
  const list = (key: string, values?: string[]) => {
    const clean = Array.from(
      new Set((values ?? []).map((v) => v.trim()).filter(Boolean)),
    );
    if (clean.length) add(key, clean.join(","));
  };
  list("type", filters.types);
  list("account", filters.accounts);
  list("category", filters.categories);
  const q = filters.q?.trim();
  if (q) add("q", q);
  if (filters.hideAdjustments) add("hide_adjustments", "true");
  if (filters.limit) add("limit", String(filters.limit));
  if (filters.cursor) add("cursor", filters.cursor);
  return parts.length ? `?${parts.join("&")}` : "";
}

// ---------------------------------------------------------------- cadence

const UNIT_WORDS: Record<IntervalUnit, [string, string, string]> = {
  DAY: ["Daily", "day", "days"],
  WEEK: ["Weekly", "week", "weeks"],
  MONTH: ["Monthly", "month", "months"],
  YEAR: ["Yearly", "year", "years"],
};

export const INTERVAL_UNITS: IntervalUnit[] = ["DAY", "WEEK", "MONTH", "YEAR"];

export function cadenceLabel(plan?: Partial<Cadence> | null): string {
  if (!plan || plan.one_time || !plan.interval_unit) return "One-time";
  const words = UNIT_WORDS[plan.interval_unit];
  if (!words) return "One-time";
  const n = Math.max(1, Math.trunc(plan.interval_n ?? 1));
  return n === 1 ? words[0] : `Every ${n} ${words[2]}`;
}

const DAY_MS = 86_400_000;
const localDay = (d: Date) =>
  Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS;

/** "Overdue · 2 days", "Due today", "Due tomorrow", "Due in 5 days", "Due 18 Nov". */
export function dueLabel(
  dueAt: string | null | undefined,
  now: Date = new Date(),
): string {
  if (!dueAt) return "";
  const due = new Date(dueAt);
  if (Number.isNaN(due.getTime())) return "";
  const days = localDay(due) - localDay(now);
  if (days < 0) return `Overdue · ${-days} day${days === -1 ? "" : "s"}`;
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  if (days <= 14) return `Due in ${days} days`;
  return `Due ${due.getDate()} ${MONTHS[due.getMonth()]}`;
}

/** Fields for POST/PATCH /planned from the schedule form. */
export function scheduleFields(input: {
  oneTime: boolean;
  n: string;
  unit: IntervalUnit;
  start: string;
}):
  { ok: true; value: Record<string, unknown> } | { ok: false; error: string } {
  if (!isDateInput(input.start))
    return { ok: false, error: "Choose a start date (YYYY-MM-DD)." };
  if (input.oneTime)
    return { ok: true, value: { start_at: input.start, one_time: true } };
  const n = Number(input.n);
  if (!Number.isInteger(n) || n < 1 || n > 1000)
    return {
      ok: false,
      error: "Repeat every 1 to 1000 days, weeks, months or years.",
    };
  return {
    ok: true,
    value: {
      start_at: input.start,
      one_time: false,
      interval_n: n,
      interval_unit: input.unit,
    },
  };
}

// ---------------------------------------------------------------- misc

/** Account list order: sort_order, then name; archived last. */
export const sortAccounts = (accounts: Account[]) =>
  [...accounts].sort(
    (a, b) =>
      Number(a.archived) - Number(b.archived) ||
      a.sort_order - b.sort_order ||
      a.name.localeCompare(b.name),
  );

/** Bar width (0–100) and percent of what has been paid back on a loan. */
export function loanProgress(l: Pick<Loan, "total" | "paid" | "paid_off">) {
  const ratio = l.total > 0 ? l.paid / l.total : 0;
  return {
    width: l.paid_off
      ? 100
      : Math.max(0, Math.min(100, Math.round(ratio * 100))),
    percent: Math.round(ratio * 100),
  };
}

/** Human text for missing currency pairs, e.g. "USD→NPR, EUR→NPR". */
export const missingRatesText = (pairs?: string[]) =>
  (pairs ?? []).map((p) => p.replace("/", "→")).join(", ");

/** Colours users can pick for accounts, loans and tags (light-mode chart tokens). */
export const PALETTE = [
  "#0F6E56",
  "#C8553D",
  "#D59F2B",
  "#3B6FB6",
  "#8A4FBF",
  "#2E8B8B",
  "#B5486B",
  "#6B7F3A",
];

export const CURRENCIES = [
  "NPR",
  "USD",
  "EUR",
  "GBP",
  "INR",
  "AUD",
  "CAD",
  "JPY",
  "CHF",
  "CNY",
  "SGD",
  "AED",
];

export const ACCOUNT_ICONS = [
  "wallet",
  "bank",
  "credit-card",
  "dollar",
  "star",
  "home",
  "gift",
  "shopping-cart",
];

const randomId = () => {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
};

/** JSON write with an Idempotency-Key so a retried create cannot double-post. */
export function walletWrite<T = unknown>(
  path: string,
  method: "POST" | "PATCH" | "PUT" | "DELETE",
  body?: unknown,
) {
  return apiFetch<T>(path, {
    method,
    headers: method === "POST" ? { "Idempotency-Key": randomId() } : {},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export const errorText = (cause: unknown, fallback: string) =>
  cause instanceof Error && cause.message ? cause.message : fallback;

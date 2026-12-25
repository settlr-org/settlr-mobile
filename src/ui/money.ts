/** Money in minor units as "NPR 1,240.00"; sign "auto" marks negatives, "always" both. */
export function formatAmount(
  minor: number,
  currency: string,
  { sign = "none" }: { sign?: "none" | "auto" | "always" } = {},
): string {
  let body: string;
  try {
    body = new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      currencyDisplay: "code",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Math.abs(minor) / 100);
  } catch {
    body = `${currency} ${(Math.abs(minor) / 100).toFixed(2)}`;
  }
  const prefix =
    sign === "none"
      ? ""
      : minor < 0
        ? "− "
        : sign === "always" && minor > 0
          ? "+ "
          : "";
  return prefix + body;
}

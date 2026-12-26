import { worldCurrencies } from "@wealthfolio/ui";

const payoutCurrencies = worldCurrencies.map(({ value }) => ({
  label: value,
  value,
}));

// SelectCell can display a rejected edit until it remounts. Only offer the
// recorded currency on existing rows, including codes outside the picker.
export function payoutCurrencyOptions(row: unknown) {
  if (!row || typeof row !== "object" || !("status" in row)) return [];
  if (row.status === "new") return payoutCurrencies;
  if (!("currency" in row) || typeof row.currency !== "string") return [];
  return [{ label: row.currency, value: row.currency }];
}

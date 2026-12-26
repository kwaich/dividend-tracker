import { describe, expect, it, vi } from "vitest";
import { payoutCurrencyOptions } from "./payout-currencies";

vi.mock("@wealthfolio/ui", () => ({
  worldCurrencies: [
    { label: "Argentine peso", value: "ARS" },
    { label: "US dollar", value: "USD" },
  ],
}));

describe("payoutCurrencyOptions", () => {
  it("offers all payout currencies for new suggestions", () => {
    expect(payoutCurrencyOptions({ status: "new", currency: "ARS" })).toEqual([
      { label: "ARS", value: "ARS" },
      { label: "USD", value: "USD" },
    ]);
  });

  it.each(["ARS", "CUSTOM"])(
    "only offers the recorded currency %s on existing rows",
    (currency) => {
      expect(payoutCurrencyOptions({ status: "existing", currency })).toEqual([
        { label: currency, value: currency },
      ]);
    },
  );

  it.each([
    null,
    {},
    { status: "existing" },
    { status: "existing", currency: 123 },
  ])("returns empty options for invalid row %j", (row) => {
    expect(payoutCurrencyOptions(row)).toEqual([]);
  });
});

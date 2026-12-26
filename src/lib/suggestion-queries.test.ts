import type { Query } from "@tanstack/react-query";
import { QueryKeys } from "@wealthfolio/addon-sdk";
import { describe, expect, it } from "vitest";
import { MARKET_DIVIDENDS_QUERY_KEY } from "../hooks/use-market-dividends";
import { POSITION_ACTIVITIES_QUERY_KEY } from "../hooks/use-position-activities";
import { isSuggestionQueryFetching } from "./suggestion-queries";

function makeQuery(queryKey: unknown[]): Query {
  return { queryKey } as unknown as Query;
}

describe("isSuggestionQueryFetching", () => {
  it("matches all suggestion pipeline query roots", () => {
    expect(isSuggestionQueryFetching(makeQuery([QueryKeys.ACCOUNTS]))).toBe(
      true,
    );
    expect(
      isSuggestionQueryFetching(makeQuery([QueryKeys.HOLDINGS, "acct-1"])),
    ).toBe(true);
    expect(
      isSuggestionQueryFetching(makeQuery([QueryKeys.ASSET_DATA, "asset-1"])),
    ).toBe(true);
    expect(
      isSuggestionQueryFetching(makeQuery([QueryKeys.ACTIVITIES, "DIVIDEND"])),
    ).toBe(true);
    expect(
      isSuggestionQueryFetching(
        makeQuery([POSITION_ACTIVITIES_QUERY_KEY, "AAPL"]),
      ),
    ).toBe(true);
    expect(
      isSuggestionQueryFetching(makeQuery([MARKET_DIVIDENDS_QUERY_KEY, "id"])),
    ).toBe(true);
  });

  it("ignores unrelated host queries", () => {
    expect(isSuggestionQueryFetching(makeQuery([QueryKeys.GOALS]))).toBe(false);
    expect(isSuggestionQueryFetching(makeQuery(["quotes", "AAPL"]))).toBe(
      false,
    );
    expect(isSuggestionQueryFetching(makeQuery([123]))).toBe(false);
  });
});

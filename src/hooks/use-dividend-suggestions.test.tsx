import { renderHook } from "@testing-library/react";
import type { ActivityDetails } from "@wealthfolio/addon-sdk";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createMockContext,
  createQueryWrapper,
} from "../test-utils/test-helpers";
import { useAccounts } from "./use-accounts";
import { useAssetProfiles } from "./use-asset-profiles";
import { useDividendSuggestions } from "./use-dividend-suggestions";
import { useExistingDividends } from "./use-existing-dividends";
import { useHoldingsByAccount } from "./use-holdings-by-account";
import { useMarketDividends } from "./use-market-dividends";
import { usePositionActivities } from "./use-position-activities";

vi.mock("./use-accounts", () => ({
  useAccounts: vi.fn(),
}));

vi.mock("./use-holdings-by-account", () => ({
  useHoldingsByAccount: vi.fn(),
}));

vi.mock("./use-existing-dividends", () => ({
  useExistingDividends: vi.fn(),
}));

vi.mock("./use-asset-profiles", () => ({
  useAssetProfiles: vi.fn(),
}));

vi.mock("./use-market-dividends", () => ({
  MARKET_DIVIDENDS_QUERY_KEY: "market-dividends",
  useMarketDividends: vi.fn(),
}));

vi.mock("./use-position-activities", () => ({
  POSITION_ACTIVITIES_QUERY_KEY: "position-activities",
  usePositionActivities: vi.fn(),
}));

function makeBuy(
  accountId: string,
  date: string,
  quantity = "10",
  assetSymbol = "ABC",
): ActivityDetails {
  return {
    id: `buy-${accountId}-${date}`,
    activityType: "BUY",
    date: new Date(date),
    quantity,
    unitPrice: "1",
    amount: quantity,
    fee: null,
    currency: "USD",
    needsReview: false,
    createdAt: new Date(date),
    updatedAt: new Date(date),
    accountId,
    accountName: "Main",
    accountCurrency: "USD",
    assetId: "ignored",
    assetSymbol,
  } as ActivityDetails;
}

function makeExistingDiv(overrides: Partial<ActivityDetails>): ActivityDetails {
  return {
    id: "div-1",
    activityType: "DIVIDEND",
    date: new Date("2024-12-01T00:00:00Z"),
    quantity: null,
    unitPrice: null,
    amount: "5",
    fee: null,
    currency: "USD",
    needsReview: false,
    createdAt: new Date("2024-12-01T00:00:00Z"),
    updatedAt: new Date("2024-12-01T00:00:00Z"),
    accountId: "acct1",
    accountName: "Main",
    accountCurrency: "USD",
    assetId: "asset-a",
    assetSymbol: "AAA",
    comment: null,
    ...overrides,
  } as ActivityDetails;
}

beforeEach(() => {
  vi.clearAllMocks();

  vi.mocked(useAccounts).mockReturnValue({
    accounts: [{ id: "acct1", name: "Main" }],
    isLoading: false,
  } as ReturnType<typeof useAccounts>);

  vi.mocked(useHoldingsByAccount).mockReturnValue({
    holdings: [
      {
        holdingType: "security",
        accountId: "acct1",
        instrument: { id: "abc-nyse", symbol: "ABC", currency: "USD" },
      },
      {
        holdingType: "security",
        accountId: "acct1",
        instrument: { id: "abc-tsx", symbol: "ABC", currency: "CAD" },
      },
    ],
    isLoading: false,
  } as ReturnType<typeof useHoldingsByAccount>);

  vi.mocked(useExistingDividends).mockReturnValue({
    existingDivs: [],
    isLoading: false,
  });

  vi.mocked(useAssetProfiles).mockReturnValue({
    profiles: [
      { instrumentSymbol: "ABC", instrumentExchangeMic: "XNYS" },
      { instrumentSymbol: "ABC", instrumentExchangeMic: "XTSE" },
    ],
    allLoaded: true,
  } as ReturnType<typeof useAssetProfiles>);

  vi.mocked(useMarketDividends).mockImplementation((_, requests) => {
    const data = new Map<string, { amount: number; date: number }[]>();
    for (const assetId of requests.keys()) {
      data.set(assetId, [{ amount: 0.5, date: 1733011200 }]); // 2024-12-01 UTC
    }
    return { data, allLoaded: true, errors: [] };
  });

  vi.mocked(usePositionActivities).mockImplementation((_, symbols) => {
    const buy = makeBuy("acct1", "2024-01-01");
    const data = new Map<string, ActivityDetails[]>();
    for (const symbol of symbols) {
      data.set(symbol, [buy]);
    }
    return { data, allLoaded: true };
  });
});

describe("useDividendSuggestions", () => {
  it("keeps same ticker suggestions separate by asset id", () => {
    const { wrapper } = createQueryWrapper();
    const { result } = renderHook(
      () => useDividendSuggestions(createMockContext()),
      { wrapper },
    );

    expect(result.current.suggestions).toHaveLength(2);
    expect(result.current.suggestions.map((s) => s.assetId).sort()).toEqual([
      "abc-nyse",
      "abc-tsx",
    ]);
    expect(new Set(result.current.suggestions.map((s) => s.id)).size).toBe(2);
  });

  it("logs a fetch summary once loading settles", () => {
    const ctx = createMockContext();
    const { wrapper } = createQueryWrapper();
    renderHook(() => useDividendSuggestions(ctx), { wrapper });

    expect(ctx.api.logger.info).toHaveBeenCalledTimes(1);
    expect(ctx.api.logger.info).toHaveBeenCalledWith(
      "Dividend fetch complete: 2 eligible holdings, 2 with dividends, 2 suggestions",
    );
  });

  it("includes failed symbols in the fetch summary", () => {
    vi.mocked(useMarketDividends).mockReturnValue({
      data: new Map(),
      allLoaded: true,
      errors: [{ symbol: "ABC", error: new Error("boom") }],
    });
    const ctx = createMockContext();
    const { wrapper } = createQueryWrapper();
    renderHook(() => useDividendSuggestions(ctx), { wrapper });

    expect(ctx.api.logger.info).toHaveBeenCalledWith(
      "Dividend fetch complete: 2 eligible holdings, 0 with dividends, 0 suggestions; failed: ABC",
    );
  });

  it("ignores unrelated host queries when logging fetch completion", () => {
    const { client, wrapper } = createQueryWrapper();
    const ctx = createMockContext();

    const { rerender } = renderHook(() => useDividendSuggestions(ctx), {
      wrapper,
    });
    expect(ctx.api.logger.info).toHaveBeenCalledTimes(1);

    void client.fetchQuery({
      queryKey: ["quotes", "AAPL"],
      queryFn: () => new Promise(() => undefined),
    });
    rerender();

    expect(ctx.api.logger.info).toHaveBeenCalledTimes(1);
  });

  it("filters out cash, manual-quote, missing-symbol, and crypto holdings/profiles", () => {
    vi.mocked(useHoldingsByAccount).mockReturnValue({
      holdings: [
        {
          holdingType: "cash",
          accountId: "acct1",
          instrument: { id: "cash-usd", symbol: "USD", currency: "USD" },
        },
        {
          holdingType: "security",
          accountId: "acct1",
          instrument: {
            id: "manual-h",
            symbol: "MAN",
            currency: "USD",
            quoteMode: "MANUAL",
          },
        },
        {
          holdingType: "security",
          accountId: "acct1",
          instrument: { id: "no-sym", symbol: "NOSYM", currency: "USD" },
        },
        {
          holdingType: "security",
          accountId: "acct1",
          instrument: { id: "manual-p", symbol: "MANP", currency: "USD" },
        },
        {
          holdingType: "security",
          accountId: "acct1",
          instrument: { id: "btc", symbol: "BTC", currency: "USD" },
        },
        {
          holdingType: "security",
          accountId: "acct1",
          instrument: { id: "eth", symbol: "ETH", currency: "USD" },
        },
        {
          holdingType: "security",
          accountId: "acct1",
          instrument: { id: "aapl", symbol: "AAPL", currency: "USD" },
        },
      ],
      isLoading: false,
    } as ReturnType<typeof useHoldingsByAccount>);

    vi.mocked(useAssetProfiles).mockReturnValue({
      profiles: [
        { instrumentSymbol: undefined },
        { instrumentSymbol: "MANP", quoteMode: "MANUAL" },
        { instrumentSymbol: "BTC", instrumentType: "CRYPTO" },
        { instrumentSymbol: "ETH", instrumentType: "CRYPTOCURRENCY" },
        {
          instrumentSymbol: "AAPL",
          instrumentType: "EQUITY",
          instrumentExchangeMic: "XNAS",
          quoteCcy: "USD",
        },
      ],
      allLoaded: true,
    } as unknown as ReturnType<typeof useAssetProfiles>);

    const { wrapper } = createQueryWrapper();
    renderHook(() => useDividendSuggestions(createMockContext()), { wrapper });

    const passedRequests = vi.mocked(useMarketDividends).mock.calls[0][1];
    expect(Array.from(passedRequests.keys())).toEqual(["aapl"]);
    expect(passedRequests.get("aapl")).toEqual({
      symbol: "AAPL",
      options: {
        exchangeMic: "XNAS",
        instrumentType: "EQUITY",
        quoteCcy: "USD",
      },
    });
  });

  it("skips dividends with zero shares, suppresses duplicates, respects windowDays, and sorts descending", () => {
    const nov1 = Date.UTC(2024, 10, 1) / 1000;
    const dec1 = Date.UTC(2024, 11, 1) / 1000;
    const dec15 = Date.UTC(2024, 11, 15) / 1000;

    vi.mocked(useHoldingsByAccount).mockReturnValue({
      holdings: [
        {
          holdingType: "security",
          accountId: "acct1",
          instrument: { id: "aapl", symbol: "AAPL", currency: "USD" },
        },
      ],
      isLoading: false,
    } as ReturnType<typeof useHoldingsByAccount>);

    vi.mocked(useAssetProfiles).mockReturnValue({
      profiles: [{ instrumentSymbol: "AAPL" }],
      allLoaded: true,
    } as ReturnType<typeof useAssetProfiles>);

    vi.mocked(useMarketDividends).mockReturnValue({
      data: new Map([
        [
          "aapl",
          [
            { amount: 0.25, date: nov1 }, // held 0 shares before buy
            { amount: 0.25, date: dec1 }, // duplicate of existing div 5 days later with windowDays=7
            { amount: 0.3, date: dec15 }, // new
          ],
        ],
      ]),
      allLoaded: true,
      errors: [],
    });

    vi.mocked(usePositionActivities).mockReturnValue({
      data: new Map([["aapl", [makeBuy("acct1", "2024-11-15", "10", "AAPL")]]]),
      allLoaded: true,
    });

    vi.mocked(useExistingDividends).mockReturnValue({
      existingDivs: [
        makeExistingDiv({
          assetId: "other-id",
          assetSymbol: "AAPL",
          date: new Date("2024-12-06T00:00:00Z"),
        }),
      ],
      isLoading: false,
    });

    const { wrapper } = createQueryWrapper();
    const { result } = renderHook(
      () => useDividendSuggestions(createMockContext(), 7),
      { wrapper },
    );

    expect(result.current.suggestions).toHaveLength(1);
    expect(result.current.suggestions[0].date).toBe("2024-12-15");
    expect(result.current.suggestions[0].amount).toBe(3);

    // With narrower windowDays=3, Dec 1 is no longer suppressed by Dec 6
    const { result: narrow } = renderHook(
      () => useDividendSuggestions(createMockContext(), 3),
      { wrapper },
    );
    expect(narrow.current.suggestions.map((s) => s.date)).toEqual([
      "2024-12-15",
      "2024-12-01",
    ]);
  });

  it("disables symbol fallback when same ticker appears twice in one account", () => {
    vi.mocked(useExistingDividends).mockReturnValue({
      existingDivs: [
        makeExistingDiv({
          assetId: "unrelated-id",
          assetSymbol: "ABC",
          date: new Date("2024-12-01T00:00:00Z"),
        }),
      ],
      isLoading: false,
    });

    const { wrapper } = createQueryWrapper();
    const { result } = renderHook(
      () => useDividendSuggestions(createMockContext()),
      { wrapper },
    );

    // Neither abc-nyse nor abc-tsx is suppressed by symbol-only match
    expect(result.current.suggestions).toHaveLength(2);
  });

  it("returns empty suggestions and isLoading:true when child hooks are loading", () => {
    vi.mocked(useMarketDividends).mockReturnValue({
      data: new Map(),
      allLoaded: false,
      errors: [],
    });

    const { wrapper } = createQueryWrapper();
    const { result } = renderHook(
      () => useDividendSuggestions(createMockContext()),
      { wrapper },
    );

    expect(result.current.isLoading).toBe(true);
    expect(result.current.suggestions).toEqual([]);
  });
});

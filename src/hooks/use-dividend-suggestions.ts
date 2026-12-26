import { useIsFetching } from "@tanstack/react-query";
import type { AddonContext } from "@wealthfolio/addon-sdk";
import { useEffect, useMemo, useRef } from "react";
import { isDuplicate } from "../lib/is-duplicate";
import { isSuggestionQueryFetching } from "../lib/suggestion-queries";
import {
  buildQuantityTimeline,
  getQuantityAtDate,
} from "../lib/quantity-timeline";
import type { DividendRequest, DividendSuggestion } from "../types";
import { useAccounts } from "./use-accounts";
import { useAssetProfiles } from "./use-asset-profiles";
import { useExistingDividends } from "./use-existing-dividends";
import { useHoldingsByAccount } from "./use-holdings-by-account";
import {
  useMarketDividends,
  type MarketDividendError,
} from "./use-market-dividends";
import { usePositionActivities } from "./use-position-activities";

export function useDividendSuggestions(
  ctx: AddonContext,
  windowDays?: number,
): {
  suggestions: DividendSuggestion[];
  isLoading: boolean;
  accountNameMap: Map<string, string>;
  errors: MarketDividendError[];
} {
  const { accounts, isLoading: accountsLoading } = useAccounts(ctx);
  const { holdings, isLoading: holdingsLoading } = useHoldingsByAccount(
    ctx,
    accounts,
  );
  const { existingDivs, isLoading: existingDivsLoading } =
    useExistingDividends(ctx);

  // Build assetId-keyed entries to avoid same ticker collisions across exchanges
  // Exclude manual-quote holdings early (crypto, manual assets)
  const { symbolMap, symbols, instrumentIds } = useMemo(() => {
    const securityHoldings = holdings.filter(
      (h) =>
        h.holdingType === "security" &&
        h.instrument?.symbol &&
        h.instrument.quoteMode !== "MANUAL",
    );

    const map = new Map<
      string,
      {
        symbol: string;
        accountIds: string[];
        currency: string;
        assetId: string;
      }
    >();
    for (const h of securityHoldings) {
      const assetId = h.instrument!.id;
      const symbol = h.instrument!.symbol;
      if (!map.has(assetId)) {
        map.set(assetId, {
          symbol,
          accountIds: [],
          currency: h.instrument!.currency,
          assetId,
        });
      }
      const entry = map.get(assetId)!;
      if (!entry.accountIds.includes(h.accountId)) {
        entry.accountIds.push(h.accountId);
      }
    }

    const ids = Array.from(map.keys());
    return {
      symbolMap: map,
      symbols: ids,
      instrumentIds: ids,
    };
  }, [holdings]);

  const { profiles, allLoaded: allProfilesLoaded } = useAssetProfiles(
    ctx,
    instrumentIds,
  );

  // Map assetId key → provider-neutral dividend request.
  const dividendRequestMap = useMemo(() => {
    const map = new Map<string, DividendRequest>();
    instrumentIds.forEach((instrumentId, i) => {
      const asset = profiles[i];
      if (!asset?.instrumentSymbol) return;
      if (asset.quoteMode === "MANUAL") return;
      const iType = asset.instrumentType?.toUpperCase();
      if (iType === "CRYPTOCURRENCY" || iType === "CRYPTO") return;
      ctx.api.logger.debug(
        `Eligible: ${asset.instrumentSymbol} (type=${asset.instrumentType}, quoteMode=${asset.quoteMode})`,
      );
      map.set(instrumentId, {
        symbol: asset.instrumentSymbol,
        options: {
          exchangeMic: asset.instrumentExchangeMic ?? undefined,
          instrumentType: asset.instrumentType ?? undefined,
          quoteCcy: asset.quoteCcy || undefined,
        },
      });
    });
    return map;
  }, [instrumentIds, profiles, ctx.api.logger]);

  const {
    data: dividendData,
    allLoaded: allDividendsLoaded,
    errors,
  } = useMarketDividends(ctx, dividendRequestMap, allProfilesLoaded);

  const { data: positionData, allLoaded: allPositionLoaded } =
    usePositionActivities(ctx, symbols, symbolMap);

  // Build (symbol::accountId) → QuantityCheckpoint[] timelines
  const quantityTimelines = useMemo(() => {
    const map = new Map<string, ReturnType<typeof buildQuantityTimeline>>();
    symbols.forEach((symbolKey) => {
      const activities = positionData.get(symbolKey) ?? [];
      const entry = symbolMap.get(symbolKey);
      if (!entry) return;
      for (const accountId of entry.accountIds) {
        map.set(
          `${symbolKey}::${accountId}`,
          buildQuantityTimeline(activities, accountId),
        );
      }
    });
    return map;
  }, [positionData, symbols, symbolMap]);

  const symbolAccountCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of symbolMap.values()) {
      const symbolKey = entry.symbol.toUpperCase();
      for (const accountId of entry.accountIds) {
        const key = `${symbolKey}::${accountId}`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
    return counts;
  }, [symbolMap]);

  const suggestions = useMemo(() => {
    if (!allDividendsLoaded || !existingDivs || !allPositionLoaded) return [];

    const result: DividendSuggestion[] = [];

    symbols.forEach((symbolKey) => {
      const divs = dividendData.get(symbolKey);
      if (!divs) return;

      const entry = symbolMap.get(symbolKey);
      if (!entry) return;

      for (const div of divs) {
        const dateMs = div.date * 1000;
        const dateStr = new Date(dateMs).toISOString().slice(0, 10);

        for (const accountId of entry.accountIds) {
          const timeline = quantityTimelines.get(`${symbolKey}::${accountId}`);
          const shares = getQuantityAtDate(timeline ?? [], dateStr);

          if (shares <= 0) continue;

          const symbolAccountKey = `${entry.symbol.toUpperCase()}::${accountId}`;
          const hasAmbiguousSymbolInAccount =
            (symbolAccountCounts.get(symbolAccountKey) ?? 0) > 1;

          if (
            !isDuplicate(
              entry.assetId,
              entry.symbol,
              dateMs,
              accountId,
              existingDivs,
              {
                allowSymbolFallback: !hasAmbiguousSymbolInAccount,
                windowDays,
              },
            )
          ) {
            result.push({
              id: `${entry.assetId}-${dateStr}-${accountId}`,
              symbol: entry.symbol,
              assetId: entry.assetId,
              date: dateStr,
              shares,
              dividendPerShare: div.amount,
              amount: parseFloat((div.amount * shares).toFixed(4)),
              currency: entry.currency,
              accountId,
              availableAccountIds: [...entry.accountIds],
            });
          }
        }
      }
    });

    result.sort((a, b) => b.date.localeCompare(a.date));
    return result;
  }, [
    allDividendsLoaded,
    allPositionLoaded,
    existingDivs,
    symbols,
    symbolMap,
    symbolAccountCounts,
    dividendData,
    quantityTimelines,
    windowDays,
  ]);

  const isLoading =
    accountsLoading ||
    holdingsLoading ||
    existingDivsLoading ||
    !allProfilesLoaded ||
    !allDividendsLoaded ||
    !allPositionLoaded;

  // Log a summary each time fetching settles — on first load and after
  // refresh/retry, which refetch in the background without flipping isLoading.
  const isFetching =
    useIsFetching({ predicate: isSuggestionQueryFetching }) > 0;
  const settled = !isLoading && !isFetching;
  const wasSettled = useRef(false);
  useEffect(() => {
    if (settled && !wasSettled.current) {
      const withDividends = [...dividendData.values()].filter(
        (divs) => divs.length > 0,
      ).length;
      const failed = errors.length
        ? `; failed: ${errors.map((e) => e.symbol).join(", ")}`
        : "";
      ctx.api.logger.info(
        `Dividend fetch complete: ${dividendRequestMap.size} eligible holdings, ${withDividends} with dividends, ${suggestions.length} suggestions${failed}`,
      );
    }
    wasSettled.current = settled;
  }, [
    settled,
    dividendData,
    dividendRequestMap,
    errors,
    suggestions,
    ctx.api.logger,
  ]);

  const accountNameMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, a.name])),
    [accounts],
  );

  return { suggestions, isLoading, accountNameMap, errors };
}

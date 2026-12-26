import { QueryKeys } from "@wealthfolio/addon-sdk";
import type { Query } from "@tanstack/react-query";
import { MARKET_DIVIDENDS_QUERY_KEY } from "../hooks/use-market-dividends";
import { POSITION_ACTIVITIES_QUERY_KEY } from "../hooks/use-position-activities";

// Every cached input to the suggestions pipeline. "Refresh suggestions" must
// invalidate them all so changes made in Wealthfolio itself (deleted
// dividends, new buys, …) are picked up, not just fresh provider data.
export const SUGGESTION_QUERY_KEYS = [
  [QueryKeys.ACCOUNTS],
  [QueryKeys.HOLDINGS],
  [QueryKeys.ASSET_DATA],
  [QueryKeys.ACTIVITIES],
  [POSITION_ACTIVITIES_QUERY_KEY],
  [MARKET_DIVIDENDS_QUERY_KEY],
] as const;

const SUGGESTION_ROOT_KEYS = new Set<string>(
  SUGGESTION_QUERY_KEYS.map(([root]) => root),
);

/** Matches only queries owned by the dividend suggestions pipeline. */
export function isSuggestionQueryFetching(query: Query): boolean {
  const root = query.queryKey[0];
  return typeof root === "string" && SUGGESTION_ROOT_KEYS.has(root);
}

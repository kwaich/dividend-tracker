import { useQueries, type UseQueryResult } from "@tanstack/react-query";
import type { Account, AddonContext, Holding } from "@wealthfolio/addon-sdk";
import { QueryKeys } from "@wealthfolio/addon-sdk";
import { useCallback, useMemo } from "react";

export function useHoldingsByAccount(
  ctx: AddonContext,
  accounts: Account[],
): { holdings: Holding[]; isLoading: boolean } {
  return useQueries({
    queries: useMemo(
      () =>
        accounts.map((account) => ({
          queryKey: [QueryKeys.HOLDINGS, account.id],
          queryFn: () => ctx.api.portfolio.getHoldings(account.id),
        })),
      [accounts, ctx.api.portfolio],
    ),
    combine: useCallback(
      (results: UseQueryResult<Holding[], Error>[]) => ({
        holdings: results.flatMap((q) => q.data ?? []),
        isLoading: accounts.length > 0 && results.some((q) => q.isLoading),
      }),
      [accounts.length],
    ),
  });
}

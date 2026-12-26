import { useQueryClient } from "@tanstack/react-query";
import { QueryKeys, type AddonContext } from "@wealthfolio/addon-sdk";
import { useState } from "react";
import type { DividendRow } from "../types";
import { sanitizeTax } from "../lib/withholding";
import { MARKET_DIVIDENDS_QUERY_KEY } from "./use-market-dividends";

export function useSaveDividends(ctx: AddonContext) {
  const [saving, setSaving] = useState(false);
  // Invalidate via the provider's client, not ctx.api.query: in the iframe
  // sandbox the API proxy only reaches the host's cache, while the client
  // invalidates locally and mirrors to the host.
  const queryClient = useQueryClient();

  const save = async (rows: DividendRow[]) => {
    const candidates = rows.filter((r) => r.status === "new");
    if (candidates.length === 0) return;

    const byAccount = new Map<string, DividendRow[]>();
    let totalCreated = 0;
    let totalErrors = 0;
    const errorMessages: string[] = [];

    for (const s of candidates) {
      if (!Number.isFinite(s.amount) || s.amount <= 0) {
        totalErrors += 1;
        const msg = `Invalid amount for ${s.symbol} (${s.date})`;
        ctx.api.logger.error(msg);
        errorMessages.push(msg);
        continue;
      }
      if (!byAccount.has(s.accountId)) byAccount.set(s.accountId, []);
      byAccount.get(s.accountId)!.push(s);
    }

    setSaving(true);

    try {
      const results = await Promise.allSettled(
        Array.from(byAccount.values()).map((group) =>
          ctx.api.activities.saveMany({
            creates: group.map((s) => ({
              accountId: s.accountId,
              activityType: "DIVIDEND",
              activityDate: s.payDate || s.date,
              assetId: s.assetId,
              asset: { id: s.assetId },
              amount: s.amount,
              currency: s.currency,
              tax: sanitizeTax(s.tax),
              comment: s.payDate ? `ex-date:${s.date}` : null,
            })),
          }),
        ),
      );

      for (const r of results) {
        if (r.status === "fulfilled") {
          totalCreated += r.value.created.length;
          totalErrors += r.value.errors.length;
          for (const err of r.value.errors) {
            ctx.api.logger.error(`Failed to create dividend: ${err.message}`);
            errorMessages.push(err.message);
          }
        } else {
          totalErrors += 1;
          const msg =
            r.reason instanceof Error ? r.reason.message : String(r.reason);
          ctx.api.logger.error(`Failed to save dividend group: ${msg}`);
          errorMessages.push(msg);
        }
      }

      if (totalErrors > 0) {
        const detail =
          errorMessages.length > 0
            ? `\n${errorMessages.slice(0, 3).join("\n")}`
            : "";
        ctx.api.toast.warning(
          `${totalCreated} added, ${totalErrors} failed${detail}`,
        );
      } else {
        ctx.api.toast.success(
          `${totalCreated} dividend${totalCreated !== 1 ? "s" : ""} added`,
        );
      }

      if (byAccount.size > 0) {
        queryClient.invalidateQueries({ queryKey: [QueryKeys.ACTIVITIES] });
        queryClient.invalidateQueries({
          queryKey: [MARKET_DIVIDENDS_QUERY_KEY],
        });
      }
    } finally {
      setSaving(false);
    }
  };

  return { save, saving };
}

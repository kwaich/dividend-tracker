// @vitest-environment jsdom
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { AddonContext } from "@wealthfolio/addon-sdk";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDividendSuggestions } from "../hooks/use-dividend-suggestions";
import { useExistingDividends } from "../hooks/use-existing-dividends";
import { useIsMobile } from "@wealthfolio/ui";
import DividendSuggestions from "./suggestions";

vi.mock("@wealthfolio/ui", async () => {
  const mock = await import("../test-utils/mock-wealthfolio-ui");
  return {
    ...mock,
    useIsMobile: vi.fn(() => false),
  };
});

vi.mock("../hooks/use-dividend-suggestions", () => ({
  useDividendSuggestions: vi.fn(),
}));

vi.mock("../hooks/use-existing-dividends", () => ({
  useExistingDividends: vi.fn(),
}));

function makeCtx(): AddonContext {
  return {
    api: {
      activities: {
        saveMany: vi.fn().mockResolvedValue({ created: [], errors: [] }),
      },
      logger: {
        debug: vi.fn(),
        info: vi.fn(),
        warn: vi.fn(),
        error: vi.fn(),
        trace: vi.fn(),
      },
      toast: {
        success: vi.fn(),
        error: vi.fn(),
        warning: vi.fn(),
        info: vi.fn(),
      },
    },
  } as unknown as AddonContext;
}

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
  );
}

const sampleSuggestion = {
  id: "s1",
  symbol: "AAPL",
  assetId: "asset-1",
  date: "2025-06-15",
  shares: 10,
  dividendPerShare: 0.25,
  amount: 2.5,
  currency: "USD",
  accountId: "acct-1",
  availableAccountIds: ["acct-1"],
};

beforeEach(() => {
  localStorage.clear();
  vi.mocked(useIsMobile).mockReturnValue(false);
  vi.mocked(useExistingDividends).mockReturnValue({
    existingDivs: [],
    isLoading: false,
  });
  vi.mocked(useDividendSuggestions).mockReturnValue({
    suggestions: [],
    isLoading: false,
    accountNameMap: new Map([["acct-1", "Main"]]),
    errors: [],
  });
});

afterEach(() => {
  cleanup();
});

describe("DividendSuggestions", () => {
  it("keeps Refresh, Match days, and Withholding % accessible when no dividends are found", () => {
    const ctx = makeCtx();
    renderWithQuery(<DividendSuggestions ctx={ctx} />);

    expect(screen.getByText("No dividends found.")).toBeInTheDocument();
    expect(screen.getByLabelText("Match days")).toBeInTheDocument();
    expect(screen.getByLabelText("Withholding %")).toBeInTheDocument();

    const refreshBtn = screen.getByRole("button", {
      name: "Refresh suggestions",
    });
    fireEvent.click(refreshBtn);
    expect(ctx.api.logger.info).toHaveBeenCalledWith(
      "Refreshing dividend suggestions",
    );
  });

  it("keeps mobile date preset highlighted after reopening the filter sheet", () => {
    vi.mocked(useIsMobile).mockReturnValue(true);
    vi.mocked(useDividendSuggestions).mockReturnValue({
      suggestions: [sampleSuggestion],
      isLoading: false,
      accountNameMap: new Map([["acct-1", "Main"]]),
      errors: [],
    });

    renderWithQuery(<DividendSuggestions ctx={makeCtx()} />);

    fireEvent.click(screen.getByRole("button", { name: "Filter dividends" }));
    fireEvent.click(screen.getByRole("button", { name: "Last 3 months" }));
    fireEvent.click(screen.getByRole("button", { name: "Done" }));

    fireEvent.click(screen.getByRole("button", { name: "Filter dividends" }));
    expect(
      screen.getByRole("button", { name: "Last 3 months" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("disables Save in mobile edit sheet for invalid amounts", () => {
    vi.mocked(useIsMobile).mockReturnValue(true);
    vi.mocked(useDividendSuggestions).mockReturnValue({
      suggestions: [sampleSuggestion],
      isLoading: false,
      accountNameMap: new Map([["acct-1", "Main"]]),
      errors: [],
    });

    renderWithQuery(<DividendSuggestions ctx={makeCtx()} />);

    fireEvent.click(screen.getByRole("button", { name: /AAPL/ }));
    const amountInput = screen.getByLabelText(/Amount/);
    const saveButton = screen.getByRole("button", { name: "Save" });

    expect(saveButton).not.toBeDisabled();

    fireEvent.change(amountInput, { target: { value: "0" } });
    expect(saveButton).toBeDisabled();
    expect(
      screen.getByText("Enter an amount greater than 0."),
    ).toBeInTheDocument();

    fireEvent.change(amountInput, { target: { value: "-3" } });
    expect(saveButton).toBeDisabled();

    fireEvent.change(amountInput, { target: { value: "" } });
    expect(saveButton).toBeDisabled();

    fireEvent.change(amountInput, { target: { value: "4.25" } });
    expect(saveButton).not.toBeDisabled();
  });

  it("auto-selects new rows on initial load and when row sets change", () => {
    const secondSuggestion = {
      ...sampleSuggestion,
      id: "s2",
      symbol: "MSFT",
      assetId: "asset-2",
    };

    vi.mocked(useDividendSuggestions).mockReturnValue({
      suggestions: [sampleSuggestion],
      isLoading: false,
      accountNameMap: new Map([["acct-1", "Main"]]),
      errors: [],
    });

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const ctx = makeCtx();
    const { rerender } = render(
      <QueryClientProvider client={client}>
        <DividendSuggestions ctx={ctx} />
      </QueryClientProvider>,
    );

    expect(screen.getByText(/Add Selected \(1\)/)).toBeInTheDocument();

    vi.mocked(useDividendSuggestions).mockReturnValue({
      suggestions: [sampleSuggestion, secondSuggestion],
      isLoading: false,
      accountNameMap: new Map([["acct-1", "Main"]]),
      errors: [],
    });
    rerender(
      <QueryClientProvider client={client}>
        <DividendSuggestions ctx={ctx} />
      </QueryClientProvider>,
    );

    expect(screen.getByText(/Add Selected \(2\)/)).toBeInTheDocument();

    vi.mocked(useDividendSuggestions).mockReturnValue({
      suggestions: [secondSuggestion],
      isLoading: false,
      accountNameMap: new Map([["acct-1", "Main"]]),
      errors: [],
    });
    rerender(
      <QueryClientProvider client={client}>
        <DividendSuggestions ctx={ctx} />
      </QueryClientProvider>,
    );

    expect(screen.getByText(/Add Selected \(1\)/)).toBeInTheDocument();
  });

  it("shows refresh toast even while an unrelated host query is fetching", async () => {
    vi.mocked(useDividendSuggestions).mockReturnValue({
      suggestions: [sampleSuggestion],
      isLoading: false,
      accountNameMap: new Map([["acct-1", "Main"]]),
      errors: [],
    });

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const fetchDividends = vi.fn().mockResolvedValue([]);
    // Mount an active suggestion-query observer so Refresh triggers a real refetch cycle.
    function ActiveSuggestionQuery() {
      useQuery({
        queryKey: ["market-dividends", "asset-1"],
        queryFn: fetchDividends,
      });
      return null;
    }

    const ctx = makeCtx();
    render(
      <QueryClientProvider client={client}>
        <ActiveSuggestionQuery />
        <DividendSuggestions ctx={ctx} />
      </QueryClientProvider>,
    );

    await waitFor(() => expect(fetchDividends).toHaveBeenCalledTimes(1));

    // Start an unrelated host query that never resolves.
    void client.fetchQuery({
      queryKey: ["quotes", "AAPL"],
      queryFn: () => new Promise(() => undefined),
    });

    fireEvent.click(
      screen.getByRole("button", { name: "Refresh suggestions" }),
    );
    await waitFor(() => {
      expect(fetchDividends).toHaveBeenCalledTimes(2);
      expect(ctx.api.toast.success).toHaveBeenCalledWith(
        "Refreshed: 1 new suggestion",
      );
    });
  });

  it("disambiguates duplicate ticker symbols in the error banner", () => {
    vi.mocked(useDividendSuggestions).mockReturnValue({
      suggestions: [],
      isLoading: false,
      accountNameMap: new Map([["acct-1", "Main"]]),
      errors: [
        {
          symbol: "ABC",
          assetId: "abc-nyse",
          exchangeMic: "XNYS",
          error: new Error("boom"),
        },
        {
          symbol: "ABC",
          assetId: "abc-tsx",
          exchangeMic: "XTSE",
          error: new Error("boom"),
        },
      ],
    });

    renderWithQuery(<DividendSuggestions ctx={makeCtx()} />);
    expect(
      screen.getByText(
        /Failed to fetch dividend data for: ABC \(XNYS\), ABC \(XTSE\)\./,
      ),
    ).toBeInTheDocument();
  });
});

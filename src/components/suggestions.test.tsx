import { useQuery } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { ActivityDetails } from "@wealthfolio/addon-sdk";
import { useBalancePrivacy, useIsMobile } from "@wealthfolio/ui";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useDividendSuggestions } from "../hooks/use-dividend-suggestions";
import { useExistingDividends } from "../hooks/use-existing-dividends";
import { MATCH_WINDOW_STORAGE_KEY } from "../lib/is-duplicate";
import { WITHHOLDING_RATE_STORAGE_KEY } from "../lib/withholding";
import { lastDataGridProps } from "../test-utils/mock-wealthfolio-ui";
import {
  createMockContext,
  createTestQueryClient,
  renderWithQuery,
} from "../test-utils/test-helpers";
import type { DividendRow } from "../types";
import DividendSuggestions from "./suggestions";

vi.mock("@wealthfolio/ui", async () => {
  const mock = await import("../test-utils/mock-wealthfolio-ui");
  return {
    ...mock,
    useIsMobile: vi.fn(() => false),
    useBalancePrivacy: vi.fn(() => ({ isBalanceHidden: false })),
  };
});

vi.mock("../hooks/use-dividend-suggestions", () => ({
  useDividendSuggestions: vi.fn(),
}));

vi.mock("../hooks/use-existing-dividends", () => ({
  useExistingDividends: vi.fn(),
}));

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
  availableAccountIds: ["acct-1", "acct-2"],
};

const secondSuggestion = {
  id: "s2",
  symbol: "MSFT",
  assetId: "asset-2",
  date: "2025-05-01",
  shares: 4,
  dividendPerShare: 0.75,
  amount: 3.0,
  currency: "USD",
  accountId: "acct-2",
  availableAccountIds: ["acct-2"],
};

function makeExisting(
  overrides: Partial<ActivityDetails> = {},
): ActivityDetails {
  return {
    id: "ex-1",
    activityType: "DIVIDEND",
    date: new Date("2025-06-10T00:00:00Z"),
    quantity: null,
    unitPrice: null,
    amount: "12.50",
    fee: null,
    currency: "USD",
    tax: "1.50",
    needsReview: false,
    createdAt: new Date("2025-06-10T00:00:00Z"),
    updatedAt: new Date("2025-06-10T00:00:00Z"),
    accountId: "acct-1",
    accountName: "Main",
    accountCurrency: "USD",
    assetId: "asset-3",
    assetSymbol: "KO",
    comment: null,
    ...overrides,
  } as ActivityDetails;
}

const defaultAccounts = new Map([
  ["acct-1", "Main"],
  ["acct-2", "TFSA"],
]);

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  vi.mocked(useIsMobile).mockReturnValue(false);
  vi.mocked(useBalancePrivacy).mockReturnValue({
    isBalanceHidden: false,
    toggleBalanceVisibility: vi.fn(),
  });
  vi.mocked(useExistingDividends).mockReturnValue({
    existingDivs: [],
    isLoading: false,
  });
  vi.mocked(useDividendSuggestions).mockReturnValue({
    suggestions: [],
    isLoading: false,
    accountNameMap: defaultAccounts,
    errors: [],
  });
});

describe("DividendSuggestions", () => {
  it("keeps Refresh, Match days, and Withholding % accessible when no dividends are found", () => {
    const ctx = createMockContext();
    renderWithQuery(<DividendSuggestions ctx={ctx} />);

    expect(screen.getByText("No dividends found.")).toBeInTheDocument();
    expect(screen.getByLabelText("Match days")).toBeInTheDocument();
    expect(screen.getByLabelText("Withholding %")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Refresh suggestions" }),
    );
    expect(ctx.api.logger.info).toHaveBeenCalledWith(
      "Refreshing dividend suggestions",
    );
  });

  it("shows loading state alongside error banner and lets Retry invalidate market dividends", () => {
    vi.mocked(useDividendSuggestions).mockReturnValue({
      suggestions: [],
      isLoading: true,
      accountNameMap: defaultAccounts,
      errors: [
        { symbol: "AAPL", assetId: "asset-1", error: new Error("timeout") },
      ],
    });

    const ctx = createMockContext();
    const { client } = renderWithQuery(<DividendSuggestions ctx={ctx} />);
    const invalidateSpy = vi.spyOn(client, "invalidateQueries");

    expect(screen.getByText("Loading dividend data...")).toBeInTheDocument();
    expect(
      screen.getByText(/Failed to fetch dividend data for: AAPL\./),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(ctx.api.logger.info).toHaveBeenCalledWith(
      "Retrying dividend fetch for: AAPL",
    );
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ["market-dividends"],
    });
  });

  it("shows refresh warning toast when errors are present after refresh", async () => {
    vi.mocked(useDividendSuggestions).mockReturnValue({
      suggestions: [sampleSuggestion],
      isLoading: false,
      accountNameMap: defaultAccounts,
      errors: [{ symbol: "FAIL", assetId: "fail-1", error: new Error("boom") }],
    });

    const client = createTestQueryClient();
    const fetchDividends = vi.fn().mockResolvedValue([]);
    function ActiveSuggestionQuery() {
      useQuery({
        queryKey: ["market-dividends", "asset-1"],
        queryFn: fetchDividends,
      });
      return null;
    }

    const ctx = createMockContext();
    renderWithQuery(
      <>
        <ActiveSuggestionQuery />
        <DividendSuggestions ctx={ctx} />
      </>,
      client,
    );

    await waitFor(() => expect(fetchDividends).toHaveBeenCalledTimes(1));

    fireEvent.click(
      screen.getByRole("button", { name: "Refresh suggestions" }),
    );
    await waitFor(() => {
      expect(fetchDividends).toHaveBeenCalledTimes(2);
      expect(ctx.api.toast.warning).toHaveBeenCalledWith(
        "Refreshed: 1 new suggestion, 1 failed",
      );
    });
  });

  it("keeps mobile date preset highlighted after reopening the filter sheet", () => {
    vi.mocked(useIsMobile).mockReturnValue(true);
    vi.mocked(useDividendSuggestions).mockReturnValue({
      suggestions: [sampleSuggestion],
      isLoading: false,
      accountNameMap: defaultAccounts,
      errors: [],
    });

    renderWithQuery(<DividendSuggestions ctx={createMockContext()} />);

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
      accountNameMap: defaultAccounts,
      errors: [],
    });

    renderWithQuery(<DividendSuggestions ctx={createMockContext()} />);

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
    vi.mocked(useDividendSuggestions).mockReturnValue({
      suggestions: [sampleSuggestion],
      isLoading: false,
      accountNameMap: defaultAccounts,
      errors: [],
    });

    const ctx = createMockContext();
    const { rerender } = renderWithQuery(<DividendSuggestions ctx={ctx} />);

    expect(screen.getByText(/Add Selected \(1\)/)).toBeInTheDocument();

    vi.mocked(useDividendSuggestions).mockReturnValue({
      suggestions: [sampleSuggestion, secondSuggestion],
      isLoading: false,
      accountNameMap: defaultAccounts,
      errors: [],
    });
    rerender(<DividendSuggestions ctx={ctx} />);

    expect(screen.getByText(/Add Selected \(2\)/)).toBeInTheDocument();

    vi.mocked(useDividendSuggestions).mockReturnValue({
      suggestions: [secondSuggestion],
      isLoading: false,
      accountNameMap: defaultAccounts,
      errors: [],
    });
    rerender(<DividendSuggestions ctx={ctx} />);

    expect(screen.getByText(/Add Selected \(1\)/)).toBeInTheDocument();
  });

  it("shows refresh toast even while an unrelated host query is fetching", async () => {
    vi.mocked(useDividendSuggestions).mockReturnValue({
      suggestions: [sampleSuggestion],
      isLoading: false,
      accountNameMap: defaultAccounts,
      errors: [],
    });

    const client = createTestQueryClient();
    const fetchDividends = vi.fn().mockResolvedValue([]);
    function ActiveSuggestionQuery() {
      useQuery({
        queryKey: ["market-dividends", "asset-1"],
        queryFn: fetchDividends,
      });
      return null;
    }

    const ctx = createMockContext();
    renderWithQuery(
      <>
        <ActiveSuggestionQuery />
        <DividendSuggestions ctx={ctx} />
      </>,
      client,
    );

    await waitFor(() => expect(fetchDividends).toHaveBeenCalledTimes(1));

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
      accountNameMap: defaultAccounts,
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

    renderWithQuery(<DividendSuggestions ctx={createMockContext()} />);
    expect(
      screen.getByText(
        /Failed to fetch dividend data for: ABC \(XNYS\), ABC \(XTSE\)\./,
      ),
    ).toBeInTheDocument();
  });

  it("renders desktop grid cells, cell state, account options, selection, and privacy masking", () => {
    vi.mocked(useDividendSuggestions).mockReturnValue({
      suggestions: [sampleSuggestion],
      isLoading: false,
      accountNameMap: defaultAccounts,
      errors: [],
    });
    vi.mocked(useExistingDividends).mockReturnValue({
      existingDivs: [
        makeExisting({ id: "ex-1", tax: "1.50" }),
        makeExisting({
          id: "ex-2",
          assetSymbol: "JNJ",
          date: new Date("2025-06-05T00:00:00Z"),
          tax: null,
        }),
      ],
      isLoading: false,
    });

    const ctx = createMockContext();
    const { rerender } = renderWithQuery(<DividendSuggestions ctx={ctx} />);

    const grid = screen.getByTestId("data-grid");
    const newRowEl = grid.querySelector<HTMLElement>(
      'tr[data-row-id="new-s1"]',
    )!;
    const existingRowEl = grid.querySelector<HTMLElement>(
      'tr[data-row-id="existing-ex-1"]',
    )!;
    const existingNoTaxRowEl = grid.querySelector<HTMLElement>(
      'tr[data-row-id="existing-ex-2"]',
    )!;

    expect(within(newRowEl).getByText("10")).toBeInTheDocument();
    expect(within(newRowEl).getByText("0.2500")).toBeInTheDocument();
    expect(newRowEl.querySelector('[data-column-id="symbol"]')).toHaveAttribute(
      "data-cell-state",
      "",
    );
    expect(
      newRowEl.querySelector('[data-column-id="accountId"]'),
    ).toHaveAttribute("data-options", "acct-1,acct-2");
    expect(
      newRowEl.querySelector('[data-column-id="currency"]'),
    ).toHaveAttribute("data-options", "USD,EUR");

    expect(
      existingRowEl.querySelector('[data-column-id="symbol"]'),
    ).toHaveAttribute("data-cell-state", "success");
    expect(within(existingRowEl).getByText("USD:12.50")).toBeInTheDocument();
    expect(within(existingRowEl).getByText("USD:1.50")).toBeInTheDocument();
    expect(within(existingRowEl).getByText("Main")).toBeInTheDocument();
    expect(
      within(existingRowEl).getByRole("checkbox", { name: "Select row" }),
    ).toBeDisabled();
    expect(
      existingNoTaxRowEl.querySelector('[data-column-id="tax"]'),
    ).toHaveTextContent("—");

    // Toggle row selection and select-all checkbox
    const newRowCheckbox = within(newRowEl).getByRole("checkbox", {
      name: "Select row",
    });
    expect(newRowCheckbox).toBeChecked();
    fireEvent.click(newRowCheckbox);
    expect(newRowCheckbox).not.toBeChecked();

    const selectAll = screen.getByRole("checkbox", {
      name: "Select all rows",
    });
    fireEvent.click(selectAll);
    expect(newRowCheckbox).toBeChecked();

    // Privacy mode masks existing amounts and taxes
    vi.mocked(useBalancePrivacy).mockReturnValue({
      isBalanceHidden: true,
      toggleBalanceVisibility: vi.fn(),
    });
    rerender(<DividendSuggestions ctx={ctx} />);
    expect(screen.getAllByText("••••").length).toBeGreaterThanOrEqual(2);
  });

  it("filters desktop grid via search, faceted filters, date presets, custom dates, and Reset", () => {
    vi.mocked(useDividendSuggestions).mockReturnValue({
      suggestions: [sampleSuggestion, secondSuggestion],
      isLoading: false,
      accountNameMap: defaultAccounts,
      errors: [],
    });
    vi.mocked(useExistingDividends).mockReturnValue({
      existingDivs: [makeExisting({ id: "ex-1", assetSymbol: "KO" })],
      isLoading: false,
    });

    const { container } = renderWithQuery(
      <DividendSuggestions ctx={createMockContext()} />,
    );

    const grid = screen.getByTestId("data-grid");
    const rowCount = () => grid.querySelectorAll("tbody tr").length;
    expect(rowCount()).toBe(3);

    // Search by symbol and by account name
    const searchInput = screen.getByPlaceholderText("Search...");
    fireEvent.change(searchInput, { target: { value: "tfsa" } });
    expect(rowCount()).toBe(1);
    expect(grid.querySelector("tbody tr")?.getAttribute("data-row-id")).toBe(
      "new-s2",
    );

    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(rowCount()).toBe(3);

    // Faceted filters
    fireEvent.click(screen.getByRole("button", { name: "Status: Existing" }));
    expect(rowCount()).toBe(1);
    fireEvent.click(screen.getByRole("button", { name: "Status: Existing" }));
    expect(rowCount()).toBe(3);

    fireEvent.click(screen.getByRole("button", { name: "Symbol: AAPL" }));
    expect(rowCount()).toBe(1);
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(rowCount()).toBe(3);

    fireEvent.click(screen.getByRole("button", { name: "Account: Main" }));
    expect(rowCount()).toBe(2);
    expect(grid.querySelector('tr[data-row-id="new-s2"]')).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(rowCount()).toBe(3);

    // Date presets and custom From/To inputs
    fireEvent.click(screen.getByRole("button", { name: "Last month" }));
    expect(screen.getByRole("button", { name: "Last month" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    const dateInputs = container.querySelectorAll('input[type="date"]');
    fireEvent.change(dateInputs[0], { target: { value: "2025-06-01" } });
    fireEvent.change(dateInputs[1], { target: { value: "2025-06-30" } });
    expect(rowCount()).toBe(2);

    fireEvent.change(dateInputs[0], { target: { value: "" } });
    fireEvent.change(dateInputs[1], { target: { value: "" } });
    expect(rowCount()).toBe(3);
  });

  it("persists withholding rate and match window, tracks tax overrides, and saves only selected new rows", async () => {
    const saveMany = vi.fn().mockResolvedValue({ created: [{}], errors: [] });
    const ctx = createMockContext({ activities: { saveMany } });

    vi.mocked(useDividendSuggestions).mockReturnValue({
      suggestions: [sampleSuggestion],
      isLoading: false,
      accountNameMap: defaultAccounts,
      errors: [],
    });
    vi.mocked(useExistingDividends).mockReturnValue({
      existingDivs: [makeExisting({ id: "ex-1" })],
      isLoading: false,
    });

    renderWithQuery(<DividendSuggestions ctx={ctx} />);

    // Commit match window and withholding rate
    const matchInput = screen.getByLabelText("Match days");
    fireEvent.change(matchInput, { target: { value: "7" } });
    fireEvent.blur(matchInput);
    expect(localStorage.getItem(MATCH_WINDOW_STORAGE_KEY)).toBe("7");

    fireEvent.change(screen.getByLabelText("Withholding %"), {
      target: { value: "10" },
    });
    expect(localStorage.getItem(WITHHOLDING_RATE_STORAGE_KEY)).toBe("10");

    // 1) Editing amount on a new row re-derives tax (10% of 10 = 1.00) without setting taxOverride
    const currentRows = lastDataGridProps!
      .table!.getCoreRowModel()
      .rows.map((r) => r.original as DividendRow);
    act(() => {
      lastDataGridProps!.onDataChange!(
        currentRows.map((r) => (r.id === "new-s1" ? { ...r, amount: 10 } : r)),
      );
    });
    expect(
      (
        lastDataGridProps!
          .table!.getRowModel()
          .rows.find((r) => r.id === "new-s1")!.original as DividendRow
      ).tax,
    ).toBe(1);

    // 2) Editing tax directly sets taxOverride
    const updatedRows = lastDataGridProps!
      .table!.getCoreRowModel()
      .rows.map((r) => r.original as DividendRow);
    act(() => {
      lastDataGridProps!.onDataChange!(
        updatedRows.map((r) => (r.id === "new-s1" ? { ...r, tax: 2.75 } : r)),
      );
    });
    expect(
      (
        lastDataGridProps!
          .table!.getRowModel()
          .rows.find((r) => r.id === "new-s1")!.original as DividendRow
      ).tax,
    ).toBe(2.75);

    // Save sends only selected new row with updated amount & overridden tax
    fireEvent.click(screen.getByRole("button", { name: /Add Selected \(1\)/ }));
    await waitFor(() => expect(saveMany).toHaveBeenCalledTimes(1));
    expect(saveMany).toHaveBeenCalledWith({
      creates: [
        expect.objectContaining({
          accountId: "acct-1",
          amount: 10,
          tax: 2.75,
        }),
      ],
    });
  });

  it("supports mobile rows (existing, tax, privacy), filter sheet toggles, and edit sheet save", () => {
    vi.mocked(useIsMobile).mockReturnValue(true);
    vi.mocked(useBalancePrivacy).mockReturnValue({
      isBalanceHidden: false,
      toggleBalanceVisibility: vi.fn(),
    });
    vi.mocked(useDividendSuggestions).mockReturnValue({
      suggestions: [sampleSuggestion, secondSuggestion],
      isLoading: false,
      accountNameMap: defaultAccounts,
      errors: [],
    });
    vi.mocked(useExistingDividends).mockReturnValue({
      existingDivs: [makeExisting({ id: "ex-1", tax: "1.50" })],
      isLoading: false,
    });

    const ctx = createMockContext();
    const { rerender } = renderWithQuery(<DividendSuggestions ctx={ctx} />);

    // Existing row shows tax and has disabled checkbox
    expect(screen.getByText("−USD:1.50")).toBeInTheDocument();
    const checkboxes = screen.getAllByRole("checkbox", { name: "Select row" });
    expect(checkboxes.some((c) => (c as HTMLInputElement).disabled)).toBe(true);

    // Toggle a selectable row checkbox
    const enabledCb = checkboxes.find(
      (c) => !(c as HTMLInputElement).disabled,
    )!;
    fireEvent.click(enabledCb);
    expect(enabledCb).not.toBeChecked();
    fireEvent.click(enabledCb);
    expect(enabledCb).toBeChecked();

    // Open mobile filter sheet, toggle options & resets, set custom dates, and apply
    fireEvent.click(screen.getByRole("button", { name: "Filter dividends" }));
    const dialog = screen.getByRole("dialog");

    const statusNewBtn = within(dialog).getByRole("button", { name: "New" });
    const statusAllBtn = within(dialog).getByRole("button", { name: "All" });
    fireEvent.click(statusNewBtn);
    expect(statusNewBtn).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(statusAllBtn);
    expect(statusAllBtn).toHaveAttribute("aria-pressed", "true");
    expect(statusNewBtn).toHaveAttribute("aria-pressed", "false");

    const symbolAaplBtn = within(dialog).getByRole("button", { name: "AAPL" });
    const symbolAllBtn = within(dialog).getByRole("button", {
      name: "All Symbols",
    });
    fireEvent.click(symbolAaplBtn);
    expect(symbolAaplBtn).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(symbolAaplBtn);
    expect(symbolAaplBtn).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(symbolAllBtn);
    expect(symbolAllBtn).toHaveAttribute("aria-pressed", "true");

    const accountMainBtn = within(dialog).getByRole("button", { name: "Main" });
    const accountAllBtn = within(dialog).getByRole("button", {
      name: "All Accounts",
    });
    fireEvent.click(accountMainBtn);
    expect(accountMainBtn).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(accountMainBtn);
    expect(accountMainBtn).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(accountAllBtn);
    expect(accountAllBtn).toHaveAttribute("aria-pressed", "true");

    const lastSixBtn = within(dialog).getByRole("button", {
      name: "Last 6 months",
    });
    const allDatesBtn = within(dialog).getByRole("button", {
      name: "All Dates",
    });
    fireEvent.click(lastSixBtn);
    expect(lastSixBtn).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(allDatesBtn);
    expect(allDatesBtn).toHaveAttribute("aria-pressed", "true");

    const sheetDateInputs = dialog.querySelectorAll('input[type="date"]');
    fireEvent.change(sheetDateInputs[0], { target: { value: "2025-06-01" } });
    fireEvent.change(sheetDateInputs[1], { target: { value: "2025-06-30" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Done" }));

    // Custom June range filters out MSFT (2025-05-01) while keeping AAPL and KO
    expect(screen.queryByText("MSFT")).not.toBeInTheDocument();
    expect(screen.getByText("AAPL")).toBeInTheDocument();
    expect(screen.getByText("KO")).toBeInTheDocument();

    // Edit sheet: update account, currency, amount, tax override, pay date, and save
    fireEvent.click(screen.getByRole("button", { name: /AAPL/ }));
    const editDialog = screen.getByRole("dialog");
    fireEvent.click(within(editDialog).getByRole("option", { name: "TFSA" }));
    fireEvent.change(within(editDialog).getByLabelText("Payout currency"), {
      target: { value: "EUR" },
    });
    fireEvent.change(within(editDialog).getByLabelText(/Amount/), {
      target: { value: "9.5" },
    });

    const editTaxInput = editDialog.querySelectorAll('input[type="number"]')[1];
    fireEvent.change(editTaxInput, { target: { value: "1.25" } });
    fireEvent.change(editTaxInput, { target: { value: "" } });
    fireEvent.change(editTaxInput, { target: { value: "0.95" } });

    const editPayDateInput = editDialog.querySelector('input[type="date"]')!;
    fireEvent.change(editPayDateInput, { target: { value: "2025-06-20" } });
    fireEvent.change(editPayDateInput, { target: { value: "" } });

    fireEvent.click(within(editDialog).getByRole("button", { name: "Save" }));
    expect(screen.getByText("EUR:9.50")).toBeInTheDocument();
    expect(screen.getByText("−EUR:0.95")).toBeInTheDocument();
    expect(screen.getByText("TFSA")).toBeInTheDocument();

    // Balance privacy hides values on mobile
    vi.mocked(useBalancePrivacy).mockReturnValue({
      isBalanceHidden: true,
      toggleBalanceVisibility: vi.fn(),
    });
    rerender(<DividendSuggestions ctx={ctx} />);
    expect(screen.getAllByText("••••").length).toBeGreaterThanOrEqual(1);
  });
});

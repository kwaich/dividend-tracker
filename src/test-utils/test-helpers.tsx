import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { AddonContext } from "@wealthfolio/addon-sdk";
import type { ReactElement, ReactNode } from "react";
import { vi } from "vitest";

export function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        retryDelay: 0,
      },
    },
  });
}

export function createQueryWrapper(client = createTestQueryClient()) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
}

export function renderWithQuery(
  ui: ReactElement,
  client = createTestQueryClient(),
) {
  const { wrapper } = createQueryWrapper(client);
  const result = render(ui, { wrapper });
  return { ...result, client };
}

export interface MockContextOverrides {
  accounts?: Partial<AddonContext["api"]["accounts"]>;
  portfolio?: Partial<AddonContext["api"]["portfolio"]>;
  activities?: Partial<AddonContext["api"]["activities"]>;
  assets?: Partial<AddonContext["api"]["assets"]>;
  market?: Partial<AddonContext["api"]["market"]>;
  logger?: Partial<AddonContext["api"]["logger"]>;
  toast?: Partial<AddonContext["api"]["toast"]>;
  query?: Partial<AddonContext["api"]["query"]>;
  sidebar?: Partial<AddonContext["sidebar"]>;
  router?: Partial<AddonContext["router"]>;
  onDisable?: AddonContext["onDisable"];
}

export function createMockContext(
  overrides: MockContextOverrides = {},
): AddonContext {
  return {
    api: {
      accounts: {
        getAll: vi.fn().mockResolvedValue([]),
        ...overrides.accounts,
      },
      portfolio: {
        getHoldings: vi.fn().mockResolvedValue([]),
        ...overrides.portfolio,
      },
      activities: {
        search: vi
          .fn()
          .mockResolvedValue({ data: [], meta: { totalRowCount: 0 } }),
        saveMany: vi.fn().mockResolvedValue({ created: [], errors: [] }),
        ...overrides.activities,
      },
      assets: {
        getProfile: vi.fn().mockResolvedValue({}),
        ...overrides.assets,
      },
      market: {
        fetchDividends: vi.fn().mockResolvedValue([]),
        ...overrides.market,
      },
      logger: {
        debug: vi.fn(),
        info: vi.fn(),
        warn: vi.fn(),
        error: vi.fn(),
        trace: vi.fn(),
        ...overrides.logger,
      },
      toast: {
        success: vi.fn(),
        error: vi.fn(),
        warning: vi.fn(),
        info: vi.fn(),
        ...overrides.toast,
      },
      query: {
        getClient: vi.fn().mockReturnValue(createTestQueryClient()),
        invalidateQueries: vi.fn(),
        refetchQueries: vi.fn(),
        ...overrides.query,
      },
    },
    sidebar: {
      addItem: vi.fn(),
      ...overrides.sidebar,
    },
    router: {
      add: vi.fn(),
      ...overrides.router,
    },
    onDisable: overrides.onDisable ?? vi.fn(),
  } as unknown as AddonContext;
}

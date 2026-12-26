# Changelog

All notable changes to the dividend-tracker addon will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed

- Keep `accountName` in sync when changing a new suggestion's account in the
  desktop grid or mobile edit sheet.

## [1.5.1] - 2026-12-26

### Fixed

- Parse `ex-date:YYYY-MM-DD` comments as UTC midnight in duplicate detection so
  window boundaries match UTC market dividend timestamps across timezones.
- Paginate position-activity queries in 1,000-row pages instead of truncating at
  5,000 rows, and guard pagination loops when `res.meta` is absent.
- Validate dividend amounts (finite and > 0) before saving, fall back from an
  empty `payDate` string to the ex-date, and invalidate using
  `QueryKeys.ACTIVITIES`.
- Memoize account holdings with `useQueries` `combine` and fix stale fallback
  symbols on profile refetch in `useExistingDividends`.
- Scope `useIsFetching` to this addon's query keys so unrelated host background
  fetches don't stall refresh toasts, spin the refresh icon, or trigger
  duplicate completion logs.
- Keep `localData` and `dataKey` synchronized in `useLocalDividendData`, refresh
  updated existing rows in place while preserving unsaved new-row edits, and
  re-sort when an existing row's date changes.
- Recreate the React root in `addon.tsx` if the host passes a new `routeRoot`
  container element.
- Keep `Match days`, `Withholding %`, and `Refresh` accessible when no dividends
  are found; highlight active date presets by calendar day on both desktop and
  mobile; validate mobile edit amounts; use semantic buttons and `aria-label`s
  for refresh, row edit, and mobile filter options.
- Disambiguate duplicate ticker symbols in the fetch-error banner using exchange
  MIC (or asset ID).

### Changed

- Remove unused `settings.get` permission from `manifest.json`.
- Remove nonexistent `assets/` directory from the `package` zip script (and
  exclude nested `dist/*.zip`), and remove stale monorepo paths from
  `tsconfig.json`.
- Update `AGENTS.md` addon lifecycle docs and `README.md` toolbar wording.
- Promote `react-hooks/rules-of-hooks` and `@tanstack/query/exhaustive-deps` to
  `error`, enforce `--max-warnings 0` in `pnpm lint`, and clear the remaining
  warnings (removing obsolete `as any` casts in `suggestions.tsx` and using
  `vi.fn()` stubs in `test-setup.ts`).

## [1.5.0] - 2026-12-26

### Added

- Configurable payout currency for new dividend suggestions in both the desktop
  grid and mobile editor. The security's quote currency remains the default,
  and changing currency leaves the amount and tax numbers unchanged so they can
  be entered directly from a broker statement (#14).

### Fixed

- Dividend eligibility now uses the share count held before the ex-dividend
  date rather than including trades executed on the ex-date itself (#13).

## [1.4.0] - 2026-10-22

### Changed

- The match window now looks forward from the ex-date, since brokers record
  dividends on the pay date. "Match days" (renamed from "Match ±days") sets how
  many days after the ex-date an existing activity can fall; at most 3 days
  before the ex-date are allowed. The limit is raised from 14 to 31 days so
  long pay-date lags can be matched (#10).

## [1.3.1] - 2026-10-16

### Added

- Configurable match window for duplicate detection. A "Match ±days" field
  next to the withholding rate sets how many days apart a suggested dividend
  and an existing activity can be and still count as the same payment
  (1–14, default 3). Useful when broker dates differ from the ex-date by more
  than 3 days. The setting is remembered between sessions (#10).

## [1.3.0] - 2026-07-11

### Added

- Withholding tax for suggested dividends. Enter a withholding rate (%) above
  the suggestions table to pre-fill each new row's tax as `amount × rate`; each
  row's tax stays individually editable. Saved dividends keep the gross amount
  and record the withholding in the activity's tax field, so the host credits
  the net cash. The last-used rate is remembered between sessions.
- Refresh activity is now visible. Clicking Refresh or Retry is logged, and a
  summary is logged each time fetching finishes (eligible holdings, holdings
  with dividends, suggestion count, failed symbols). A toast after each
  refresh click shows the new suggestion count (#9).

## [1.2.0] - 2026-07-08

### Fixed

- Saved dividends now flip to "existing" without reloading the page. In the
  Wealthfolio 3.6 iframe sandbox, query invalidations went to the host's query
  cache instead of the addon's own, so the table never refreshed after saving.
- Refresh and Retry now actually update the table: market dividends, asset
  profiles, and position activities ignored refetched data once initially
  loaded.
- "Refresh suggestions" refreshes all inputs (accounts, holdings, asset
  profiles, activities, and dividend data), so changes made in Wealthfolio
  itself are picked up too — and the refresh icon spins while data is being
  refetched.

### Added

- GitHub Actions CI: format check, type check, lint, build, and tests on every
  push and pull request.

### Changed

- Declared the `ui.onDisable` permission in the manifest.

## [1.1.2] - 2026-07-04

### Changed

- Updated for compatibility with Wealthfolio 3.6.0 and
  `@wealthfolio/addon-sdk` 3.6.0.
- Updated addon navigation to use the host-supported `receipt` icon token.
- Added the missing `query.invalidateQueries` permission declaration.

## [1.1.1] - 2026-06-09

### Changed

- Updated for compatibility with Wealthfolio 3.5.1. No changes to how the addon
  works.

## [1.1.0] - 2026-05-26

### Changed

- Require Wealthfolio and `@wealthfolio/addon-sdk` 3.5.0.
- Fetch dividends through the provider-neutral market data API with symbol,
  exchange, instrument type, and quote currency context.
- Update manifest permissions to declare `market-data.fetchDividends` and
  `assets.getProfile` separately.
- Fetch up to 5 years of dividend history using the Wealthfolio 3.5.0 default
  lookback.

## [1.0.0] - 2026-03-02

### Added

- Fetch up to 2 years of dividend history from Yahoo Finance (no API key required)
- Quantity timeline: reconstructs share count at each ex-date from BUY/SELL/SPLIT/TRANSFER
  activities, so only dividends you were eligible for are surfaced
- Duplicate detection with ±3 day window to handle ex-date vs. pay-date differences
- **Suggestions tab**: review missing dividends, edit amount or account inline, bulk-add
- **History tab**: browse existing DIVIDEND activities most-recent-first
- Unit tests for `quantity-timeline`, `is-duplicate`, `market-dividends`, `history-tab`,
  and `dividend-page`

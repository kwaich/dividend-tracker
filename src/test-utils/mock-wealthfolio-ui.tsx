/* eslint-disable react-refresh/only-export-components */
/**
 * Lightweight mock factory for @wealthfolio/ui components.
 * Avoids importing real Radix UI (which brings a second React instance).
 */
import { createContext, useContext, useEffect, type ReactNode } from "react";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type FilterFn,
  type InitialTableState,
  type Row,
  type Table,
} from "@tanstack/react-table";

// ── Badge ──────────────────────────────────────────────────────
export const Badge = ({
  children,
}: {
  children?: ReactNode;
  [k: string]: unknown;
}) => <span>{children}</span>;

// ── Alert ──────────────────────────────────────────────────────
export const Alert = ({ children }: { children: ReactNode }) => (
  <div role="alert">{children}</div>
);
export const AlertDescription = ({ children }: { children: ReactNode }) => (
  <p>{children}</p>
);

// ── Button ─────────────────────────────────────────────────────
export const Button = (
  props: React.ButtonHTMLAttributes<HTMLButtonElement>,
) => <button type="button" {...props} />;

// ── Checkbox ───────────────────────────────────────────────────
export const Checkbox = ({
  checked,
  onCheckedChange,
  ...props
}: {
  checked?: boolean | "indeterminate";
  onCheckedChange?: (v: boolean) => void;
  [k: string]: unknown;
}) => (
  <input
    type="checkbox"
    checked={checked === true}
    data-indeterminate={checked === "indeterminate" ? "true" : undefined}
    onChange={(e) => onCheckedChange?.(e.target.checked)}
    {...props}
  />
);

// ── Input ──────────────────────────────────────────────────────
export const Input = (props: React.InputHTMLAttributes<HTMLInputElement>) => (
  <input {...props} />
);

// ── Label ──────────────────────────────────────────────────────
export const Label = ({
  children,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) => (
  <label {...props}>{children}</label>
);

// ── CurrencyInput ──────────────────────────────────────────────
export const CurrencyInput = ({
  id,
  value,
  onChange,
}: {
  id?: string;
  value?: string;
  onChange?: (currency: string) => void;
  [k: string]: unknown;
}) => (
  <input
    id={id}
    value={value ?? ""}
    onChange={(e) => onChange?.(e.target.value)}
  />
);

// ── Select ─────────────────────────────────────────────────────
interface SelectCtx {
  value?: string;
  onValueChange?: (v: string) => void;
}
const SelectContext = createContext<SelectCtx>({});

export const Select = ({
  children,
  value,
  onValueChange,
}: {
  children: ReactNode;
  value?: string;
  onValueChange?: (v: string) => void;
}) => (
  <SelectContext.Provider value={{ value, onValueChange }}>
    {children}
  </SelectContext.Provider>
);
export const SelectTrigger = ({
  children,
  ...props
}: {
  children?: ReactNode;
  [k: string]: unknown;
}) => (
  <button type="button" role="combobox" aria-haspopup="listbox" {...props}>
    {children}
  </button>
);
export const SelectValue = ({ placeholder }: { placeholder?: string }) => (
  <span>{placeholder}</span>
);
export const SelectContent = ({ children }: { children: ReactNode }) => (
  <div>{children}</div>
);
export const SelectItem = ({
  children,
  value,
}: {
  children: ReactNode;
  value: string;
}) => {
  const { onValueChange } = useContext(SelectContext);
  return (
    <div role="option" onClick={() => onValueChange?.(value)}>
      {children}
    </div>
  );
};

// ── Sheet ──────────────────────────────────────────────────────
export const Sheet = ({
  children,
  open,
}: {
  children: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) => (open ? <div role="dialog">{children}</div> : null);
export const SheetContent = ({ children }: { children: ReactNode }) => (
  <div>{children}</div>
);
export const SheetHeader = ({ children }: { children: ReactNode }) => (
  <div>{children}</div>
);
export const SheetTitle = ({ children }: { children: ReactNode }) => (
  <h2>{children}</h2>
);
export const SheetFooter = ({ children }: { children: ReactNode }) => (
  <div>{children}</div>
);

// ── Popover / Tooltip / Misc ───────────────────────────────────
export const Popover = ({ children }: { children: ReactNode }) => (
  <div>{children}</div>
);
export const PopoverTrigger = ({ children }: { children: ReactNode }) => (
  <>{children}</>
);
export const PopoverContent = ({ children }: { children: ReactNode }) => (
  <div>{children}</div>
);
export const TooltipProvider = ({ children }: { children: ReactNode }) => (
  <>{children}</>
);
export const Tooltip = ({ children }: { children: ReactNode }) => (
  <>{children}</>
);
export const TooltipTrigger = ({ children }: { children: ReactNode }) => (
  <>{children}</>
);
export const TooltipContent = ({ children }: { children: ReactNode }) => (
  <>{children}</>
);
export const ScrollArea = ({ children }: { children: ReactNode }) => (
  <div>{children}</div>
);
export const Separator = () => <hr />;
export const TickerAvatar = ({ symbol }: { symbol: string }) => (
  <span>{symbol}</span>
);
export const FacetedSearchInput = ({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  onClear?: () => void;
  placeholder?: string;
  className?: string;
}) => (
  <input
    value={value}
    onChange={(e) => onChange(e.target.value)}
    placeholder={placeholder}
  />
);
export const FacetedFilter = ({
  title,
  options = [],
  selectedValues = new Set<string>(),
  onFilterChange,
}: {
  title: string;
  options?: { label: string; value: string }[];
  selectedValues?: Set<string>;
  onFilterChange?: (values: Set<string>) => void;
}) => (
  <div data-testid={`filter-${title.toLowerCase()}`}>
    <button type="button">{title}</button>
    {options.map((opt) => {
      const isSelected = selectedValues.has(opt.value);
      return (
        <button
          key={opt.value}
          type="button"
          aria-label={`${title}: ${opt.label}`}
          aria-pressed={isSelected}
          onClick={() => {
            const next = new Set(selectedValues);
            if (next.has(opt.value)) next.delete(opt.value);
            else next.add(opt.value);
            onFilterChange?.(next);
          }}
        >
          {opt.label}
        </button>
      );
    })}
  </div>
);

interface MockDataGridMeta {
  getCellState?: (
    rowIndex: number,
    columnId: string,
  ) => { type: string; messages: string[] } | null;
}

export interface MockDataGridProps<TData = unknown> {
  table?: Table<TData>;
  onDataChange?: (data: TData[]) => void;
  meta?: MockDataGridMeta;
  [k: string]: unknown;
}

export let lastDataGridProps: MockDataGridProps | null = null;

export const DataGrid = <TData,>({
  table,
  onDataChange,
  meta,
}: MockDataGridProps<TData>) => {
  lastDataGridProps = {
    table: table as Table<unknown> | undefined,
    onDataChange: onDataChange as ((data: unknown[]) => void) | undefined,
    meta,
  };

  useEffect(() => {
    return () => {
      lastDataGridProps = null;
    };
  }, []);

  if (!table) return <div data-testid="data-grid" />;

  return (
    <div data-testid="data-grid">
      <table>
        <thead>
          {table.getHeaderGroups().map((headerGroup) => (
            <tr key={headerGroup.id}>
              {headerGroup.headers.map((header) => (
                <th key={header.id}>
                  {header.isPlaceholder
                    ? null
                    : flexRender(
                        header.column.columnDef.header,
                        header.getContext(),
                      )}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row, rowIndex) => (
            <tr key={row.id} data-row-id={row.id}>
              {row.getVisibleCells().map((cell) => {
                const cellState = meta?.getCellState?.(
                  rowIndex,
                  cell.column.id,
                );
                const cellMeta = cell.column.columnDef.meta as
                  | {
                      cell?: {
                        options?: (rowData: unknown) => {
                          value: string;
                          label: string;
                        }[];
                      };
                    }
                  | undefined;
                const dynamicOptions =
                  typeof cellMeta?.cell?.options === "function"
                    ? cellMeta.cell.options(row.original)
                    : undefined;
                const rendered = cell.column.columnDef.cell
                  ? flexRender(cell.column.columnDef.cell, cell.getContext())
                  : undefined;

                return (
                  <td
                    key={cell.id}
                    data-column-id={cell.column.id}
                    data-cell-state={cellState?.type ?? ""}
                    data-options={
                      dynamicOptions
                        ? dynamicOptions.map((o) => o.value).join(",")
                        : undefined
                    }
                  >
                    {rendered !== undefined
                      ? rendered
                      : (() => {
                          const value = cell.getValue();
                          return typeof value === "string" ||
                            typeof value === "number" ||
                            typeof value === "boolean"
                            ? String(value)
                            : "";
                        })()}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

// ── Page layout ────────────────────────────────────────────────
export const Page = ({ children }: { children: ReactNode }) => (
  <div>{children}</div>
);
export const PageContent = ({ children }: { children: ReactNode }) => (
  <div>{children}</div>
);
export const PageHeader = ({ heading }: { heading?: string }) => (
  <h1>{heading}</h1>
);

// ── Icons stub ─────────────────────────────────────────────────
export const Icons = new Proxy({}, { get: () => () => null });

// ── Utility functions ──────────────────────────────────────────
export const cn = (...classes: (string | false | null | undefined)[]) =>
  classes.filter(Boolean).join(" ");

export const formatAmount = (
  amount: number | string | null,
  currency: string,
) => (amount == null ? "-" : `${currency}:${Number(amount).toFixed(2)}`);

export const useBalancePrivacy = () => ({ isBalanceHidden: false });
export const useIsMobile = () => false;
export const worldCurrencies = [
  { label: "US Dollar", value: "USD" },
  { label: "Euro", value: "EUR" },
];
export function useDataGrid<TData>(options: {
  data: TData[];
  columns: ColumnDef<TData, unknown>[];
  getRowId?: (row: TData) => string;
  enableRowSelection?: (row: Row<TData>) => boolean;
  globalFilterFn?: FilterFn<TData>;
  initialState?: InitialTableState;
  meta?: MockDataGridMeta;
  onDataChange?: (data: TData[]) => void;
  [k: string]: unknown;
}) {
  const table = useReactTable({
    data: options.data,
    columns: options.columns,
    getRowId: options.getRowId,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    enableRowSelection: options.enableRowSelection,
    globalFilterFn: options.globalFilterFn,
    initialState: options.initialState,
    meta: options.meta as Record<string, unknown> | undefined,
  });
  return { table, onDataChange: options.onDataChange, meta: options.meta };
}

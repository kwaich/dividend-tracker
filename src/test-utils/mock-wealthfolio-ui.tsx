/* eslint-disable react-refresh/only-export-components */
/**
 * Lightweight mock factory for @wealthfolio/ui components.
 * Avoids importing real Radix UI (which brings a second React instance).
 */
import { createContext, useContext, type ReactNode } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getFilteredRowModel,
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
  checked?: boolean;
  onCheckedChange?: (v: boolean) => void;
  [k: string]: unknown;
}) => (
  <input
    type="checkbox"
    checked={Boolean(checked)}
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
export const FacetedFilter = ({ title }: { title: string }) => (
  <button type="button">{title}</button>
);
export const DataGrid = () => <div data-testid="data-grid" />;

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
  columns: never[];
  getRowId?: (row: TData) => string;
  enableRowSelection?: (row: { original: TData }) => boolean;
}) {
  const table = useReactTable({
    data: options.data,
    columns: options.columns,
    getRowId: options.getRowId,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    enableRowSelection: options.enableRowSelection as never,
  });
  return { table };
}

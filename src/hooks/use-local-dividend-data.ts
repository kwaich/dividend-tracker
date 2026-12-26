import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import type { DividendRow } from "../types";

interface LocalDividendState {
  data: DividendRow[];
  key: string;
}

export function useLocalDividendData(
  newRows: DividendRow[],
  existingRows: DividendRow[],
) {
  const [state, setState] = useState<LocalDividendState>({
    data: [],
    key: "",
  });

  const mergedRows = useMemo(() => {
    const all = [...newRows, ...existingRows];
    all.sort((a, b) => b.date.localeCompare(a.date));
    return all;
  }, [newRows, existingRows]);

  const mergedKey = useMemo(
    () => JSON.stringify(mergedRows.map((r) => r.id)),
    [mergedRows],
  );

  useEffect(() => {
    setState((previous) => {
      if (mergedKey !== previous.key) {
        return { data: mergedRows, key: mergedKey };
      }

      // Same ID set: refresh existing rows from host data while keeping unsaved
      // edits on new rows intact.
      const existingById = new Map(
        mergedRows.filter((r) => r.status === "existing").map((r) => [r.id, r]),
      );
      let changed = false;
      let dateChanged = false;
      const next = previous.data.map((row) => {
        if (row.status !== "existing") return row;
        const fresh = existingById.get(row.id);
        if (!fresh) return row;
        if (
          fresh.date !== row.date ||
          fresh.amount !== row.amount ||
          fresh.tax !== row.tax ||
          fresh.currency !== row.currency ||
          fresh.accountId !== row.accountId ||
          fresh.accountName !== row.accountName ||
          fresh.symbol !== row.symbol
        ) {
          changed = true;
          if (fresh.date !== row.date) dateChanged = true;
          return fresh;
        }
        return row;
      });
      if (!changed) return previous;
      if (dateChanged) next.sort((a, b) => b.date.localeCompare(a.date));
      return { data: next, key: previous.key };
    });
  }, [mergedRows, mergedKey]);

  const setLocalData = useCallback<Dispatch<SetStateAction<DividendRow[]>>>(
    (updater) => {
      setState((previous) => ({
        ...previous,
        data: typeof updater === "function" ? updater(previous.data) : updater,
      }));
    },
    [],
  );

  const mergedRowsRef = useRef(mergedRows);
  mergedRowsRef.current = mergedRows;

  const onDataChange = useCallback((nextData: DividendRow[]) => {
    const origById = new Map(mergedRowsRef.current.map((r) => [r.id, r]));
    setState((previous) => {
      const prevById = new Map(previous.data.map((r) => [r.id, r]));
      const data = nextData.map((row) => {
        if (row.status === "existing") return origById.get(row.id) ?? row;
        // Delete and blank clipboard cells can clear even a required select.
        if (!row.currency) {
          const prior = prevById.get(row.id);
          if (prior) return { ...row, currency: prior.currency };
        }
        return row;
      });
      return { ...previous, data };
    });
  }, []);

  // `dataKey` updates in the exact same state commit as `localData`, so effects
  // keyed on `[dataKey]` always see matching rows.
  return {
    localData: state.data,
    setLocalData,
    onDataChange,
    dataKey: state.key,
  };
}

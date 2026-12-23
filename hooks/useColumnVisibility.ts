"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { safeStorage } from "@/lib/safeStorage";

export interface TableColumn<K extends string> {
  key: K;
  label: string;
  /** Set to false for columns that must always be shown. Defaults to true. */
  hideable?: boolean;
}

const STORAGE_PREFIX = "table-columns:";

function readHidden<K extends string>(tableId: string, columns: readonly TableColumn<K>[]): K[] {
  const stored = safeStorage.getJSON<unknown>(`${STORAGE_PREFIX}${tableId}`, []);
  if (!Array.isArray(stored)) return [];
  const hideable = new Set(columns.filter((c) => c.hideable !== false).map((c) => c.key));
  const hidden = stored.filter((key): key is K => typeof key === "string" && hideable.has(key as K));
  // Never restore a state that hides every column.
  return hidden.length >= columns.length ? [] : hidden;
}

/**
 * Show/hide columns of a data table. The choice is saved per table (keyed by
 * `tableId`) in localStorage, and at least one column always stays visible.
 */
export function useColumnVisibility<K extends string>(tableId: string, columns: readonly TableColumn<K>[]) {
  const [hidden, setHidden] = useState<K[]>([]);

  // Load after mount so the server render (all columns) matches the first client render.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHidden(readHidden(tableId, columns));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tableId]);

  const persist = useCallback(
    (next: K[]) => {
      setHidden(next);
      if (next.length === 0) {
        safeStorage.removeItem(`${STORAGE_PREFIX}${tableId}`);
      } else {
        safeStorage.setJSON(`${STORAGE_PREFIX}${tableId}`, next);
      }
    },
    [tableId]
  );

  const visibleCount = columns.length - hidden.length;

  const isVisible = useCallback((key: K) => !hidden.includes(key), [hidden]);

  /** False when hiding this column would leave the table with nothing visible. */
  const canToggle = useCallback(
    (key: K) => {
      const column = columns.find((c) => c.key === key);
      if (!column || column.hideable === false) return false;
      return hidden.includes(key) || visibleCount > 1;
    },
    [columns, hidden, visibleCount]
  );

  const toggleColumn = useCallback(
    (key: K) => {
      if (!canToggle(key)) return;
      persist(hidden.includes(key) ? hidden.filter((k) => k !== key) : [...hidden, key]);
    },
    [canToggle, hidden, persist]
  );

  const resetColumns = useCallback(() => persist([]), [persist]);

  const visibleColumns = useMemo(() => columns.filter((c) => !hidden.includes(c.key)), [columns, hidden]);

  return { columns, visibleColumns, isVisible, canToggle, toggleColumn, resetColumns, hiddenCount: hidden.length };
}

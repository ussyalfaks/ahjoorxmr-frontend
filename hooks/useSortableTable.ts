"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

export type SortDirection = "asc" | "desc";

export interface SortState<K extends string> {
  key: K;
  direction: SortDirection;
}

export type SortValue = string | number | Date | boolean | null | undefined;

/** One accessor per sortable column: returns the value that column sorts by. */
export type SortAccessors<T, K extends string> = Record<K, (row: T) => SortValue>;

interface UseSortableTableOptions<K extends string> {
  /** Query-string parameter the sort is persisted under, e.g. `?sort=amount:desc`. */
  paramKey?: string;
  /** Sort applied when the URL carries none. `null` keeps the source order. */
  defaultSort?: SortState<K> | null;
}

function toComparable(value: SortValue): string | number | null {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date) {
    const time = value.getTime();
    return Number.isNaN(time) ? null : time;
  }
  if (typeof value === "boolean") return value ? 1 : 0;
  return value;
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

export function compareSortValues(a: SortValue, b: SortValue): number {
  const left = toComparable(a);
  const right = toComparable(b);
  if (left === null && right === null) return 0;
  if (left === null) return 1;
  if (right === null) return -1;
  if (typeof left === "number" && typeof right === "number") return left - right;
  return collator.compare(String(left), String(right));
}

function parseSortParam<K extends string>(raw: string | null, keys: readonly K[]): SortState<K> | null {
  if (!raw) return null;
  const [key, direction] = raw.split(":");
  if (!keys.includes(key as K)) return null;
  if (direction !== "asc" && direction !== "desc") return null;
  return { key: key as K, direction };
}

function writeSortParam(paramKey: string, sort: SortState<string> | null) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (sort) {
    url.searchParams.set(paramKey, `${sort.key}:${sort.direction}`);
  } else {
    url.searchParams.delete(paramKey);
  }
  if (url.href === window.location.href) return;
  // Native replaceState keeps the Next.js router in sync without a navigation.
  window.history.replaceState(window.history.state, "", url.toString());
}

/**
 * Client-side sorting for data tables, persisted in the URL so a sorted view
 * survives reloads and can be shared. Clicking a column cycles
 * ascending → descending → back to the default order.
 *
 * Keep `accessors` stable (module scope or useMemo) to avoid re-sorting on
 * every render.
 */
export function useSortableTable<T, K extends string>(
  rows: readonly T[],
  accessors: SortAccessors<T, K>,
  { paramKey = "sort", defaultSort = null }: UseSortableTableOptions<K> = {}
) {
  const keys = useMemo(() => Object.keys(accessors) as K[], [accessors]);
  const [sort, setSort] = useState<SortState<K> | null>(defaultSort);

  // Read the URL after mount so server and client render the same markup.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = parseSortParam(params.get(paramKey), keys);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (fromUrl) setSort(fromUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramKey]);

  const applySort = useCallback(
    (next: SortState<K> | null) => {
      setSort(next);
      const isDefault =
        next?.key === defaultSort?.key && next?.direction === defaultSort?.direction;
      writeSortParam(paramKey, isDefault ? null : next);
    },
    [defaultSort?.direction, defaultSort?.key, paramKey]
  );

  const requestSort = useCallback(
    (key: K) => {
      if (!sort || sort.key !== key) {
        applySort({ key, direction: "asc" });
      } else if (sort.direction === "asc") {
        applySort({ key, direction: "desc" });
      } else {
        applySort(defaultSort);
      }
    },
    [applySort, defaultSort, sort]
  );

  const sortedRows = useMemo(() => {
    if (!sort) return rows as T[];
    const accessor = accessors[sort.key];
    if (!accessor) return rows as T[];
    const factor = sort.direction === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const left = accessor(a);
      const right = accessor(b);
      // Empty values always sink to the bottom, whatever the direction.
      if (toComparable(left) === null || toComparable(right) === null) {
        return compareSortValues(left, right);
      }
      return compareSortValues(left, right) * factor;
    });
  }, [accessors, rows, sort]);

  const getSortDirection = useCallback(
    (key: K): SortDirection | null => (sort?.key === key ? sort.direction : null),
    [sort]
  );

  return { sortedRows, sort, requestSort, setSort: applySort, getSortDirection };
}

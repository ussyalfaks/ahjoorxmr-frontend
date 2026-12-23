"use client";

import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import type { SortDirection } from "@/hooks/useSortableTable";

interface SortableHeaderProps<K extends string> {
  columnKey: K;
  label: ReactNode;
  direction: SortDirection | null;
  onSort: (key: K) => void;
  className?: string;
  /** Right-align the label and icon (numeric columns). */
  alignEnd?: boolean;
}

const ARIA_SORT: Record<SortDirection, "ascending" | "descending"> = {
  asc: "ascending",
  desc: "descending",
};

/**
 * A `<th>` whose label is a button: click, Enter or Space toggles the sort.
 * The current state is exposed with `aria-sort` and an arrow icon.
 */
export default function SortableHeader<K extends string>({
  columnKey,
  label,
  direction,
  onSort,
  className = "",
  alignEnd = false,
}: SortableHeaderProps<K>) {
  const Icon = direction === "asc" ? ArrowUp : direction === "desc" ? ArrowDown : ArrowUpDown;
  const nextLabel =
    direction === "asc" ? "sort descending" : direction === "desc" ? "clear sort" : "sort ascending";

  return (
    <th scope="col" aria-sort={direction ? ARIA_SORT[direction] : "none"} className={className}>
      <button
        type="button"
        onClick={() => onSort(columnKey)}
        className={`group inline-flex items-center gap-1 rounded uppercase hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76] ${
          alignEnd ? "flex-row-reverse" : ""
        } ${direction ? "text-[var(--text)]" : ""}`}
      >
        <span>{label}</span>
        <Icon
          size={12}
          aria-hidden="true"
          className={direction ? "opacity-100" : "opacity-40 group-hover:opacity-80"}
        />
        <span className="sr-only">, {nextLabel}</span>
      </button>
    </th>
  );
}

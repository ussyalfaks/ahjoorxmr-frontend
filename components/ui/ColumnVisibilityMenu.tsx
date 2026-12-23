"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Columns3 } from "lucide-react";
import { useTableDensity } from "@/app/providers";
import type { TableColumn } from "@/hooks/useColumnVisibility";

interface ColumnVisibilityMenuProps<K extends string> {
  columns: readonly TableColumn<K>[];
  isVisible: (key: K) => boolean;
  canToggle: (key: K) => boolean;
  onToggle: (key: K) => void;
  onReset: () => void;
  hiddenCount: number;
}

/**
 * "Columns" popover: a checkbox per column plus the shared table density
 * setting, so both layout controls live in one place.
 */
export default function ColumnVisibilityMenu<K extends string>({
  columns,
  isVisible,
  canToggle,
  onToggle,
  onReset,
  hiddenCount,
}: ColumnVisibilityMenuProps<K>) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const { density, setDensity } = useTableDensity();

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative print:hidden">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={panelId}
        className="inline-flex items-center gap-2 rounded-lg border border-[var(--ov-14)] px-3 py-2 text-sm text-[var(--text)] transition-colors hover:bg-[var(--ov-08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76]"
      >
        <Columns3 size={14} aria-hidden="true" />
        Columns
        {hiddenCount > 0 && (
          <span className="rounded-full bg-[var(--ov-10)] px-1.5 text-xs text-[var(--muted)]">
            {hiddenCount} hidden
          </span>
        )}
      </button>

      {open && (
        <div
          id={panelId}
          className="absolute right-0 z-20 mt-2 w-60 rounded-xl border border-[var(--ov-14)] bg-[var(--modal)] p-3 text-sm shadow-lg"
        >
          <fieldset>
            <legend className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">
              Show columns
            </legend>
            <ul className="space-y-1">
              {columns.map((column) => {
                const visible = isVisible(column.key);
                const locked = !canToggle(column.key);
                return (
                  <li key={column.key}>
                    <label
                      className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-[var(--text)] ${
                        locked ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:bg-[var(--ov-08)]"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={visible}
                        disabled={locked}
                        onChange={() => onToggle(column.key)}
                        className="h-4 w-4 accent-[#4B6B76]"
                      />
                      {column.label}
                    </label>
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-xs text-[var(--muted)]">At least one column stays visible.</p>
          </fieldset>

          <fieldset className="mt-3 border-t border-[var(--ov-0f)] pt-3">
            <legend className="sr-only">Row density</legend>
            <p aria-hidden="true" className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">
              Density
            </p>
            <div className="flex gap-2">
              {(["comfortable", "compact"] as const).map((option) => (
                <label
                  key={option}
                  className={`flex flex-1 cursor-pointer items-center justify-center rounded-md border px-2 py-1.5 capitalize ${
                    density === option
                      ? "border-[#4B6B76] bg-[var(--ov-08)] text-[var(--text)]"
                      : "border-[var(--ov-14)] text-[var(--muted)] hover:bg-[var(--ov-08)]"
                  }`}
                >
                  <input
                    type="radio"
                    name={`${panelId}-density`}
                    value={option}
                    checked={density === option}
                    onChange={() => setDensity(option)}
                    className="sr-only"
                  />
                  {option}
                </label>
              ))}
            </div>
          </fieldset>

          {hiddenCount > 0 && (
            <button
              type="button"
              onClick={onReset}
              className="mt-3 w-full rounded-md px-2 py-1.5 text-xs text-[var(--muted)] hover:bg-[var(--ov-08)] hover:text-[var(--text)]"
            >
              Show all columns
            </button>
          )}
        </div>
      )}
    </div>
  );
}

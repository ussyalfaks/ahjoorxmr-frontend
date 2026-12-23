"use client";

import { useMemo, useState } from "react";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import {
  buildContributionHeatmap,
  type HeatmapDay,
  type HeatmapLevel,
} from "@/lib/contributionHeatmap";

interface ContributionHeatmapProps {
  contributionsByDate: Record<string, number>;
  currencySymbol?: string;
  referenceDate?: Date;
}

const LEVEL_CLASSES: Record<HeatmapLevel, string> = {
  0: "bg-[var(--ov-08)] border-[var(--ov-10)]",
  1: "bg-emerald-500/25 border-emerald-500/30",
  2: "bg-emerald-500/50 border-emerald-500/50",
  3: "bg-emerald-500/75 border-emerald-500/75",
  4: "bg-emerald-500 border-emerald-400",
};

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatReadableDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatAmount(amount: number, currencySymbol: string): string {
  if (amount <= 0) return "No contributions";
  return `${currencySymbol}${amount.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export default function ContributionHeatmap({
  contributionsByDate,
  currencySymbol = "$",
  referenceDate,
}: ContributionHeatmapProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [hoveredDay, setHoveredDay] = useState<{
    day: HeatmapDay;
    weekIndex: number;
    dayIndex: number;
  } | null>(null);

  const heatmap = useMemo(
    () => buildContributionHeatmap(contributionsByDate, referenceDate),
    [contributionsByDate, referenceDate]
  );

  const transitionClass = prefersReducedMotion
    ? ""
    : "transition-transform duration-150 hover:scale-125 focus-visible:scale-125";

  const screenReaderSummary = `Contribution activity over the last 12 months (${formatReadableDate(
    heatmap.startDate
  )} to ${formatReadableDate(heatmap.endDate)}): ${currencySymbol}${heatmap.totalAmount.toLocaleString(
    "en-US"
  )} contributed across ${heatmap.activeDays} active ${
    heatmap.activeDays === 1 ? "day" : "days"
  }.`;

  return (
    <div
      className="relative rounded-2xl bg-[var(--content)] p-5"
      role="region"
      aria-label="Contribution calendar heatmap"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[var(--text)]">
            Contribution activity
          </h3>
          <p className="text-xs text-[var(--muted)]">
            {currencySymbol}
            {heatmap.totalAmount.toLocaleString("en-US")} across{" "}
            {heatmap.activeDays} {heatmap.activeDays === 1 ? "day" : "days"} in
            the last 12 months
          </p>
        </div>

        <div
          className="flex items-center gap-1.5 text-[11px] text-[var(--muted)]"
          aria-hidden="true"
        >
          <span>Less</span>
          {([0, 1, 2, 3, 4] as HeatmapLevel[]).map((lvl) => (
            <span
              key={lvl}
              className={`h-2.5 w-2.5 rounded-[2px] border ${LEVEL_CLASSES[lvl]}`}
            />
          ))}
          <span>More</span>
        </div>
      </div>

      {/* Accessible text summary for screen readers */}
      <p className="sr-only">{screenReaderSummary}</p>

      {/* Active tooltip announcement / visual popover */}
      <div
        role="status"
        aria-live="polite"
        className="mb-2 min-h-[20px] text-xs text-[var(--muted)]"
      >
        {hoveredDay ? (
          <span>
            <strong className="font-medium text-[var(--text)]">
              {formatAmount(hoveredDay.day.amount, currencySymbol)}
            </strong>{" "}
            on {formatReadableDate(hoveredDay.day.date)}
          </span>
        ) : (
          <span>Hover or focus a day to view date and amount</span>
        )}
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="inline-block min-w-max">
          {/* Month labels */}
          <div className="relative mb-1.5 ml-7 h-4 text-[10px] text-[var(--muted)]">
            {heatmap.monthLabels.map((m) => (
              <span
                key={`${m.label}-${m.weekIndex}`}
                className="absolute top-0"
                style={{ left: `${m.weekIndex * 14}px` }}
              >
                {m.label}
              </span>
            ))}
          </div>

          <div className="flex gap-1.5">
            {/* Day of week labels */}
            <div
              className="grid grid-rows-7 gap-[3px] pr-1 text-[10px] leading-[11px] text-[var(--muted)]"
              aria-hidden="true"
            >
              {DAY_LABELS.map((label, idx) => (
                <span key={label} className="h-[11px]">
                  {idx % 2 === 1 ? label : ""}
                </span>
              ))}
            </div>

            {/* 52-53 week grid */}
            <div
              className="flex gap-[3px]"
              role="grid"
              aria-label="12-month contribution calendar"
            >
              {heatmap.weeks.map((week, weekIndex) => (
                <div
                  key={weekIndex}
                  className="grid grid-rows-7 gap-[3px]"
                  role="row"
                >
                  {week.map((day, dayIndex) => {
                    if (!day) {
                      return (
                        <span
                          key={`empty-${weekIndex}-${dayIndex}`}
                          className="h-[11px] w-[11px]"
                          aria-hidden="true"
                        />
                      );
                    }

                    const label = `${formatReadableDate(day.date)}: ${formatAmount(
                      day.amount,
                      currencySymbol
                    )}`;
                    const isActive =
                      hoveredDay?.day.date === day.date;

                    return (
                      <div
                        key={day.date}
                        role="gridcell"
                        className="relative"
                      >
                        <button
                          type="button"
                          aria-label={label}
                          data-level={day.level}
                          data-date={day.date}
                          data-amount={day.amount}
                          onMouseEnter={() =>
                            setHoveredDay({ day, weekIndex, dayIndex })
                          }
                          onMouseLeave={() => setHoveredDay(null)}
                          onFocus={() =>
                            setHoveredDay({ day, weekIndex, dayIndex })
                          }
                          onBlur={() => setHoveredDay(null)}
                          className={`block h-[11px] w-[11px] rounded-[2px] border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76] ${LEVEL_CLASSES[day.level]} ${transitionClass}`}
                        />
                        {isActive && (
                          <div
                            role="tooltip"
                            className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-md border border-[var(--ov-10)] bg-[var(--modal)] px-2 py-1 text-[11px] text-[var(--text)] shadow-lg"
                          >
                            <span className="font-semibold">
                              {formatAmount(day.amount, currencySymbol)}
                            </span>{" "}
                            <span className="text-[var(--muted)]">
                              · {formatReadableDate(day.date)}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

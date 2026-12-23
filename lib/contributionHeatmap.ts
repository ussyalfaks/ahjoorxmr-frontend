import type { ParticipantProfile } from "@/lib/participantProfile";

export type HeatmapLevel = 0 | 1 | 2 | 3 | 4;

export interface HeatmapDay {
  date: string;
  amount: number;
  level: HeatmapLevel;
}

export interface HeatmapMonthLabel {
  weekIndex: number;
  label: string;
}

export interface ContributionHeatmapData {
  weeks: (HeatmapDay | null)[][];
  monthLabels: HeatmapMonthLabel[];
  totalAmount: number;
  activeDays: number;
  maxAmount: number;
  startDate: string;
  endDate: string;
}

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getHeatmapLevel(amount: number, maxAmount: number): HeatmapLevel {
  if (amount <= 0 || maxAmount <= 0) return 0;
  const ratio = amount / maxAmount;
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.5) return 2;
  if (ratio <= 0.75) return 3;
  return 4;
}

/**
 * Builds a GitHub-style 12-month calendar grid (columns = weeks Sun..Sat)
 * ending on `referenceDate` (defaults to today).
 */
export function buildContributionHeatmap(
  contributionsByDate: Record<string, number>,
  referenceDate: Date = new Date()
): ContributionHeatmapData {
  const end = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const start = new Date(end.getFullYear() - 1, end.getMonth(), end.getDate() + 1);

  const days: HeatmapDay[] = [];
  let totalAmount = 0;
  let activeDays = 0;
  let maxAmount = 0;

  const cursor = new Date(start);
  while (cursor <= end) {
    const iso = formatIsoDate(cursor);
    const amount = Math.max(0, contributionsByDate[iso] ?? 0);
    if (amount > 0) {
      totalAmount += amount;
      activeDays += 1;
      if (amount > maxAmount) maxAmount = amount;
    }
    days.push({ date: iso, amount, level: 0 });
    cursor.setDate(cursor.getDate() + 1);
  }

  for (const day of days) {
    day.level = getHeatmapLevel(day.amount, maxAmount);
  }

  const weeks: (HeatmapDay | null)[][] = [];
  const leadingEmpty = start.getDay(); // 0 = Sun .. 6 = Sat
  let currentWeek: (HeatmapDay | null)[] = Array(leadingEmpty).fill(null);

  for (const day of days) {
    currentWeek.push(day);
    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
  }

  if (currentWeek.length > 0) {
    while (currentWeek.length < 7) {
      currentWeek.push(null);
    }
    weeks.push(currentWeek);
  }

  const monthLabels: HeatmapMonthLabel[] = [];
  let lastMonth = -1;
  weeks.forEach((week, weekIndex) => {
    const firstDay = week.find((d): d is HeatmapDay => d !== null);
    if (!firstDay) return;
    const month = Number(firstDay.date.slice(5, 7)) - 1;
    if (month !== lastMonth) {
      // Avoid overlapping labels if the first partial week is very short
      const prev = monthLabels[monthLabels.length - 1];
      if (!prev || weekIndex - prev.weekIndex >= 2) {
        monthLabels.push({ weekIndex, label: MONTH_NAMES[month] });
      }
      lastMonth = month;
    }
  });

  return {
    weeks,
    monthLabels,
    totalAmount,
    activeDays,
    maxAmount,
    startDate: formatIsoDate(start),
    endDate: formatIsoDate(end),
  };
}

/**
 * Generates deterministic 12-month daily contribution amounts for a participant
 * profile so each public profile displays a consistent contribution heatmap.
 */
export function getParticipantContributionsByDate(
  profile: ParticipantProfile,
  referenceDate: Date = new Date()
): Record<string, number> {
  if (profile.totalContributions <= 0) return {};

  let seed = 0;
  for (let i = 0; i < profile.address.length; i++) {
    seed = (seed * 31 + profile.address.charCodeAt(i)) >>> 0;
  }

  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };

  const end = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const result: Record<string, number> = {};
  const amounts = [25, 40, 50, 75, 100, 150, 200];

  // Spread contributions across the past 365 days, biased toward recent months
  const count = Math.max(profile.totalContributions, 12);
  for (let i = 0; i < count; i++) {
    const daysAgo = Math.floor(nextRand() * 360);
    const d = new Date(end);
    d.setDate(d.getDate() - daysAgo);
    const iso = formatIsoDate(d);
    const amt = amounts[Math.floor(nextRand() * amounts.length)];
    result[iso] = (result[iso] ?? 0) + amt;
  }

  return result;
}

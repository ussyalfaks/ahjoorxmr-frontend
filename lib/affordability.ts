/**
 * Affordability check shown before joining a circle: how much the user already
 * commits per month across their circles, against a monthly budget they set
 * themselves, plus whether their wallet can cover the first contribution.
 */

import { getMyCircles } from "@/data/circles";
import { safeStorage } from "@/lib/safeStorage";

export const MONTHLY_BUDGET_STORAGE_KEY = "ahjoor:monthly-budget";

const DAYS_PER_MONTH = 30;
const UNIT_DAYS: Record<string, number> = { day: 1, week: 7, month: 30 };

export interface MonthlyCommitment {
  circleId: string;
  circleName: string;
  contribution: number;
  currency: string;
  /** Contribution normalised to a 30-day month. */
  monthly: number;
}

export interface AffordabilityResult {
  existingMonthly: number;
  newMonthly: number;
  totalMonthly: number;
  budget: number | null;
  /** Total monthly commitments would go over the user's budget. */
  exceedsBudget: boolean;
  /** Known wallet balance is below the first contribution. */
  insufficientBalance: boolean;
  /** No connected wallet, so the balance couldn't be checked. */
  balanceUnknown: boolean;
}

/** "50 USDT" → { amount: 50, currency: "USDT" }. */
export function parseContributionAmount(value: string): { amount: number; currency: string } | null {
  const match = value.trim().match(/^([\d.,]+)\s*([A-Za-z]+)?$/);
  if (!match) return null;
  const amount = parseFloat(match[1].replace(/,/g, ""));
  if (!Number.isFinite(amount)) return null;
  return { amount, currency: match[2] ?? "USDT" };
}

/** "12 Days" / "2 Weeks" / "1 Month" → length of one contribution cycle in days. */
export function parseCycleDays(duration: string): number | null {
  const match = duration.trim().toLowerCase().match(/^(\d+(?:\.\d+)?)\s*(day|week|month)s?$/);
  if (!match) return null;
  const days = parseFloat(match[1]) * UNIT_DAYS[match[2]];
  return days > 0 ? days : null;
}

/** A per-cycle contribution expressed as a monthly amount. */
export function toMonthlyAmount(contribution: number, duration: string): number {
  const days = parseCycleDays(duration);
  if (!days) return contribution;
  return (contribution * DAYS_PER_MONTH) / days;
}

/** Monthly commitments for every circle the user already belongs to (excluding `excludeCircleId`). */
export function getExistingCommitments(excludeCircleId?: string): MonthlyCommitment[] {
  return getMyCircles()
    .filter((circle) => circle.id !== excludeCircleId && !circle.closed)
    .flatMap((circle) => {
      const parsed = parseContributionAmount(circle.contribution);
      if (!parsed) return [];
      return [
        {
          circleId: circle.id,
          circleName: circle.name,
          contribution: parsed.amount,
          currency: parsed.currency,
          monthly: toMonthlyAmount(parsed.amount, circle.duration),
        },
      ];
    });
}

export function getMonthlyBudget(): number | null {
  const raw = safeStorage.getItem(MONTHLY_BUDGET_STORAGE_KEY);
  if (!raw) return null;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? value : null;
}

export function saveMonthlyBudget(budget: number | null): void {
  if (budget === null || !Number.isFinite(budget) || budget <= 0) {
    safeStorage.removeItem(MONTHLY_BUDGET_STORAGE_KEY);
  } else {
    safeStorage.setItem(MONTHLY_BUDGET_STORAGE_KEY, String(budget));
  }
}

export function assessAffordability({
  existing,
  newMonthly,
  budget,
  balance,
  firstContribution,
}: {
  existing: MonthlyCommitment[];
  newMonthly: number;
  budget: number | null;
  balance: number | null;
  firstContribution: number;
}): AffordabilityResult {
  const existingMonthly = existing.reduce((sum, c) => sum + c.monthly, 0);
  const totalMonthly = existingMonthly + newMonthly;
  return {
    existingMonthly,
    newMonthly,
    totalMonthly,
    budget,
    exceedsBudget: budget !== null && totalMonthly > budget,
    insufficientBalance: balance !== null && balance < firstContribution,
    balanceUnknown: balance === null,
  };
}

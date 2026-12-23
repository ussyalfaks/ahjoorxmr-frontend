/**
 * Upcoming commitments: how much a member has to set aside (contributions
 * due) and can expect back (payouts) across all their circles over the next
 * 30, 60 and 90 days.
 *
 * Uses the same round model as the payout timeline
 * (components/circles/PayoutScheduleTimeline.tsx) and the upcoming payouts
 * calendar: every active member contributes once per round, rounds repeat
 * every `duration` days from the current round's deadline until
 * `totalRounds`, and the round's whole pot (contribution x members) goes to
 * that round's recipient.
 */
import type { Circle } from "@/types/circle";

export const COMMITMENT_WINDOWS = [30, 60, 90] as const;
export type CommitmentWindow = (typeof COMMITMENT_WINDOWS)[number];

const DAY_MS = 24 * 60 * 60 * 1000;

export interface CircleRoundSchedule {
  circleId: string;
  circleName: string;
  /** Per-round contribution amount. */
  contribution: number;
  currency: string;
  members: number;
  currentRound: number;
  totalRounds: number;
  /** Deadline of the current round. */
  nextDeadline: Date;
  /** Days between rounds. */
  roundIntervalDays: number;
  /** Round in which this user receives the pot, if known. */
  payoutRound?: number;
}

export interface ScheduledCommitment {
  circleId: string;
  round: number;
  date: Date;
  kind: "due" | "receive";
  amount: number;
  currency: string;
}

export type WindowTotals = Record<CommitmentWindow, number>;

export interface CircleCommitmentBreakdown {
  circleId: string;
  circleName: string;
  currency: string;
  due: WindowTotals;
  receive: WindowTotals;
}

export interface CommitmentsSummary {
  /** Totals per currency, so different tokens are never summed together. */
  totals: { currency: string; due: WindowTotals; receive: WindowTotals }[];
  circles: CircleCommitmentBreakdown[];
}

function emptyTotals(): WindowTotals {
  return { 30: 0, 60: 0, 90: 0 };
}

/** Splits a display amount like "40 USDT" into its number and currency. */
export function parseContributionAmount(value: string): { amount: number; currency: string } {
  const amount = value.match(/([\d.,]+)/);
  const currency = value.replace(/[\d.,\s]+/g, " ").trim().split(/\s+/)[0] || "USDT";
  return { amount: amount ? parseFloat(amount[1].replace(/,/g, "")) || 0 : 0, currency };
}

/** Parses a duration label like "12 Days" or "2 weeks" into days. */
export function parseRoundIntervalDays(duration: string): number {
  const value = parseFloat(duration);
  if (!Number.isFinite(value) || value <= 0) return 7;
  if (/week/i.test(duration)) return value * 7;
  if (/month/i.test(duration)) return value * 30;
  return value;
}

/**
 * Builds a schedule from the dashboard's circle model. Circles that are not
 * active or have no upcoming deadline have nothing scheduled and are skipped.
 */
export function scheduleFromCircle(circle: Circle): CircleRoundSchedule | null {
  if (circle.status !== "active" || !circle.deadline) return null;
  const { amount, currency } = parseContributionAmount(circle.contribution);
  return {
    circleId: circle.id,
    circleName: circle.name,
    contribution: amount,
    currency,
    members: circle.members,
    currentRound: circle.currentRound,
    totalRounds: circle.totalRounds,
    nextDeadline: circle.deadline,
    roundIntervalDays: parseRoundIntervalDays(circle.duration),
    payoutRound: circle.isYourTurn ? circle.currentRound : undefined,
  };
}

/** Every remaining contribution and payout for a circle, in round order. */
export function projectCircleCommitments(schedule: CircleRoundSchedule): ScheduledCommitment[] {
  const items: ScheduledCommitment[] = [];
  const pot = schedule.contribution * schedule.members;
  for (let round = schedule.currentRound; round <= schedule.totalRounds; round++) {
    const date = new Date(
      schedule.nextDeadline.getTime() + (round - schedule.currentRound) * schedule.roundIntervalDays * DAY_MS,
    );
    items.push({
      circleId: schedule.circleId,
      round,
      date,
      kind: "due",
      amount: schedule.contribution,
      currency: schedule.currency,
    });
    if (schedule.payoutRound === round) {
      items.push({ circleId: schedule.circleId, round, date, kind: "receive", amount: pot, currency: schedule.currency });
    }
  }
  return items;
}

/**
 * Totals of contributions due and payouts expected within the next 30, 60
 * and 90 days (each window starts now, so they are cumulative), overall and
 * per circle.
 */
export function summarizeUpcomingCommitments(
  schedules: CircleRoundSchedule[],
  now: Date = new Date(),
): CommitmentsSummary {
  const totalsByCurrency = new Map<string, { currency: string; due: WindowTotals; receive: WindowTotals }>();
  const circles: CircleCommitmentBreakdown[] = [];

  for (const schedule of schedules) {
    const breakdown: CircleCommitmentBreakdown = {
      circleId: schedule.circleId,
      circleName: schedule.circleName,
      currency: schedule.currency,
      due: emptyTotals(),
      receive: emptyTotals(),
    };
    let totals = totalsByCurrency.get(schedule.currency);
    if (!totals) {
      totals = { currency: schedule.currency, due: emptyTotals(), receive: emptyTotals() };
      totalsByCurrency.set(schedule.currency, totals);
    }

    for (const item of projectCircleCommitments(schedule)) {
      const offset = item.date.getTime() - now.getTime();
      if (offset < 0) continue;
      for (const window of COMMITMENT_WINDOWS) {
        if (offset <= window * DAY_MS) {
          breakdown[item.kind][window] += item.amount;
          totals[item.kind][window] += item.amount;
        }
      }
    }

    if (breakdown.due[90] > 0 || breakdown.receive[90] > 0) circles.push(breakdown);
  }

  return { totals: [...totalsByCurrency.values()], circles };
}

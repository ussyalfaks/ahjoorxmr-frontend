import type { ContributionRecord } from "@/types/contribution";
import type { PayoutRecord } from "@/types/payout";

/** Contribution records don't carry a token field; the rest of the app (see
 * lib/annualSummary.ts) treats every contribution amount as USDT. */
export const CONTRIBUTION_TOKEN = "USDT";

export interface NetPositionCircleBreakdown {
  circleId: string;
  circleName: string;
  contributed: number;
  received: number;
  receivedToken: string | null;
  net: number;
}

export interface NetPositionTokenBreakdown {
  token: string;
  contributed: number;
  received: number;
  net: number;
}

export interface NetPositionSummary {
  totalContributed: number;
  totalReceived: number;
  /** Received minus contributed, combining every token at face value. */
  net: number;
  contributionCount: number;
  payoutCount: number;
  byToken: NetPositionTokenBreakdown[];
  circles: NetPositionCircleBreakdown[];
}

function resolvePayoutCircleKey(payout: PayoutRecord): string {
  return payout.circleId || payout.circle_id || `name:${payout.circle_name}`;
}

/**
 * Compares a wallet's recorded contributions against its completed payouts
 * so a user can see whether a circle (or their overall activity) has paid
 * them back more than they've put in.
 *
 * "missed" contributions never left the wallet, so they're excluded from the
 * contributed side. Only "completed" payouts count as received — a pending
 * payout hasn't settled yet.
 */
export function calculateNetPosition(
  contributions: ContributionRecord[],
  payouts: PayoutRecord[]
): NetPositionSummary {
  const paidContributions = contributions.filter((record) => record.status !== "missed");
  const completedPayouts = payouts.filter((payout) => payout.status === "completed");

  const circlesByKey = new Map<string, NetPositionCircleBreakdown>();
  const getCircleEntry = (key: string, circleId: string, circleName: string) => {
    const existing = circlesByKey.get(key);
    if (existing) return existing;
    const created: NetPositionCircleBreakdown = {
      circleId,
      circleName,
      contributed: 0,
      received: 0,
      receivedToken: null,
      net: 0,
    };
    circlesByKey.set(key, created);
    return created;
  };

  const tokensByKey = new Map<string, NetPositionTokenBreakdown>();
  const getTokenEntry = (token: string) => {
    const existing = tokensByKey.get(token);
    if (existing) return existing;
    const created: NetPositionTokenBreakdown = { token, contributed: 0, received: 0, net: 0 };
    tokensByKey.set(token, created);
    return created;
  };

  for (const record of paidContributions) {
    const entry = getCircleEntry(record.circleId, record.circleId, record.circleName);
    entry.contributed += record.amount;
    getTokenEntry(CONTRIBUTION_TOKEN).contributed += record.amount;
  }

  for (const payout of completedPayouts) {
    const key = resolvePayoutCircleKey(payout);
    const entry = getCircleEntry(key, payout.circleId || payout.circle_id || key, payout.circle_name);
    entry.received += payout.amount;
    entry.receivedToken = entry.receivedToken && entry.receivedToken !== payout.token_symbol
      ? "mixed"
      : payout.token_symbol;
    getTokenEntry(payout.token_symbol).received += payout.amount;
  }

  const circles = [...circlesByKey.values()]
    .map((entry) => ({ ...entry, net: entry.received - entry.contributed }))
    .sort((a, b) => b.contributed + b.received - (a.contributed + a.received));

  const byToken = [...tokensByKey.values()]
    .map((entry) => ({ ...entry, net: entry.received - entry.contributed }))
    .sort((a, b) => b.contributed + b.received - (a.contributed + a.received));

  const totalContributed = paidContributions.reduce((total, record) => total + record.amount, 0);
  const totalReceived = completedPayouts.reduce((total, payout) => total + payout.amount, 0);

  return {
    totalContributed,
    totalReceived,
    net: totalReceived - totalContributed,
    contributionCount: paidContributions.length,
    payoutCount: completedPayouts.length,
    byToken,
    circles,
  };
}

"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Flag, Clock } from "lucide-react";
import { addNotification } from "@/lib/notifications";
import {
  claimConfirmationReminder,
  confirmPayoutReceived,
  isConfirmationOverdue,
} from "@/lib/payoutConfirmations";
import { usePayoutConfirmations } from "@/hooks/usePayoutConfirmations";
import SensitiveValue from "@/components/ui/SensitiveValue";

interface PayoutReceiptConfirmationProps {
  circleId: string;
  circleName: string;
  round: number;
  /** Display amount, e.g. "300 USDT". */
  amount: string;
  /** When the payout was sent. */
  paidAt: Date | string;
  /** Recipient wallet — the current user. */
  recipient: string;
  /**
   * Opens the dispute flow for this round. When omitted, "Raise a dispute"
   * links to the circle's dispute resolution center instead.
   */
  onDispute?: (round: number) => void;
}

function formatDate(value: Date | string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString();
}

/**
 * Shown to a payout recipient after their payout goes out so they can
 * acknowledge it ("Confirm received") or raise a dispute instead. Sends a
 * one-time reminder notification if the payout is still unconfirmed after
 * three days.
 */
export default function PayoutReceiptConfirmation({
  circleId,
  circleName,
  round,
  amount,
  paidAt,
  recipient,
  onDispute,
}: PayoutReceiptConfirmationProps) {
  const confirmations = usePayoutConfirmations(circleId);
  const confirmation = confirmations[round] ?? null;
  const overdue = isConfirmationOverdue(paidAt, confirmation);

  useEffect(() => {
    if (!overdue) return;
    if (!claimConfirmationReminder(circleId, round, recipient)) return;
    addNotification({
      id: `payout-confirm-reminder-${circleId}-${round}`,
      type: "payout_ready",
      title: "Confirm your payout",
      description: `Did you receive your round ${round} payout from "${circleName}"? Confirm receipt or raise a dispute.`,
      href: `/dashboard/circles/${circleId}#payout-confirmation`,
      circleId,
    });
  }, [overdue, circleId, circleName, round, recipient]);

  // The circle page opens the dispute form for this round when it sees
  // `disputePayoutRound` in the URL (see the dispute resolution center there).
  const disputeHref = `/dashboard/circles/${circleId}?disputePayoutRound=${round}#disputes`;

  if (confirmation?.status === "confirmed") {
    return (
      <div
        id="payout-confirmation"
        className="flex items-start gap-3 rounded-xl border border-[var(--ov-10)] bg-[var(--content)] px-4 py-3 text-sm"
        role="status"
      >
        <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-[var(--success)]" aria-hidden="true" />
        <p className="text-[var(--text)]">
          You confirmed receiving your round {round} payout (<SensitiveValue>{amount}</SensitiveValue>) on{" "}
          {formatDate(confirmation.updatedAt)}.
        </p>
      </div>
    );
  }

  if (confirmation?.status === "disputed") {
    return (
      <div
        id="payout-confirmation"
        className="flex flex-wrap items-start gap-3 rounded-xl border border-[#FF5B5B33] bg-[#FF5B5B12] px-4 py-3 text-sm"
        role="status"
      >
        <Flag size={18} className="mt-0.5 shrink-0 text-[#FF5B5B]" aria-hidden="true" />
        <p className="flex-1 text-[var(--text)]">
          You disputed your round {round} payout on {formatDate(confirmation.updatedAt)}.
        </p>
        <Link href={`/dashboard/circles/${circleId}#disputes`} className="text-xs font-semibold text-[#FF5B5B] hover:underline">
          View dispute
        </Link>
      </div>
    );
  }

  return (
    <section
      id="payout-confirmation"
      aria-labelledby="payout-confirmation-heading"
      className={`space-y-3 rounded-xl border px-4 py-4 ${
        overdue ? "border-amber-500/40 bg-amber-500/10" : "border-[var(--ov-10)] bg-[var(--content)]"
      }`}
    >
      <div className="flex items-start gap-3">
        {overdue ? (
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-500" aria-hidden="true" />
        ) : (
          <Clock size={18} className="mt-0.5 shrink-0 text-[#4B6B76]" aria-hidden="true" />
        )}
        <div className="text-sm">
          <h3 id="payout-confirmation-heading" className="font-semibold text-[var(--text)]">
            Did you receive your payout?
          </h3>
          <p className="mt-1 text-[var(--muted)]">
            Round {round} · <SensitiveValue>{amount}</SensitiveValue> · sent {formatDate(paidAt)}. Confirming lets the
            organizer and members see the payout arrived.
          </p>
          {overdue && (
            <p className="mt-1 font-medium text-amber-600 dark:text-amber-400" role="status">
              Reminder: this payout has been waiting for your confirmation for more than 3 days.
            </p>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => confirmPayoutReceived(circleId, round, recipient)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#4B6B76] px-4 py-2 text-sm font-medium text-white hover:bg-[#3D5A64] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76]"
        >
          <CheckCircle2 size={15} aria-hidden="true" />
          Confirm received
        </button>
        {onDispute ? (
          <button
            type="button"
            onClick={() => onDispute(round)}
            className="inline-flex items-center gap-2 rounded-lg border border-[#FF5B5B33] bg-[#FF5B5B12] px-4 py-2 text-sm font-medium text-[#FF5B5B] hover:bg-[#FF5B5B22] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5B5B]"
          >
            <Flag size={15} aria-hidden="true" />
            Raise a dispute
          </button>
        ) : (
          <Link
            href={disputeHref}
            className="inline-flex items-center gap-2 rounded-lg border border-[#FF5B5B33] bg-[#FF5B5B12] px-4 py-2 text-sm font-medium text-[#FF5B5B] hover:bg-[#FF5B5B22] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5B5B]"
          >
            <Flag size={15} aria-hidden="true" />
            Raise a dispute
          </Link>
        )}
      </div>
    </section>
  );
}

/**
 * Compact variant for tables (e.g. the payouts history page): shows the
 * recipient's confirmation status, or "Confirm received" / "Dispute" actions.
 */
export function PayoutConfirmationCell({
  circleId,
  round,
  paidAt,
  recipient,
}: {
  circleId: string;
  round: number;
  paidAt: Date | string;
  recipient: string;
}) {
  const confirmations = usePayoutConfirmations(circleId);
  const confirmation = confirmations[round] ?? null;

  if (confirmation?.status === "confirmed") {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--success)]">
        <CheckCircle2 size={12} aria-hidden="true" />
        Received
      </span>
    );
  }

  if (confirmation?.status === "disputed") {
    return (
      <Link
        href={`/dashboard/circles/${circleId}#disputes`}
        className="inline-flex items-center gap-1 text-xs font-semibold text-[#FF5B5B] hover:underline"
      >
        <Flag size={12} aria-hidden="true" />
        Disputed
      </Link>
    );
  }

  const overdue = isConfirmationOverdue(paidAt, confirmation);

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={() => confirmPayoutReceived(circleId, round, recipient)}
        className="whitespace-nowrap rounded-md bg-[#4B6B76] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#3D5A64] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76]"
      >
        Confirm received
      </button>
      <Link
        href={`/dashboard/circles/${circleId}?disputePayoutRound=${round}#disputes`}
        className="text-[11px] font-medium text-[#FF5B5B] hover:underline"
      >
        Raise a dispute
      </Link>
      {overdue && (
        <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">Unconfirmed for 3+ days</span>
      )}
    </div>
  );
}

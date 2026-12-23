"use client";

import { useMemo, useState } from "react";
import { Check, X as XIcon } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { useCatchUpPlans } from "@/hooks/useCatchUpPlans";
import {
  approveCatchUpPlan,
  calculateLatePenalty,
  getCatchUpProgress,
  rejectCatchUpPlan,
  type CatchUpPlan,
} from "@/lib/catchUpPlans";
import { formatCurrency } from "@/lib/currencyFormat";
import type { PenaltyConfig } from "@/types/circle";

function shortAddress(address: string) {
  return address.length > 12 ? `${address.slice(0, 6)}...${address.slice(-4)}` : address;
}

function PendingPlanRow({
  plan,
  reviewer,
  penalty,
}: {
  plan: CatchUpPlan;
  reviewer: string;
  penalty?: PenaltyConfig;
}) {
  const { showToast } = useToast();
  const [waivePenalty, setWaivePenalty] = useState(plan.penaltyWaiverRequested);
  const [rejectReason, setRejectReason] = useState("");
  const latePenalty = calculateLatePenalty(plan.missedAmount, penalty);

  function handleApprove() {
    try {
      approveCatchUpPlan(plan.id, { reviewer, penalty, waivePenalty });
      showToast({ title: "Catch-up plan approved", variant: "success" });
    } catch (error) {
      showToast({
        title: "Could not approve plan",
        message: error instanceof Error ? error.message : undefined,
        variant: "error",
      });
    }
  }

  function handleReject() {
    try {
      rejectCatchUpPlan(plan.id, reviewer, rejectReason);
      showToast({ title: "Catch-up plan rejected", variant: "info" });
    } catch (error) {
      showToast({
        title: "Could not reject plan",
        message: error instanceof Error ? error.message : undefined,
        variant: "error",
      });
    }
  }

  return (
    <li className="space-y-3 rounded-xl border border-[var(--ov-0f)] p-4">
      <div>
        <p className="text-sm text-[var(--text)]">
          <span className="font-mono">{shortAddress(plan.memberAddress)}</span> missed round {plan.missedRound} (
          {formatCurrency(plan.missedAmount, "USDT")})
        </p>
        <p className="mt-1 text-xs text-[var(--muted)]">
          Proposes {plan.installmentCount} installments: rounds {plan.installments[0]?.round}–
          {plan.installments[plan.installments.length - 1]?.round}
        </p>
        {plan.note && <p className="mt-1 text-xs italic text-[var(--muted2)]">&ldquo;{plan.note}&rdquo;</p>}
      </div>
      {latePenalty > 0 ? (
        <label className="flex items-start gap-2 text-xs text-[var(--text)]">
          <input type="checkbox" checked={waivePenalty} onChange={(event) => setWaivePenalty(event.target.checked)} className="mt-0.5" />
          Waive the {formatCurrency(latePenalty, "USDT")} late penalty
          {plan.penaltyWaiverRequested ? " (requested by member)" : ""}
        </label>
      ) : (
        <p className="text-xs text-[var(--muted)]">No late penalty applies to this circle.</p>
      )}
      <input
        type="text"
        value={rejectReason}
        onChange={(event) => setRejectReason(event.target.value)}
        placeholder="Reason if rejecting (optional)"
        aria-label="Rejection reason"
        className="w-full rounded-lg border border-[var(--ov-14)] bg-[var(--ov-05)] px-3 py-2 text-xs text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[#4B6B76]"
      />
      <div className="flex gap-2">
        <button
          type="button"
          onClick={handleApprove}
          className="inline-flex items-center gap-1 rounded-lg bg-green-500/20 px-3 py-1.5 text-xs font-medium text-green-600 hover:bg-green-500/30 dark:text-green-400"
        >
          <Check size={13} aria-hidden="true" /> Approve
        </button>
        <button
          type="button"
          onClick={handleReject}
          className="inline-flex items-center gap-1 rounded-lg bg-[#FF5B5B12] px-3 py-1.5 text-xs font-medium text-[#FF5B5B] hover:bg-[#FF5B5B22]"
        >
          <XIcon size={13} aria-hidden="true" /> Reject
        </button>
      </div>
    </li>
  );
}

/**
 * Organizer view of members' catch-up plan proposals for one circle:
 * approve (optionally waiving the late penalty) or reject pending plans, and
 * track progress of approved ones.
 */
export default function CatchUpPlanReview({
  circleId,
  reviewer,
  penalty,
}: {
  circleId: string;
  reviewer: string;
  penalty?: PenaltyConfig;
}) {
  const allPlans = useCatchUpPlans();
  const plans = useMemo(() => allPlans.filter((p) => p.circleId === circleId), [allPlans, circleId]);
  const pending = plans.filter((p) => p.status === "pending");
  const active = plans.filter((p) => p.status === "approved");

  if (pending.length === 0 && active.length === 0) return null;

  return (
    <section aria-labelledby="catch-up-review-heading">
      <div className="flex items-center mb-4">
        <h2 id="catch-up-review-heading" className="text-lg font-bold font-sora text-[var(--text)] shrink-0">
          Catch-up plans
        </h2>
        <div className="ml-4 h-px bg-[var(--ov-1a)] w-full" aria-hidden="true" />
      </div>
      {pending.length > 0 && (
        <ul className="space-y-3">
          {pending.map((plan) => (
            <PendingPlanRow key={plan.id} plan={plan} reviewer={reviewer} penalty={penalty} />
          ))}
        </ul>
      )}
      {active.length > 0 && (
        <ul className="mt-3 space-y-2">
          {active.map((plan) => {
            const progress = getCatchUpProgress(plan);
            return (
              <li key={plan.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--ov-05)] px-4 py-3 text-xs">
                <span className="text-[var(--text)]">
                  <span className="font-mono">{shortAddress(plan.memberAddress)}</span> · round {plan.missedRound} catch-up
                </span>
                <span className="text-[var(--muted)]">
                  {progress.paidCount}/{progress.installmentCount} installments · {formatCurrency(progress.remaining, "USDT")} remaining
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

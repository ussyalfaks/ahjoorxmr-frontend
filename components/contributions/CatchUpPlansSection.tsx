"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { CalendarClock, CheckCircle2, Clock3, XCircle } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { useCatchUpPlans } from "@/hooks/useCatchUpPlans";
import {
  MAX_CATCH_UP_INSTALLMENTS,
  MIN_CATCH_UP_INSTALLMENTS,
  getCatchUpProgress,
  getOpenPlanForMissedRound,
  proposeCatchUpPlan,
  recordCatchUpInstallment,
  splitIntoInstallments,
  type CatchUpPlan,
  type CatchUpPlanStatus,
} from "@/lib/catchUpPlans";
import { formatCurrency } from "@/lib/currencyFormat";
import type { ContributionRecord } from "@/types/contribution";

const STATUS_META: Record<CatchUpPlanStatus, { label: string; className: string; icon: typeof Clock3 }> = {
  pending: { label: "Awaiting organizer", className: "text-[var(--status-late)] bg-[var(--status-late-bg)]", icon: Clock3 },
  approved: { label: "In progress", className: "text-[#4B6B76] bg-[#4B6B761a]", icon: CalendarClock },
  rejected: { label: "Rejected", className: "text-[var(--status-missed)] bg-[var(--status-missed-bg)]", icon: XCircle },
  completed: { label: "Completed", className: "text-[var(--status-paid)] bg-[var(--status-paid-bg)]", icon: CheckCircle2 },
};

function ProposalForm({
  record,
  memberAddress,
  onDone,
}: {
  record: ContributionRecord;
  memberAddress: string;
  onDone: () => void;
}) {
  const { showToast } = useToast();
  const [rounds, setRounds] = useState(3);
  const [requestWaiver, setRequestWaiver] = useState(false);
  const [note, setNote] = useState("");
  const preview = useMemo(
    () => splitIntoInstallments(record.amount, rounds, record.round + 1),
    [record.amount, record.round, rounds]
  );

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      proposeCatchUpPlan({
        circleId: record.circleId,
        circleName: record.circleName,
        memberAddress,
        missedRound: record.round,
        missedAmount: record.amount,
        installmentCount: rounds,
        penaltyWaiverRequested: requestWaiver,
        note,
      });
      showToast({
        title: "Catch-up plan proposed",
        message: `Your organizer will review the plan for ${record.circleName} round ${record.round}.`,
        variant: "success",
      });
      onDone();
    } catch (error) {
      showToast({
        title: "Could not propose plan",
        message: error instanceof Error ? error.message : "The plan could not be saved.",
        variant: "error",
      });
    }
  }

  const formId = `catch-up-${record.id}`;
  return (
    <form onSubmit={handleSubmit} className="mt-3 space-y-3 rounded-xl border border-[var(--ov-14)] bg-[var(--content)] p-4" aria-labelledby={`${formId}-heading`}>
      <h4 id={`${formId}-heading`} className="text-sm font-semibold text-[var(--text)]">
        Split {formatCurrency(record.amount, "USDT")} over the next rounds
      </h4>
      <label className="block text-xs text-[var(--muted)]">
        Number of rounds
        <select
          value={rounds}
          onChange={(event) => setRounds(Number(event.target.value))}
          className="mt-1.5 w-full rounded-lg border border-[var(--ov-14)] bg-[var(--ov-05)] px-3 py-2 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[#4B6B76]"
        >
          {Array.from({ length: MAX_CATCH_UP_INSTALLMENTS - MIN_CATCH_UP_INSTALLMENTS + 1 }, (_, i) => i + MIN_CATCH_UP_INSTALLMENTS).map((n) => (
            <option key={n} value={n}>{n} rounds</option>
          ))}
        </select>
      </label>
      <ul className="space-y-1 text-xs text-[var(--muted)]" aria-label="Installment preview">
        {preview.map((installment) => (
          <li key={installment.round} className="flex justify-between">
            <span>Round {installment.round}</span>
            <span className="tabular-nums text-[var(--text)]">+{formatCurrency(installment.amount, "USDT")}</span>
          </li>
        ))}
      </ul>
      <label className="flex items-start gap-2 text-xs text-[var(--text)]">
        <input type="checkbox" checked={requestWaiver} onChange={(event) => setRequestWaiver(event.target.checked)} className="mt-0.5" />
        Ask the organizer to waive the late penalty
      </label>
      <label className="block text-xs text-[var(--muted)]">
        Note to organizer (optional)
        <textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          rows={2}
          maxLength={280}
          className="mt-1.5 w-full rounded-lg border border-[var(--ov-14)] bg-[var(--ov-05)] px-3 py-2 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[#4B6B76]"
        />
      </label>
      <div className="flex gap-2">
        <button type="submit" className="rounded-lg bg-[#4B6B76] px-4 py-2 text-sm font-medium text-white">Propose plan</button>
        <button type="button" onClick={onDone} className="rounded-lg px-4 py-2 text-sm text-[var(--muted)] hover:bg-[var(--ov-0a)]">Cancel</button>
      </div>
    </form>
  );
}

function PlanCard({ plan }: { plan: CatchUpPlan }) {
  const { showToast } = useToast();
  const meta = STATUS_META[plan.status];
  const StatusIcon = meta.icon;
  const progress = getCatchUpProgress(plan);

  function handlePayInstallment() {
    try {
      const updated = recordCatchUpInstallment(plan.id);
      showToast({
        title: updated.status === "completed" ? "Catch-up plan completed" : "Installment recorded",
        message:
          updated.status === "completed"
            ? `You're fully caught up on ${plan.circleName}.`
            : `${formatCurrency(progress.nextInstallment?.amount ?? 0, "USDT")} recorded for round ${progress.nextInstallment?.round}.`,
        variant: "success",
      });
    } catch (error) {
      showToast({
        title: "Could not record installment",
        message: error instanceof Error ? error.message : "The installment could not be saved.",
        variant: "error",
      });
    }
  }

  return (
    <li className="rounded-xl border border-[var(--ov-0f)] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href={`/dashboard/circles/${plan.circleId}`} className="font-semibold text-[var(--text)] hover:underline">
            {plan.circleName}
          </Link>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Missed round {plan.missedRound} · {formatCurrency(plan.missedAmount, "USDT")} over {plan.installmentCount} rounds
          </p>
        </div>
        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${meta.className}`}>
          <StatusIcon size={12} aria-hidden="true" /> {meta.label}
        </span>
      </div>

      {(plan.status === "approved" || plan.status === "completed") && (
        <>
          <div
            className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--ov-0a)]"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress.percent}
            aria-label={`${plan.circleName} catch-up progress`}
          >
            <div className="h-full rounded-full bg-[#4B6B76] transition-all" style={{ width: `${progress.percent}%` }} />
          </div>
          <p className="mt-2 text-xs text-[var(--muted)]">
            {formatCurrency(progress.paid, "USDT")} of {formatCurrency(progress.total, "USDT")} paid · {progress.paidCount}/{progress.installmentCount} installments
          </p>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {plan.penaltyWaived
              ? "Late penalty waived by organizer."
              : plan.penaltyAmount > 0
                ? `Includes ${formatCurrency(plan.penaltyAmount, "USDT")} late penalty.`
                : "No late penalty applied."}
          </p>
        </>
      )}

      {plan.status === "pending" && (
        <p className="mt-2 text-xs text-[var(--muted)]">
          {plan.penaltyWaiverRequested ? "Penalty waiver requested. " : ""}Waiting for the organizer to approve or reject.
        </p>
      )}

      {plan.status === "rejected" && (
        <p className="mt-2 text-xs text-[var(--status-missed)]">
          {plan.rejectionReason ? `Rejected: ${plan.rejectionReason}` : "The organizer rejected this plan."} You can propose a new one.
        </p>
      )}

      {plan.status === "approved" && progress.nextInstallment && (
        <button
          type="button"
          onClick={handlePayInstallment}
          className="mt-3 rounded-lg bg-[#4B6B76] px-3 py-1.5 text-xs font-medium text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76]"
        >
          Pay round {progress.nextInstallment.round} installment ({formatCurrency(progress.nextInstallment.amount, "USDT")})
        </button>
      )}
    </li>
  );
}

/**
 * Lists the member's missed contributions with a "propose catch-up plan"
 * action, plus every catch-up plan they've proposed and its progress.
 */
export default function CatchUpPlansSection({
  records,
  memberAddress,
}: {
  records: ContributionRecord[];
  memberAddress: string;
}) {
  const allPlans = useCatchUpPlans();
  const [proposingId, setProposingId] = useState<string | null>(null);

  const plans = useMemo(
    () => allPlans.filter((p) => p.memberAddress.toLowerCase() === memberAddress.toLowerCase()),
    [allPlans, memberAddress]
  );
  const uncoveredMissed = useMemo(
    () =>
      records.filter(
        (r) => r.status === "missed" && !getOpenPlanForMissedRound(plans, r.circleId, memberAddress, r.round)
      ),
    [records, plans, memberAddress]
  );

  if (uncoveredMissed.length === 0 && plans.length === 0) return null;

  return (
    <section className="rounded-2xl border border-[var(--ov-12)] bg-[var(--modal)] p-4 sm:p-5" aria-labelledby="catch-up-heading">
      <h2 id="catch-up-heading" className="text-lg font-semibold text-[var(--text)]">Catch-up plans</h2>
      <p className="mt-1 text-xs text-[var(--muted)]">
        Missed a round? Split the missed amount over your next rounds once your organizer approves.
      </p>

      {uncoveredMissed.length > 0 && (
        <ul className="mt-4 space-y-3">
          {uncoveredMissed.map((record) => (
            <li key={record.id} className="rounded-xl border border-dashed border-[var(--ov-1a)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-[var(--text)]">
                  <span className="font-semibold">{record.circleName}</span> · Round {record.round} missed ({formatCurrency(record.amount, "USDT")})
                </p>
                {proposingId !== record.id && (
                  <button
                    type="button"
                    onClick={() => setProposingId(record.id)}
                    className="rounded-lg border border-[var(--ov-14)] px-3 py-1.5 text-xs text-[var(--text)] hover:bg-[var(--ov-05)]"
                  >
                    Propose catch-up plan
                  </button>
                )}
              </div>
              {proposingId === record.id && (
                <ProposalForm record={record} memberAddress={memberAddress} onDone={() => setProposingId(null)} />
              )}
            </li>
          ))}
        </ul>
      )}

      {plans.length > 0 && (
        <ul className="mt-4 space-y-3">
          {plans.map((plan) => (
            <PlanCard key={plan.id} plan={plan} />
          ))}
        </ul>
      )}
    </section>
  );
}

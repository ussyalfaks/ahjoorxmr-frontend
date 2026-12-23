"use client";

import { useState } from "react";
import { AlertCircle, TrendingUp, TrendingDown, Info } from "lucide-react";
import { createContributionProposal } from "@/lib/contributionProposals";
import type { CreateProposalInput } from "@/types/proposal";

interface CreateProposalFormProps {
  circleId: string;
  circleName: string;
  currentAmount: number;
  memberCount: number;
  organizerAddress: string;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export default function CreateProposalForm({
  circleId,
  circleName,
  currentAmount,
  memberCount,
  organizerAddress,
  onSuccess,
  onCancel,
}: CreateProposalFormProps) {
  const [proposedAmount, setProposedAmount] = useState("");
  const [reason, setReason] = useState("");
  const [quorumPercentage, setQuorumPercentage] = useState("50");
  const [approvalThreshold, setApprovalThreshold] = useState("66");
  const [expiresInHours, setExpiresInHours] = useState("72");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const proposedAmountNum = parseFloat(proposedAmount) || 0;
  const diff = proposedAmountNum - currentAmount;
  const changePercentage = currentAmount > 0 ? Math.abs(diff / currentAmount) * 100 : 0;
  const isIncrease = diff > 0;
  const isDecrease = diff < 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!proposedAmount || proposedAmountNum <= 0) {
      setError("Please enter a valid contribution amount.");
      return;
    }

    if (proposedAmountNum === currentAmount) {
      setError("Proposed amount must be different from the current amount.");
      return;
    }

    if (!reason.trim()) {
      setError("Please provide a reason for this change.");
      return;
    }

    if (reason.trim().length < 10) {
      setError("Reason must be at least 10 characters.");
      return;
    }

    setSubmitting(true);

    try {
      const input: CreateProposalInput = {
        circleId,
        circleName,
        proposedBy: organizerAddress,
        currentAmount,
        proposedAmount: proposedAmountNum,
        reason: reason.trim(),
        eligibleVoters: memberCount,
        quorumPercentage: parseInt(quorumPercentage),
        approvalThreshold: parseInt(approvalThreshold),
        expiresInHours: parseInt(expiresInHours),
      };

      createContributionProposal(input);
      
      // Reset form
      setProposedAmount("");
      setReason("");
      setQuorumPercentage("50");
      setApprovalThreshold("66");
      setExpiresInHours("72");
      
      onSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create proposal.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div className="flex items-start gap-2 rounded-lg bg-red-500/10 border border-red-500/20 px-4 py-3 text-sm text-red-400">
          <AlertCircle size={16} className="mt-0.5 flex-shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-[var(--ov-05)] rounded-xl p-4 space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="text-[var(--muted)]">Current amount</span>
          <span className="font-semibold text-[var(--text)]">{currentAmount.toFixed(2)} USDT</span>
        </div>
        {proposedAmountNum > 0 && proposedAmountNum !== currentAmount && (
          <>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[var(--muted)]">Proposed amount</span>
              <span className="font-semibold text-[var(--text)]">{proposedAmountNum.toFixed(2)} USDT</span>
            </div>
            <div className="flex items-center gap-2 pt-2 border-t border-[var(--ov-14)]">
              {isIncrease && (
                <TrendingUp size={16} className="text-orange-400" aria-hidden="true" />
              )}
              {isDecrease && (
                <TrendingDown size={16} className="text-green-400" aria-hidden="true" />
              )}
              <span className={`text-sm font-medium ${isIncrease ? "text-orange-400" : "text-green-400"}`}>
                {isIncrease ? "+" : ""}{diff.toFixed(2)} USDT ({changePercentage.toFixed(1)}% {isIncrease ? "increase" : "decrease"})
              </span>
            </div>
          </>
        )}
      </div>

      <div>
        <label htmlFor="proposed-amount" className="block text-sm font-medium text-[var(--text)] mb-2">
          Proposed Contribution Amount <span className="text-red-400">*</span>
        </label>
        <div className="relative">
          <input
            id="proposed-amount"
            type="number"
            min="0.01"
            step="0.01"
            value={proposedAmount}
            onChange={(e) => setProposedAmount(e.target.value)}
            placeholder={`e.g., ${currentAmount * 1.2}`}
            className="w-full bg-[var(--ov-0a)] border border-[var(--ov-14)] rounded-xl px-4 py-2.5 pr-16 text-[var(--text)] placeholder:text-[var(--faint)] focus:outline-none focus:ring-2 focus:ring-[#4B6B76]"
            required
          />
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-[var(--muted)]">USDT</span>
        </div>
      </div>

      <div>
        <label htmlFor="reason" className="block text-sm font-medium text-[var(--text)] mb-2">
          Reason for Change <span className="text-red-400">*</span>
        </label>
        <textarea
          id="reason"
          rows={4}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Explain why this change is necessary. Members will see this reason when voting."
          className="w-full resize-y bg-[var(--ov-0a)] border border-[var(--ov-14)] rounded-xl px-4 py-3 text-[var(--text)] placeholder:text-[var(--faint)] focus:outline-none focus:ring-2 focus:ring-[#4B6B76]"
          required
        />
        <p className="mt-1.5 text-xs text-[var(--muted)]">
          {reason.trim().length} / 10 minimum characters
        </p>
      </div>

      <div>
        <button
          type="button"
          onClick={() => setShowAdvanced(!showAdvanced)}
          className="flex items-center gap-2 text-sm text-[#4B6B76] hover:text-[#3D5A64] transition-colors"
        >
          <Info size={14} aria-hidden="true" />
          {showAdvanced ? "Hide" : "Show"} Advanced Settings
        </button>
      </div>

      {showAdvanced && (
        <div className="bg-[var(--ov-05)] rounded-xl p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="quorum" className="block text-xs text-[var(--muted)] mb-1.5">
                Quorum (%)
              </label>
              <input
                id="quorum"
                type="number"
                min="1"
                max="100"
                value={quorumPercentage}
                onChange={(e) => setQuorumPercentage(e.target.value)}
                className="w-full bg-[var(--ov-0a)] border border-[var(--ov-14)] rounded-lg px-3 py-2 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[#4B6B76]"
              />
              <p className="mt-1 text-[10px] text-[var(--faint)]">
                Min. {quorumPercentage}% of members must vote
              </p>
            </div>

            <div>
              <label htmlFor="approval" className="block text-xs text-[var(--muted)] mb-1.5">
                Approval (%)
              </label>
              <input
                id="approval"
                type="number"
                min="50"
                max="100"
                value={approvalThreshold}
                onChange={(e) => setApprovalThreshold(e.target.value)}
                className="w-full bg-[var(--ov-0a)] border border-[var(--ov-14)] rounded-lg px-3 py-2 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[#4B6B76]"
              />
              <p className="mt-1 text-[10px] text-[var(--faint)]">
                Need {approvalThreshold}% approve votes
              </p>
            </div>

            <div>
              <label htmlFor="expires" className="block text-xs text-[var(--muted)] mb-1.5">
                Expires in (hours)
              </label>
              <input
                id="expires"
                type="number"
                min="1"
                max="720"
                value={expiresInHours}
                onChange={(e) => setExpiresInHours(e.target.value)}
                className="w-full bg-[var(--ov-0a)] border border-[var(--ov-14)] rounded-lg px-3 py-2 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[#4B6B76]"
              />
              <p className="mt-1 text-[10px] text-[var(--faint)]">
                {parseInt(expiresInHours) >= 24 ? `${Math.round(parseInt(expiresInHours) / 24)} days` : `${expiresInHours} hours`}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2 text-xs text-[var(--muted)]">
            <Info size={14} className="mt-0.5 flex-shrink-0" aria-hidden="true" />
            <p>
              Quorum ensures enough members participate. Approval threshold determines what percentage of votes must be "approve" for the proposal to pass.
            </p>
          </div>
        </div>
      )}

      <div className="flex items-center gap-3 pt-2">
        <button
          type="submit"
          disabled={submitting || !proposedAmount || !reason.trim() || proposedAmountNum === currentAmount}
          className="px-5 py-2.5 bg-[#4B6B76] hover:bg-[#3D5A64] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76]"
        >
          {submitting ? "Creating Proposal..." : "Create Proposal"}
        </button>

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="px-5 py-2.5 bg-[var(--ov-0a)] hover:bg-[var(--ov-14)] disabled:opacity-60 text-[var(--text)] text-sm font-medium rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76]"
          >
            Cancel
          </button>
        )}
      </div>

      <div className="flex items-start gap-2 bg-blue-500/10 border border-blue-500/20 rounded-lg px-4 py-3 text-xs text-blue-400">
        <Info size={14} className="mt-0.5 flex-shrink-0" aria-hidden="true" />
        <p>
          All {memberCount} circle members will be notified and can vote on this proposal. The change will only take effect for future rounds if approved.
        </p>
      </div>
    </form>
  );
}

"use client";

import { useState } from "react";
import {
  ThumbsUp,
  ThumbsDown,
  TrendingUp,
  TrendingDown,
  Clock,
  Users,
  CheckCircle2,
  XCircle,
  AlertCircle,
  MessageSquare,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { voteOnProposal, calculateProposalStats, formatProposalChange } from "@/lib/contributionProposals";
import type { ContributionAmountProposal, VoteChoice } from "@/types/proposal";

interface ProposalCardProps {
  proposal: ContributionAmountProposal;
  userAddress: string;
  onVoteSuccess?: () => void;
  showVotes?: boolean;
}

export default function ProposalCard({
  proposal,
  userAddress,
  onVoteSuccess,
  showVotes = false,
}: ProposalCardProps) {
  const [voting, setVoting] = useState(false);
  const [comment, setComment] = useState("");
  const [showComment, setShowComment] = useState(false);
  const [showAllVotes, setShowAllVotes] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stats = calculateProposalStats(proposal, userAddress);
  const { change, changeType, changePercentage } = formatProposalChange(proposal);

  const isActive = proposal.status === "active";
  const isExpired = proposal.status === "expired";
  const isApproved = proposal.status === "approved";
  const isRejected = proposal.status === "rejected";

  const expiresAt = new Date(proposal.expiresAt);
  const now = new Date();
  const timeRemaining = expiresAt.getTime() - now.getTime();
  const hoursRemaining = Math.max(0, Math.floor(timeRemaining / (1000 * 60 * 60)));
  const daysRemaining = Math.floor(hoursRemaining / 24);

  const handleVote = async (choice: VoteChoice) => {
    if (!isActive || stats.hasUserVoted) return;

    setError(null);
    setVoting(true);

    try {
      await voteOnProposal(
        proposal.circleId,
        proposal.id,
        userAddress,
        choice,
        comment.trim() || undefined
      );
      setComment("");
      setShowComment(false);
      onVoteSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cast vote.");
    } finally {
      setVoting(false);
    }
  };

  const getStatusBadge = () => {
    if (isApproved) {
      return (
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-green-500/10 border border-green-500/20 text-xs font-medium text-green-400">
          <CheckCircle2 size={12} aria-hidden="true" />
          Approved
        </div>
      );
    }
    if (isRejected) {
      return (
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-500/10 border border-red-500/20 text-xs font-medium text-red-400">
          <XCircle size={12} aria-hidden="true" />
          Rejected
        </div>
      );
    }
    if (isExpired) {
      return (
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gray-500/10 border border-gray-500/20 text-xs font-medium text-gray-400">
          <Clock size={12} aria-hidden="true" />
          Expired
        </div>
      );
    }
    return (
      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-xs font-medium text-blue-400">
        <Clock size={12} aria-hidden="true" />
        Active
      </div>
    );
  };

  const truncateAddress = (address: string) =>
    `${address.slice(0, 6)}...${address.slice(-4)}`;

  return (
    <div className="bg-[var(--content)] rounded-2xl border border-[var(--ov-14)] p-6 space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            {getStatusBadge()}
            {isActive && (
              <span className="text-xs text-[var(--muted)]">
                {daysRemaining > 0
                  ? `${daysRemaining} day${daysRemaining !== 1 ? "s" : ""} left`
                  : `${hoursRemaining} hour${hoursRemaining !== 1 ? "s" : ""} left`}
              </span>
            )}
          </div>
          <h3 className="text-lg font-semibold font-sora text-[var(--text)] mb-1">
            Contribution Amount Change
          </h3>
          <p className="text-xs text-[var(--muted)]">
            Proposed by {truncateAddress(proposal.proposedBy)} •{" "}
            {new Date(proposal.createdAt).toLocaleDateString()}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {changeType === "increase" && (
            <TrendingUp size={24} className="text-orange-400" aria-hidden="true" />
          )}
          {changeType === "decrease" && (
            <TrendingDown size={24} className="text-green-400" aria-hidden="true" />
          )}
        </div>
      </div>

      {/* Amount Change */}
      <div className="bg-[var(--ov-05)] rounded-xl p-4 space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="text-[var(--muted)]">Current amount</span>
          <span className="font-semibold text-[var(--text)]">
            {proposal.currentAmount.toFixed(2)} USDT
          </span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-[var(--muted)]">Proposed amount</span>
          <span className="font-semibold text-[var(--text)]">
            {proposal.proposedAmount.toFixed(2)} USDT
          </span>
        </div>
        <div className="flex items-center justify-between pt-2 border-t border-[var(--ov-14)]">
          <span className="text-sm text-[var(--muted)]">Change</span>
          <span
            className={`text-sm font-semibold ${
              changeType === "increase" ? "text-orange-400" : "text-green-400"
            }`}
          >
            {change} ({changePercentage}%)
          </span>
        </div>
      </div>

      {/* Reason */}
      <div>
        <h4 className="text-sm font-medium text-[var(--text)] mb-2">Reason</h4>
        <p className="text-sm text-[var(--muted)] leading-relaxed whitespace-pre-wrap">
          {proposal.reason}
        </p>
      </div>

      {/* Voting Stats */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-[var(--ov-05)] rounded-lg p-3">
          <div className="flex items-center gap-2 mb-1">
            <ThumbsUp size={14} className="text-green-400" aria-hidden="true" />
            <span className="text-xs text-[var(--muted)]">Approve</span>
          </div>
          <div className="text-xl font-bold text-[var(--text)]">
            {stats.approveVotes}
            <span className="text-sm font-normal text-[var(--muted)] ml-1">
              ({stats.approvePercentage}%)
            </span>
          </div>
        </div>

        <div className="bg-[var(--ov-05)] rounded-lg p-3">
          <div className="flex items-center gap-2 mb-1">
            <ThumbsDown size={14} className="text-red-400" aria-hidden="true" />
            <span className="text-xs text-[var(--muted)]">Reject</span>
          </div>
          <div className="text-xl font-bold text-[var(--text)]">
            {stats.rejectVotes}
            <span className="text-sm font-normal text-[var(--muted)] ml-1">
              ({stats.rejectPercentage}%)
            </span>
          </div>
        </div>
      </div>

      {/* Quorum Progress */}
      <div>
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="flex items-center gap-1.5 text-[var(--muted)]">
            <Users size={12} aria-hidden="true" />
            Participation
          </span>
          <span className="font-medium text-[var(--text)]">
            {stats.totalVotes} / {proposal.eligibleVoters} voted ({stats.quorumPercentage}%)
          </span>
        </div>
        <div className="relative h-2 bg-[var(--ov-14)] rounded-full overflow-hidden">
          <div
            className={`absolute left-0 top-0 h-full rounded-full transition-all ${
              stats.quorumReached ? "bg-green-500" : "bg-blue-500"
            }`}
            style={{ width: `${Math.min(100, stats.quorumPercentage)}%` }}
          />
        </div>
        <p className="text-[10px] text-[var(--faint)] mt-1">
          {stats.quorumReached ? "✓ " : ""}Quorum: {proposal.quorumPercentage}% required
          {stats.quorumReached ? " (reached)" : ""}
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg bg-red-500/10 border border-red-500/20 px-4 py-3 text-sm text-red-400">
          <AlertCircle size={16} className="mt-0.5 flex-shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Voting Actions */}
      {isActive && !stats.hasUserVoted && (
        <div className="space-y-3 pt-2 border-t border-[var(--ov-14)]">
          {showComment && (
            <div>
              <label htmlFor={`comment-${proposal.id}`} className="block text-xs text-[var(--muted)] mb-1.5">
                Add a comment (optional)
              </label>
              <textarea
                id={`comment-${proposal.id}`}
                rows={2}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share your thoughts..."
                className="w-full resize-none bg-[var(--ov-0a)] border border-[var(--ov-14)] rounded-lg px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--faint)] focus:outline-none focus:ring-2 focus:ring-[#4B6B76]"
              />
            </div>
          )}

          <div className="flex items-center gap-3">
            <button
              onClick={() => handleVote("approve")}
              disabled={voting}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-green-500/10 hover:bg-green-500/20 border border-green-500/20 hover:border-green-500/30 disabled:opacity-60 disabled:cursor-not-allowed text-green-400 text-sm font-medium rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-500"
            >
              <ThumbsUp size={16} aria-hidden="true" />
              {voting ? "Voting..." : "Approve"}
            </button>

            <button
              onClick={() => handleVote("reject")}
              disabled={voting}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 hover:border-red-500/30 disabled:opacity-60 disabled:cursor-not-allowed text-red-400 text-sm font-medium rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
            >
              <ThumbsDown size={16} aria-hidden="true" />
              {voting ? "Voting..." : "Reject"}
            </button>

            <button
              onClick={() => setShowComment(!showComment)}
              className="p-2.5 bg-[var(--ov-0a)] hover:bg-[var(--ov-14)] text-[var(--text)] rounded-lg transition-colors"
              title={showComment ? "Hide comment" : "Add comment"}
            >
              <MessageSquare size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* User's Vote */}
      {stats.hasUserVoted && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-lg bg-[var(--ov-05)] border border-[var(--ov-14)]">
          {stats.userVote === "approve" ? (
            <ThumbsUp size={16} className="text-green-400" aria-hidden="true" />
          ) : (
            <ThumbsDown size={16} className="text-red-400" aria-hidden="true" />
          )}
          <span className="text-sm text-[var(--text)]">
            You voted to <span className="font-semibold">{stats.userVote}</span> this proposal
          </span>
        </div>
      )}

      {/* Show All Votes */}
      {showVotes && proposal.votes.length > 0 && (
        <div className="pt-2 border-t border-[var(--ov-14)]">
          <button
            onClick={() => setShowAllVotes(!showAllVotes)}
            className="flex items-center gap-2 text-sm text-[#4B6B76] hover:text-[#3D5A64] transition-colors mb-3"
          >
            {showAllVotes ? (
              <ChevronUp size={16} aria-hidden="true" />
            ) : (
              <ChevronDown size={16} aria-hidden="true" />
            )}
            {showAllVotes ? "Hide" : "Show"} all votes ({proposal.votes.length})
          </button>

          {showAllVotes && (
            <div className="space-y-2">
              {proposal.votes.map((vote) => (
                <div
                  key={`${vote.voterAddress}-${vote.votedAt}`}
                  className="flex items-start gap-3 p-3 rounded-lg bg-[var(--ov-05)]"
                >
                  <div
                    className={`mt-0.5 ${
                      vote.choice === "approve" ? "text-green-400" : "text-red-400"
                    }`}
                  >
                    {vote.choice === "approve" ? (
                      <ThumbsUp size={14} aria-hidden="true" />
                    ) : (
                      <ThumbsDown size={14} aria-hidden="true" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-medium text-[var(--text)]">
                        {truncateAddress(vote.voterAddress)}
                      </span>
                      <span className="text-[10px] text-[var(--faint)]">
                        {new Date(vote.votedAt).toLocaleDateString()}
                      </span>
                    </div>
                    {vote.comment && (
                      <p className="text-xs text-[var(--muted)] leading-relaxed">
                        {vote.comment}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Final Result Message */}
      {!isActive && (
        <div
          className={`flex items-start gap-2 rounded-lg px-4 py-3 text-sm ${
            isApproved
              ? "bg-green-500/10 border border-green-500/20 text-green-400"
              : "bg-red-500/10 border border-red-500/20 text-red-400"
          }`}
        >
          {isApproved ? (
            <CheckCircle2 size={16} className="mt-0.5 flex-shrink-0" aria-hidden="true" />
          ) : (
            <XCircle size={16} className="mt-0.5 flex-shrink-0" aria-hidden="true" />
          )}
          <div>
            <p className="font-medium">
              {isApproved
                ? "Proposal approved!"
                : isExpired
                ? "Proposal expired"
                : "Proposal rejected"}
            </p>
            <p className="text-xs opacity-80 mt-0.5">
              {isApproved
                ? "The new contribution amount will apply to future rounds."
                : isExpired
                ? "The voting period ended without reaching a decision."
                : "The proposal did not receive enough support."}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

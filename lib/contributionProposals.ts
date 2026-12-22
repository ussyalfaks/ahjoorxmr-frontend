import { safeStorage } from "@/lib/safeStorage";
import type {
  ContributionAmountProposal,
  CreateProposalInput,
  ProposalStats,
  ProposalStatus,
  VoteChoice,
} from "@/types/proposal";

const PROPOSALS_KEY = "ahjoorxmr:contribution-proposals";
export const PROPOSALS_UPDATED_EVENT = "ahjoorxmr:proposals-updated";

function readAll(): Record<string, ContributionAmountProposal[]> {
  const parsed = safeStorage.getJSON<unknown>(PROPOSALS_KEY, {});
  return parsed && typeof parsed === "object" ? (parsed as Record<string, ContributionAmountProposal[]>) : {};
}

function writeAll(data: Record<string, ContributionAmountProposal[]>, circleId: string): void {
  safeStorage.setJSON(PROPOSALS_KEY, data);
  window.dispatchEvent(new CustomEvent(PROPOSALS_UPDATED_EVENT, { detail: { circleId } }));
}

/**
 * Get all proposals for a circle, sorted by creation date (newest first)
 */
export function getCircleProposals(circleId: string): ContributionAmountProposal[] {
  return (readAll()[circleId] ?? []).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

/**
 * Get active proposals for a circle (not expired, approved, or rejected)
 */
export function getActiveProposals(circleId: string): ContributionAmountProposal[] {
  const now = new Date();
  return getCircleProposals(circleId).filter((proposal) => {
    if (proposal.status !== "active") return false;
    const expiresAt = new Date(proposal.expiresAt);
    return expiresAt > now;
  });
}

/**
 * Create a new contribution amount change proposal
 */
export function createContributionProposal(input: CreateProposalInput): ContributionAmountProposal {
  const {
    circleId,
    circleName,
    proposedBy,
    currentAmount,
    proposedAmount,
    reason,
    eligibleVoters,
    quorumPercentage = 50,
    approvalThreshold = 66,
    expiresInHours = 72,
  } = input;

  // Validation
  if (!circleId || !proposedBy || !reason.trim()) {
    throw new Error("Circle ID, proposer, and reason are required.");
  }
  if (currentAmount <= 0 || proposedAmount <= 0) {
    throw new Error("Contribution amounts must be positive.");
  }
  if (currentAmount === proposedAmount) {
    throw new Error("Proposed amount must be different from current amount.");
  }
  if (eligibleVoters < 2) {
    throw new Error("At least 2 eligible voters required for a proposal.");
  }
  if (quorumPercentage < 1 || quorumPercentage > 100) {
    throw new Error("Quorum percentage must be between 1 and 100.");
  }
  if (approvalThreshold < 50 || approvalThreshold > 100) {
    throw new Error("Approval threshold must be between 50 and 100.");
  }
  if (expiresInHours < 1 || expiresInHours > 720) {
    throw new Error("Expiry must be between 1 and 720 hours (30 days).");
  }

  // Check for duplicate active proposals
  const activeProposals = getActiveProposals(circleId);
  if (activeProposals.some((p) => p.proposedAmount === proposedAmount)) {
    throw new Error("An active proposal for this amount already exists.");
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + expiresInHours * 60 * 60 * 1000);

  const proposal: ContributionAmountProposal = {
    id: `proposal-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    circleId,
    circleName,
    type: "contribution_amount_change",
    proposedBy,
    currentAmount,
    proposedAmount,
    reason: reason.trim(),
    status: "active",
    votes: [],
    createdAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
    quorumPercentage,
    approvalThreshold,
    eligibleVoters,
  };

  const all = readAll();
  all[circleId] = [proposal, ...(all[circleId] ?? [])];
  writeAll(all, circleId);
  return proposal;
}

/**
 * Calculate proposal statistics including vote counts and percentages
 */
export function calculateProposalStats(
  proposal: ContributionAmountProposal,
  userAddress?: string
): ProposalStats {
  const totalVotes = proposal.votes.length;
  const approveVotes = proposal.votes.filter((v) => v.choice === "approve").length;
  const rejectVotes = proposal.votes.filter((v) => v.choice === "reject").length;

  const approvePercentage = totalVotes > 0 ? Math.round((approveVotes / totalVotes) * 100) : 0;
  const rejectPercentage = totalVotes > 0 ? Math.round((rejectVotes / totalVotes) * 100) : 0;
  const quorumPercentage = Math.round((totalVotes / proposal.eligibleVoters) * 100);
  const quorumReached = quorumPercentage >= proposal.quorumPercentage;

  let hasUserVoted = false;
  let userVote: VoteChoice | undefined;
  if (userAddress) {
    const normalizedAddress = userAddress.toLowerCase();
    const vote = proposal.votes.find((v) => v.voterAddress.toLowerCase() === normalizedAddress);
    hasUserVoted = !!vote;
    userVote = vote?.choice;
  }

  return {
    totalVotes,
    approveVotes,
    rejectVotes,
    approvePercentage,
    rejectPercentage,
    quorumReached,
    quorumPercentage,
    hasUserVoted,
    userVote,
  };
}

/**
 * Cast a vote on a proposal
 */
export function voteOnProposal(
  circleId: string,
  proposalId: string,
  voterAddress: string,
  choice: VoteChoice,
  comment?: string
): ContributionAmountProposal {
  if (!voterAddress || !choice) {
    throw new Error("Voter address and choice are required.");
  }

  const all = readAll();
  const proposals = all[circleId] ?? [];
  const proposalIndex = proposals.findIndex((p) => p.id === proposalId);

  if (proposalIndex === -1) {
    throw new Error("Proposal not found.");
  }

  const proposal = proposals[proposalIndex];

  // Check if proposal is still active
  if (proposal.status !== "active") {
    throw new Error("This proposal is no longer active.");
  }

  const now = new Date();
  const expiresAt = new Date(proposal.expiresAt);
  if (expiresAt <= now) {
    throw new Error("This proposal has expired.");
  }

  const normalizedAddress = voterAddress.toLowerCase();

  // Check if user already voted
  const existingVoteIndex = proposal.votes.findIndex(
    (v) => v.voterAddress.toLowerCase() === normalizedAddress
  );

  const vote = {
    voterAddress,
    choice,
    votedAt: now.toISOString(),
    comment: comment?.trim(),
  };

  // Update or add vote
  if (existingVoteIndex !== -1) {
    proposal.votes[existingVoteIndex] = vote;
  } else {
    proposal.votes.push(vote);
  }

  proposals[proposalIndex] = proposal;
  all[circleId] = proposals;
  writeAll(all, circleId);

  // Auto-resolve if conditions are met
  checkAndResolveProposal(circleId, proposalId);

  return proposal;
}

/**
 * Check if a proposal should be automatically resolved based on votes
 */
function checkAndResolveProposal(circleId: string, proposalId: string): void {
  const all = readAll();
  const proposals = all[circleId] ?? [];
  const proposalIndex = proposals.findIndex((p) => p.id === proposalId);

  if (proposalIndex === -1) return;

  const proposal = proposals[proposalIndex];
  if (proposal.status !== "active") return;

  const stats = calculateProposalStats(proposal);

  // Check if everyone has voted
  const allVoted = proposal.votes.length === proposal.eligibleVoters;

  // Check if quorum is reached and threshold is met
  if (stats.quorumReached && stats.approvePercentage >= proposal.approvalThreshold) {
    proposal.status = "approved";
    proposal.resolvedAt = new Date().toISOString();
  }
  // Check if it's impossible to reach approval (even if everyone else votes approve)
  else if (stats.quorumReached) {
    const remainingVotes = proposal.eligibleVoters - proposal.votes.length;
    const maxPossibleApprove = stats.approveVotes + remainingVotes;
    const maxPossiblePercentage = Math.round((maxPossibleApprove / proposal.eligibleVoters) * 100);

    if (maxPossiblePercentage < proposal.approvalThreshold) {
      proposal.status = "rejected";
      proposal.resolvedAt = new Date().toISOString();
    }
  }
  // If everyone voted and threshold not met, reject
  else if (allVoted && stats.approvePercentage < proposal.approvalThreshold) {
    proposal.status = "rejected";
    proposal.resolvedAt = new Date().toISOString();
  }

  proposals[proposalIndex] = proposal;
  all[circleId] = proposals;
  writeAll(all, circleId);
}

/**
 * Manually resolve a proposal (for organizers to force close)
 */
export function resolveProposal(
  circleId: string,
  proposalId: string,
  status: "approved" | "rejected"
): ContributionAmountProposal {
  const all = readAll();
  const proposals = all[circleId] ?? [];
  const proposalIndex = proposals.findIndex((p) => p.id === proposalId);

  if (proposalIndex === -1) {
    throw new Error("Proposal not found.");
  }

  const proposal = proposals[proposalIndex];

  if (proposal.status !== "active") {
    throw new Error("This proposal has already been resolved.");
  }

  proposal.status = status;
  proposal.resolvedAt = new Date().toISOString();

  proposals[proposalIndex] = proposal;
  all[circleId] = proposals;
  writeAll(all, circleId);

  return proposal;
}

/**
 * Update expired proposals to "expired" status
 */
export function updateExpiredProposals(circleId: string): void {
  const all = readAll();
  const proposals = all[circleId] ?? [];
  const now = new Date();

  let updated = false;

  const updatedProposals = proposals.map((proposal) => {
    if (proposal.status === "active" && new Date(proposal.expiresAt) <= now) {
      updated = true;
      return { ...proposal, status: "expired" as ProposalStatus, resolvedAt: now.toISOString() };
    }
    return proposal;
  });

  if (updated) {
    all[circleId] = updatedProposals;
    writeAll(all, circleId);
  }
}

/**
 * Get proposal by ID
 */
export function getProposal(circleId: string, proposalId: string): ContributionAmountProposal | null {
  const proposals = getCircleProposals(circleId);
  return proposals.find((p) => p.id === proposalId) ?? null;
}

/**
 * Delete a proposal (only if created by user and no votes yet)
 */
export function deleteProposal(circleId: string, proposalId: string, userAddress: string): boolean {
  const all = readAll();
  const proposals = all[circleId] ?? [];
  const proposal = proposals.find((p) => p.id === proposalId);

  if (!proposal) return false;

  // Only allow deletion if user created it and no votes yet
  if (proposal.proposedBy.toLowerCase() !== userAddress.toLowerCase()) {
    throw new Error("Only the proposer can delete this proposal.");
  }

  if (proposal.votes.length > 0) {
    throw new Error("Cannot delete a proposal that has received votes.");
  }

  all[circleId] = proposals.filter((p) => p.id !== proposalId);
  writeAll(all, circleId);
  return true;
}

/**
 * Format proposal amount change for display
 */
export function formatProposalChange(proposal: ContributionAmountProposal): {
  change: string;
  changeType: "increase" | "decrease";
  changePercentage: number;
} {
  const diff = proposal.proposedAmount - proposal.currentAmount;
  const changeType = diff > 0 ? "increase" : "decrease";
  const changePercentage = Math.round(Math.abs(diff / proposal.currentAmount) * 100);
  const changeSign = diff > 0 ? "+" : "";

  return {
    change: `${changeSign}${diff.toFixed(2)} USDT`,
    changeType,
    changePercentage,
  };
}

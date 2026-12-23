export type ProposalStatus = "active" | "approved" | "rejected" | "expired";
export type ProposalType = "contribution_amount_change";
export type VoteChoice = "approve" | "reject";

export interface ProposalVote {
  voterAddress: string;
  choice: VoteChoice;
  votedAt: string;
  comment?: string;
}

export interface ContributionAmountProposal {
  id: string;
  circleId: string;
  circleName: string;
  type: ProposalType;
  proposedBy: string;
  currentAmount: number;
  proposedAmount: number;
  reason: string;
  status: ProposalStatus;
  votes: ProposalVote[];
  createdAt: string;
  expiresAt: string;
  resolvedAt?: string;
  /** Minimum percentage of members (0-100) who must vote for the proposal to be valid */
  quorumPercentage: number;
  /** Minimum percentage of votes (0-100) that must be "approve" for proposal to pass */
  approvalThreshold: number;
  /** Total number of eligible voters (circle members at time of creation) */
  eligibleVoters: number;
}

export interface ProposalStats {
  totalVotes: number;
  approveVotes: number;
  rejectVotes: number;
  approvePercentage: number;
  rejectPercentage: number;
  quorumReached: boolean;
  quorumPercentage: number;
  hasUserVoted: boolean;
  userVote?: VoteChoice;
}

export interface CreateProposalInput {
  circleId: string;
  circleName: string;
  proposedBy: string;
  currentAmount: number;
  proposedAmount: number;
  reason: string;
  eligibleVoters: number;
  quorumPercentage?: number;
  approvalThreshold?: number;
  expiresInHours?: number;
}

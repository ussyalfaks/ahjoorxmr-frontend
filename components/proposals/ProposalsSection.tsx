"use client";

import { useEffect, useState } from "react";
import { Vote, Plus, X } from "lucide-react";
import CreateProposalForm from "./CreateProposalForm";
import ProposalCard from "./ProposalCard";
import {
  getCircleProposals,
  getActiveProposals,
  updateExpiredProposals,
  PROPOSALS_UPDATED_EVENT,
} from "@/lib/contributionProposals";
import type { ContributionAmountProposal } from "@/types/proposal";

interface ProposalsSectionProps {
  circleId: string;
  circleName: string;
  currentAmount: number;
  memberCount: number;
  userAddress: string;
  isOrganizer: boolean;
  canManageCircle: boolean;
}

export default function ProposalsSection({
  circleId,
  circleName,
  currentAmount,
  memberCount,
  userAddress,
  isOrganizer,
  canManageCircle,
}: ProposalsSectionProps) {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [proposals, setProposals] = useState<ContributionAmountProposal[]>([]);
  const [activeTab, setActiveTab] = useState<"active" | "all">("active");

  const loadProposals = () => {
    updateExpiredProposals(circleId);
    setProposals(getCircleProposals(circleId));
  };

  useEffect(() => {
    loadProposals();

    const handleUpdate = (event: Event) => {
      const customEvent = event as CustomEvent<{ circleId: string }>;
      if (customEvent.detail?.circleId === circleId) {
        loadProposals();
      }
    };

    window.addEventListener(PROPOSALS_UPDATED_EVENT, handleUpdate);
    return () => window.removeEventListener(PROPOSALS_UPDATED_EVENT, handleUpdate);
  }, [circleId]);

  const activeProposals = proposals.filter((p) => p.status === "active");
  const displayedProposals = activeTab === "active" ? activeProposals : proposals;

  return (
    <section className="bg-[var(--content)] p-6 rounded-2xl space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <h2 className="text-lg font-bold font-sora text-[var(--text)] flex items-center gap-2">
            <Vote size={20} aria-hidden="true" />
            Contribution Amount Proposals
          </h2>
          <p className="text-xs text-[var(--muted)] mt-1">
            {canManageCircle
              ? "Propose changes to the contribution amount for member vote. Members will be notified and can vote to approve or reject."
              : "Vote on proposals to change the circle's contribution amount. Changes only take effect for future rounds if approved."}
          </p>
        </div>

        {canManageCircle && !showCreateForm && (
          <button
            onClick={() => setShowCreateForm(true)}
            className="flex items-center gap-2 px-4 py-2 bg-[#4B6B76] hover:bg-[#3D5A64] text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76]"
          >
            <Plus size={16} aria-hidden="true" />
            New Proposal
          </button>
        )}
      </div>

      {/* Create Form */}
      {showCreateForm && canManageCircle && (
        <div className="bg-[var(--ov-05)] rounded-xl p-5 border border-[var(--ov-14)]">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-[var(--text)]">Create New Proposal</h3>
            <button
              onClick={() => setShowCreateForm(false)}
              className="text-[var(--muted)] hover:text-[var(--text)] transition-colors"
              aria-label="Close form"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>
          <CreateProposalForm
            circleId={circleId}
            circleName={circleName}
            currentAmount={currentAmount}
            memberCount={memberCount}
            organizerAddress={userAddress}
            onSuccess={() => {
              setShowCreateForm(false);
              loadProposals();
            }}
            onCancel={() => setShowCreateForm(false)}
          />
        </div>
      )}

      {/* Tabs */}
      {proposals.length > 0 && (
        <div className="flex items-center gap-2 border-b border-[var(--ov-14)]">
          <button
            onClick={() => setActiveTab("active")}
            className={`px-4 py-2 text-sm font-medium transition-colors relative ${
              activeTab === "active"
                ? "text-[#4B6B76]"
                : "text-[var(--muted)] hover:text-[var(--text)]"
            }`}
          >
            Active
            {activeProposals.length > 0 && (
              <span className="ml-2 inline-flex items-center justify-center px-2 py-0.5 text-xs font-semibold rounded-full bg-[#4B6B76] text-white">
                {activeProposals.length}
              </span>
            )}
            {activeTab === "active" && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#4B6B76]" />
            )}
          </button>
          <button
            onClick={() => setActiveTab("all")}
            className={`px-4 py-2 text-sm font-medium transition-colors relative ${
              activeTab === "all"
                ? "text-[#4B6B76]"
                : "text-[var(--muted)] hover:text-[var(--text)]"
            }`}
          >
            All ({proposals.length})
            {activeTab === "all" && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#4B6B76]" />
            )}
          </button>
        </div>
      )}

      {/* Proposals List */}
      {displayedProposals.length === 0 ? (
        <div className="text-center py-12 px-6 bg-[var(--ov-05)] rounded-xl">
          <Vote size={48} className="mx-auto mb-4 text-[var(--muted)] opacity-50" aria-hidden="true" />
          <p className="text-sm text-[var(--muted)] mb-2">
            {activeTab === "active" ? "No active proposals" : "No proposals yet"}
          </p>
          {canManageCircle && activeTab === "active" && !showCreateForm && (
            <button
              onClick={() => setShowCreateForm(true)}
              className="mt-4 text-sm text-[#4B6B76] hover:text-[#3D5A64] hover:underline transition-colors"
            >
              Create the first proposal
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {displayedProposals.map((proposal) => (
            <ProposalCard
              key={proposal.id}
              proposal={proposal}
              userAddress={userAddress}
              onVoteSuccess={loadProposals}
              showVotes={true}
            />
          ))}
        </div>
      )}

      {/* Info for non-organizers */}
      {!canManageCircle && activeProposals.length === 0 && proposals.length === 0 && (
        <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg px-4 py-3 text-sm text-blue-400">
          <p>
            Circle organizers can propose changes to the contribution amount. When a proposal is created, all members will be able to vote on it.
          </p>
        </div>
      )}
    </section>
  );
}

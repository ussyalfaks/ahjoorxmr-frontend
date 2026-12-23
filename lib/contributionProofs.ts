import { safeStorage } from "@/lib/safeStorage";

export type ProofReviewStatus = "pending" | "approved" | "rejected";

export interface ContributionProofSubmission {
  id: string;
  circleId: string;
  memberAddress: string;
  memberName?: string;
  round: number;
  amount: string;
  note?: string;
  proofUrl: string;
  fileName: string;
  submittedAt: string;
  status: ProofReviewStatus;
  rejectionReason?: string;
  reviewedAt?: string;
}

const KEY = "ahjoorxmr:contribution-proofs";
export const CONTRIBUTION_PROOFS_UPDATED_EVENT = "ahjoorxmr:contribution-proofs-updated";

function seed(circleId: string): ContributionProofSubmission[] {
  // Demo pending proofs so the organizer queue is usable in the mock dashboard.
  return [
    {
      id: `${circleId}-proof-1`,
      circleId,
      memberAddress: "0x111abc2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8",
      memberName: "Ada",
      round: 2,
      amount: "50 USDT",
      note: "Bank transfer receipt",
      proofUrl: "https://placehold.co/800x500/eef2f7/334155?text=Transfer+Receipt",
      fileName: "transfer-receipt.png",
      submittedAt: new Date(Date.now() - 1000 * 60 * 60 * 3).toISOString(),
      status: "pending",
    },
    {
      id: `${circleId}-proof-2`,
      circleId,
      memberAddress: "0x333abc1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7",
      memberName: "Chidi",
      round: 2,
      amount: "50 USDT",
      note: "Mobile money screenshot",
      proofUrl: "https://placehold.co/800x500/f7f3ee/334155?text=Payment+Screenshot",
      fileName: "mobile-money.jpg",
      submittedAt: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
      status: "pending",
    },
  ];
}

function readAll(): ContributionProofSubmission[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = safeStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ContributionProofSubmission[]) : [];
  } catch {
    return [];
  }
}

function writeAll(items: ContributionProofSubmission[]) {
  safeStorage.setItem(KEY, JSON.stringify(items));
  window.dispatchEvent(new CustomEvent(CONTRIBUTION_PROOFS_UPDATED_EVENT));
}

export function getContributionProofs(circleId: string): ContributionProofSubmission[] {
  const all = readAll();
  const existing = all.filter((p) => p.circleId === circleId);
  if (existing.length > 0) return existing.sort((a, b) => +new Date(b.submittedAt) - +new Date(a.submittedAt));
  // Seed demo data for the circle once.
  const seeded = seed(circleId);
  writeAll([...all, ...seeded]);
  return seeded;
}

export function reviewContributionProof(
  proofId: string,
  decision: "approved" | "rejected",
  rejectionReason?: string
): ContributionProofSubmission | null {
  const all = readAll();
  let updated: ContributionProofSubmission | null = null;
  const next = all.map((p) => {
    if (p.id !== proofId) return p;
    updated = {
      ...p,
      status: decision,
      rejectionReason: decision === "rejected" ? rejectionReason : undefined,
      reviewedAt: new Date().toISOString(),
    };
    return updated;
  });
  writeAll(next);
  return updated;
}

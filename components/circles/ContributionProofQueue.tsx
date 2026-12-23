"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Clock, ExternalLink, FileImage, XCircle } from "lucide-react";
import {
  getContributionProofs,
  reviewContributionProof,
  CONTRIBUTION_PROOFS_UPDATED_EVENT,
  type ContributionProofSubmission,
} from "@/lib/contributionProofs";

function fmt(address: string) {
  return address.length <= 12 ? address : `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export default function ContributionProofQueue({
  circleId,
  onDecision,
}: {
  circleId: string;
  onDecision: (proof: ContributionProofSubmission, decision: "approved" | "rejected") => void;
}) {
  const [proofs, setProofs] = useState<ContributionProofSubmission[]>([]);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  function load() {
    setProofs(getContributionProofs(circleId));
  }

  useEffect(() => {
    load();
    const onUpdate = () => load();
    window.addEventListener(CONTRIBUTION_PROOFS_UPDATED_EVENT, onUpdate);
    window.addEventListener("storage", onUpdate);
    return () => {
      window.removeEventListener(CONTRIBUTION_PROOFS_UPDATED_EVENT, onUpdate);
      window.removeEventListener("storage", onUpdate);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [circleId]);

  const pending = proofs.filter((p) => p.status === "pending");

  function handleApprove(proof: ContributionProofSubmission) {
    const updated = reviewContributionProof(proof.id, "approved");
    if (updated) {
      load();
      onDecision(updated, "approved");
    }
  }

  function handleReject(proof: ContributionProofSubmission) {
    if (!reason.trim()) return;
    const updated = reviewContributionProof(proof.id, "rejected", reason.trim());
    if (updated) {
      setRejectingId(null);
      setReason("");
      load();
      onDecision(updated, "rejected");
    }
  }

  return (
    <div className="bg-[var(--content)] rounded-[20px] p-6" style={{ border: "1px solid var(--border)" }}>
      <div className="flex items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-[var(--text)] text-lg font-bold font-['DM_Sans']">Off-chain payment proofs</h2>
          <p className="text-[var(--muted)] text-xs mt-1">Review member-submitted payment proofs for off-chain contributions.</p>
        </div>
        <span className="rounded-full bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-400">
          {pending.length} pending
        </span>
      </div>

      {pending.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--ov-05)] px-4 py-8 text-center">
          <Clock size={22} className="mx-auto mb-2 text-[var(--faint)]" />
          <p className="text-sm font-medium text-[var(--text)]">No pending proofs</p>
          <p className="text-xs text-[var(--muted)] mt-1">When members upload off-chain payment proof, it will appear here for review.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {pending.map((proof) => (
            <div key={proof.id} className="rounded-xl border border-[var(--border)] bg-[var(--ov-02)] p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                <button
                  type="button"
                  onClick={() => setPreviewUrl(proof.proofUrl)}
                  className="relative h-20 w-full sm:w-28 shrink-0 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--ov-05)]"
                  aria-label={`Preview proof from ${proof.memberName || fmt(proof.memberAddress)}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={proof.proofUrl} alt={`Payment proof from ${proof.memberName || fmt(proof.memberAddress)}`} className="h-full w-full object-cover" />
                  <span className="absolute bottom-1 right-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-white inline-flex items-center gap-1">
                    <FileImage size={10} />Preview
                  </span>
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <p className="text-sm font-semibold text-[var(--text)]">{proof.memberName || fmt(proof.memberAddress)}</p>
                    <p className="text-xs text-[var(--muted)] font-mono">{fmt(proof.memberAddress)}</p>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
                    <span>Round <span className="font-semibold text-[var(--text)]">{proof.round}</span></span>
                    <span>Amount <span className="font-semibold text-[var(--text)]">{proof.amount}</span></span>
                    <span>File <span className="font-medium text-[var(--text)]">{proof.fileName}</span></span>
                  </div>
                  {proof.note && <p className="mt-2 text-xs text-[var(--muted)]">{proof.note}</p>}
                  <p className="mt-1 text-[11px] text-[var(--faint)]">Submitted {new Date(proof.submittedAt).toLocaleString()}</p>
                </div>
              </div>

              {rejectingId === proof.id ? (
                <div className="mt-3 rounded-lg border border-red-500/20 bg-red-500/5 p-3">
                  <label className="block text-xs font-medium text-[var(--text)] mb-1" htmlFor={`reject-reason-${proof.id}`}>Rejection reason (required)</label>
                  <textarea
                    id={`reject-reason-${proof.id}`}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    rows={2}
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--content)] px-3 py-2 text-sm text-[var(--text)]"
                    placeholder="Explain why this proof was rejected..."
                  />
                  <div className="mt-2 flex items-center gap-2 justify-end">
                    <button type="button" onClick={() => { setRejectingId(null); setReason(""); }} className="px-3 py-1.5 text-xs rounded-lg border border-[var(--border)] text-[var(--muted)]">Cancel</button>
                    <button type="button" onClick={() => handleReject(proof)} disabled={!reason.trim()} className="px-3 py-1.5 text-xs rounded-lg bg-red-600 text-white font-semibold disabled:opacity-40">Reject proof</button>
                  </div>
                </div>
              ) : (
                <div className="mt-3 flex flex-wrap items-center gap-2 justify-end">
                  <a href={proof.proofUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg border border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)]">
                    <ExternalLink size={13} /> Open
                  </a>
                  <button type="button" onClick={() => { setRejectingId(proof.id); setReason(""); }} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg border border-red-500/30 text-red-600 hover:bg-red-500/5">
                    <XCircle size={13} /> Reject
                  </button>
                  <button type="button" onClick={() => handleApprove(proof)} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded-lg bg-[#1F7A5A] text-white font-semibold hover:opacity-90">
                    <CheckCircle2 size={13} /> Approve
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {previewUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" role="dialog" aria-modal="true" aria-label="Proof preview" onClick={() => setPreviewUrl(null)}>
          <div className="relative max-h-full max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setPreviewUrl(null)} className="absolute -top-3 -right-3 rounded-full bg-white p-1.5 text-black shadow" aria-label="Close preview">
              <XCircle size={16} />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewUrl} alt="Payment proof preview" className="max-h-[80vh] w-auto max-w-full rounded-lg object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}

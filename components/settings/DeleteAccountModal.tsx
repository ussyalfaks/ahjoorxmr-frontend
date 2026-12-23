"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import AccountDataExport from "@/components/settings/AccountDataExport";
import { CURRENT_WALLET, MOCK_CIRCLES } from "@/data/circles";

interface DeleteAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  walletAddress?: string | null;
}

function hasActiveCircleMembership(walletAddress?: string | null) {
  const address = (walletAddress || CURRENT_WALLET).toLowerCase();
  return MOCK_CIRCLES.some((circle) => {
    const isActive = !circle.closed;
    if (!isActive) return false;
    const members = Array.isArray(circle.members) ? circle.members : [];
    return (
      circle.creator.toLowerCase() === address ||
      members.some((member) => String(member).toLowerCase() === address)
    );
  });
}

export default function DeleteAccountModal({ isOpen, onClose, walletAddress }: DeleteAccountModalProps) {
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const blocked = useMemo(() => hasActiveCircleMembership(walletAddress), [walletAddress]);

  if (!isOpen) return null;

  const canDelete = confirmation === "DELETE" && !blocked;

  const handleDelete = () => {
    if (blocked) {
      setError("You are currently in an active circle. Leave or complete active circles before deleting your account.");
      return;
    }
    if (confirmation !== "DELETE") {
      setError("Type DELETE to confirm account deletion.");
      return;
    }
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch {
      // ignore storage errors and continue sign-out
    }
    window.location.href = "/";
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-account-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-[var(--modal)] border border-red-500/30 p-6 shadow-xl font-sora"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 id="delete-account-title" className="text-lg font-semibold text-[var(--text)] flex items-center gap-2">
            <AlertTriangle size={18} className="text-red-500" aria-hidden="true" />
            Delete account
          </h2>
          <button onClick={onClose} aria-label="Close" className="text-[var(--muted)] hover:text-[var(--text)]">
            <X size={20} />
          </button>
        </div>

        <p className="text-sm text-[var(--muted)] leading-relaxed">
          This action is irreversible. Deleting your account signs you out and clears local data on this device.
        </p>

        <div className="mt-4">
          <p className="text-xs font-semibold text-[var(--text)] mb-2">Export your data first (recommended)</p>
          <AccountDataExport />
        </div>

        {blocked ? (
          <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-500">
            Account deletion is blocked because you are currently in an active circle. Leave or complete all active circles before deleting your account.
          </div>
        ) : (
          <div className="mt-4">
            <label htmlFor="delete-confirmation" className="block text-xs font-semibold text-[var(--muted)] mb-2">
              Type <span className="text-red-500 font-bold">DELETE</span> to confirm
            </label>
            <input
              id="delete-confirmation"
              value={confirmation}
              onChange={(e) => {
                setConfirmation(e.target.value);
                setError(null);
              }}
              placeholder="DELETE"
              className="w-full rounded-lg border border-[var(--ov-10)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-red-500/40"
            />
          </div>
        )}

        {error && <p className="mt-3 text-xs text-red-500">{error}</p>}

        <div className="mt-6 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 rounded-xl border border-[var(--ov-1a)] text-[var(--text)] py-2.5 font-medium hover:bg-[var(--ov-0a)] transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleDelete}
            disabled={!canDelete}
            className="flex-1 rounded-xl bg-red-500 text-white py-2.5 font-semibold hover:bg-red-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Delete account
          </button>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { Flag, X } from "lucide-react";
import {
  REPORT_REASON_LABELS,
  type ReportReasonCategory,
} from "@/types/discussion";

interface ReportUserModalProps {
  targetAddress: string;
  targetLabel: string;
  onClose: () => void;
  onSubmit: (reason: ReportReasonCategory, details?: string) => void;
}

const REASON_OPTIONS = Object.entries(REPORT_REASON_LABELS) as [
  ReportReasonCategory,
  string,
][];

export default function ReportUserModal({
  targetAddress,
  targetLabel,
  onClose,
  onSubmit,
}: ReportUserModalProps) {
  const [reason, setReason] = useState<ReportReasonCategory>("harassment");
  const [details, setDetails] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(reason, details);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-user-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--ov-10)] bg-[var(--modal)] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2">
            <Flag size={18} className="text-amber-500" aria-hidden="true" />
            <h2
              id="report-user-title"
              className="text-base font-bold font-sora text-[var(--text)]"
            >
              Report {targetLabel}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="rounded-lg p-1 text-[var(--muted)] hover:bg-[var(--ov-08)] hover:text-[var(--text)]"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <p className="mt-1 font-mono text-xs text-[var(--muted)] break-all">
          {targetAddress}
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="report-reason-select"
              className="block text-xs font-semibold text-[var(--muted)] mb-1.5"
            >
              Reason category
            </label>
            <select
              id="report-reason-select"
              value={reason}
              onChange={(e) =>
                setReason(e.target.value as ReportReasonCategory)
              }
              className="w-full rounded-lg border border-[var(--ov-10)] bg-[var(--content)] px-3 py-2 text-sm text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76]"
            >
              {REASON_OPTIONS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="report-details-input"
              className="block text-xs font-semibold text-[var(--muted)] mb-1.5"
            >
              Additional details (optional)
            </label>
            <textarea
              id="report-details-input"
              rows={3}
              maxLength={400}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Describe what happened..."
              className="w-full rounded-lg border border-[var(--ov-10)] bg-[var(--content)] px-3 py-2 text-sm text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[var(--ov-10)] px-4 py-2 text-xs font-semibold text-[var(--muted)] hover:text-[var(--text)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
            >
              Submit report
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

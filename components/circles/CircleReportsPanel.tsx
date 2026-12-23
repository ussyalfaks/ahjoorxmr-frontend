"use client";

import { CheckCircle2, Flag } from "lucide-react";
import { useCircleReports } from "@/hooks/useCircleModeration";
import { REPORT_REASON_LABELS } from "@/types/discussion";

interface CircleReportsPanelProps {
  circleId: string;
}

function shortAddress(address: string) {
  return `${address.slice(0, 8)}...${address.slice(-6)}`;
}

export default function CircleReportsPanel({
  circleId,
}: CircleReportsPanelProps) {
  const { reports, resolveReport } = useCircleReports(circleId);

  return (
    <section
      className="bg-[var(--content)] p-6 rounded-2xl space-y-4"
      aria-labelledby="circle-reports-heading"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="circle-reports-heading"
          className="text-lg font-bold font-sora text-[var(--text)] flex items-center gap-2"
        >
          <Flag size={18} className="text-amber-500" aria-hidden="true" />
          <span>Member Reports</span>
        </h2>
        <span className="text-xs text-[var(--muted)]">
          {reports.filter((r) => r.status === "open").length} open
        </span>
      </div>

      {reports.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">
          No reports have been submitted for this circle.
        </p>
      ) : (
        <ul className="space-y-3 list-none p-0">
          {reports.map((report) => (
            <li
              key={report.id}
              className="rounded-xl border border-[var(--ov-10)] bg-[var(--modal)] p-4 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-500">
                    {REPORT_REASON_LABELS[report.reason]}
                  </span>
                  <span className="text-xs font-mono text-[var(--muted)]">
                    Reported:{" "}
                    {report.reportedAlias ??
                      shortAddress(report.reportedAddress)}
                  </span>
                </div>
                {report.status === "open" ? (
                  <button
                    type="button"
                    onClick={() => resolveReport(report.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--ov-10)] px-2.5 py-1 text-xs font-semibold text-[var(--text)] hover:bg-[var(--ov-08)]"
                  >
                    <CheckCircle2 size={12} aria-hidden="true" />
                    Mark resolved
                  </button>
                ) : (
                  <span className="text-xs font-medium text-emerald-500">
                    Resolved
                  </span>
                )}
              </div>
              {report.details && (
                <p className="text-sm text-[var(--text)]">{report.details}</p>
              )}
              <p className="text-xs text-[var(--muted)] font-mono">
                By {shortAddress(report.reporterAddress)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

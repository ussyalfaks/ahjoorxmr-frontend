"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FileText, History, RefreshCw } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  CIRCLE_RENEWAL_UPDATED_EVENT,
  getCircleCycleHistory,
  type CircleCycleEntry,
  type CycleHistoryCircle,
} from "@/lib/circleRenewal";
import type { SettlementReport } from "@/lib/settlementReport";

export interface CycleCircle extends CycleHistoryCircle {
  participants: { address: string }[];
  contribution: string;
  totalRounds?: number;
  roundHistory: { completedAt: string; amount: string }[];
}

interface CircleCycleHistoryProps<T extends CycleCircle> {
  /** The circle currently being viewed. */
  circleId: string;
  resolveCircle: (id: string) => T | null | undefined;
  getSettlementReport: (circle: T) => SettlementReport;
  /** Called when the settlement report of the circle being viewed is requested. */
  onViewOwnSettlement: () => void;
}

function shortAddress(address: string) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

function formatAmount(amount: number, currency: string) {
  return `${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
}

function formatIsoDate(value: string) {
  return new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function getEndLabel(entry: CircleCycleEntry<CycleCircle>) {
  const { circle } = entry;
  if (circle.status === "completed") {
    const last = circle.roundHistory[circle.roundHistory.length - 1];
    return last?.completedAt ?? "Completed";
  }
  if (entry.renewedAt) return `Renewed ${formatIsoDate(entry.renewedAt)}`;
  return "In progress";
}

function safeReport<T extends CycleCircle>(
  circle: T,
  getSettlementReport: (circle: T) => SettlementReport
): SettlementReport | null {
  try {
    return getSettlementReport(circle);
  } catch {
    return null;
  }
}

export default function CircleCycleHistory<T extends CycleCircle>({
  circleId,
  resolveCircle,
  getSettlementReport,
  onViewOwnSettlement,
}: CircleCycleHistoryProps<T>) {
  const [cycles, setCycles] = useState<CircleCycleEntry<T>[] | null>(null);

  useEffect(() => {
    const sync = () => setCycles(getCircleCycleHistory(circleId, resolveCircle));
    sync();
    window.addEventListener(CIRCLE_RENEWAL_UPDATED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CIRCLE_RENEWAL_UPDATED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
    // resolveCircle is a lookup over static/stored data; re-run only when the circle changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [circleId]);

  if (cycles === null) {
    return <p className="text-sm text-[var(--muted)]">Loading cycle history…</p>;
  }

  if (cycles.length <= 1) {
    return (
      <EmptyState
        icon={<History size={32} aria-hidden="true" />}
        title="This is the first cycle"
        description="When this circle renews, earlier cycles will appear here with their dates, members, totals and settlement reports."
      />
    );
  }

  // Newest cycle first so the current cycle is at the top.
  const ordered = [...cycles].reverse();

  return (
    <section aria-labelledby="cycle-history-heading" className="space-y-4">
      <div className="flex items-center">
        <h2 id="cycle-history-heading" className="text-lg font-bold font-sora text-[var(--text)] shrink-0">
          Cycle history
        </h2>
        <div className="ml-4 h-px bg-[var(--ov-1a)] w-full" aria-hidden="true" />
      </div>
      <p className="text-xs text-[var(--muted)]">
        {cycles.length} cycles · this circle has renewed {cycles.length - 1} time{cycles.length === 2 ? "" : "s"}.
      </p>

      <ol className="space-y-3">
        {ordered.map((entry) => {
          const { circle } = entry;
          const isViewing = circle.id === circleId;
          const report = safeReport(circle, getSettlementReport);
          const settlementAvailable = circle.status === "completed" && report !== null;

          return (
            <li
              key={circle.id}
              aria-current={entry.isCurrent ? "true" : undefined}
              className={`rounded-2xl border p-5 bg-[var(--content)] ${
                entry.isCurrent ? "border-[#4B6B76]" : "border-[var(--ov-0f)]"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                      Cycle {entry.cycleNumber}
                    </span>
                    {entry.isCurrent ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#4B6B76] px-2 py-0.5 text-[10px] font-semibold text-white">
                        <RefreshCw size={10} aria-hidden="true" />
                        Current cycle
                      </span>
                    ) : (
                      <span className="rounded-full bg-[var(--ov-0a)] px-2 py-0.5 text-[10px] font-semibold text-[var(--muted)]">
                        Previous cycle
                      </span>
                    )}
                    {isViewing && (
                      <span className="rounded-full border border-[var(--ov-1a)] px-2 py-0.5 text-[10px] font-semibold text-[var(--muted)]">
                        Viewing
                      </span>
                    )}
                  </div>
                  {isViewing ? (
                    <p className="mt-1 font-semibold text-[var(--text)]">{circle.name}</p>
                  ) : (
                    <Link
                      href={`/dashboard/circles/${encodeURIComponent(circle.id)}`}
                      className="mt-1 inline-block font-semibold text-[var(--text)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76] rounded"
                    >
                      {circle.name}
                    </Link>
                  )}
                </div>

                {settlementAvailable ? (
                  isViewing ? (
                    <button
                      type="button"
                      onClick={onViewOwnSettlement}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ov-0a)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] hover:bg-[var(--ov-14)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76]"
                    >
                      <FileText size={13} aria-hidden="true" />
                      Settlement report
                    </button>
                  ) : (
                    <Link
                      href={`/dashboard/circles/${encodeURIComponent(circle.id)}#settlement-heading`}
                      aria-label={`Settlement report for cycle ${entry.cycleNumber}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ov-0a)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] hover:bg-[var(--ov-14)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76]"
                    >
                      <FileText size={13} aria-hidden="true" />
                      Settlement report
                    </Link>
                  )
                ) : (
                  <span className="text-xs text-[var(--muted)]">Settlement report available when the cycle completes</span>
                )}
              </div>

              <dl className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <dt className="text-xs text-[var(--muted)]">Started</dt>
                  <dd className="font-medium text-[var(--text)]">{circle.createdAt}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--muted)]">Ended</dt>
                  <dd className="font-medium text-[var(--text)]">{getEndLabel(entry)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--muted)]">Rounds</dt>
                  <dd className="font-medium text-[var(--text)]">
                    {circle.roundHistory.length}/{circle.totalRounds ?? circle.participants.length} completed
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--muted)]">Total contributed</dt>
                  <dd className="font-medium text-[var(--text)]">
                    {report ? formatAmount(report.totals.totalContributed, report.currency) : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--muted)]">Total paid out</dt>
                  <dd className="font-medium text-[var(--text)]">
                    {report ? formatAmount(report.totals.payoutReceived, report.currency) : "—"}
                  </dd>
                </div>
                <div className="col-span-2 md:col-span-3">
                  <dt className="text-xs text-[var(--muted)]">Members ({circle.participants.length})</dt>
                  <dd className="font-mono text-xs text-[var(--text)] break-words">
                    {circle.participants.map((participant) => shortAddress(participant.address)).join(", ")}
                  </dd>
                </div>
              </dl>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

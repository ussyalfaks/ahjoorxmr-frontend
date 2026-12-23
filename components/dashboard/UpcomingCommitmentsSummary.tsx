"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDownCircle, ArrowUpCircle, PiggyBank } from "lucide-react";
import type { Circle } from "@/types/circle";
import SensitiveValue from "@/components/ui/SensitiveValue";
import { formatCurrency } from "@/lib/currencyFormat";
import {
  COMMITMENT_WINDOWS,
  scheduleFromCircle,
  summarizeUpcomingCommitments,
  type CircleRoundSchedule,
  type CommitmentWindow,
} from "@/lib/upcomingCommitments";

interface Props {
  circles: Circle[];
}

/**
 * #410: what the member needs to set aside (contributions due) and can
 * expect back (payouts) across all their circles over the next 30/60/90
 * days, with a per-circle breakdown. Amounts are wrapped in SensitiveValue
 * so Privacy Mode hides them.
 */
export default function UpcomingCommitmentsSummary({ circles }: Props) {
  const [selectedWindow, setSelectedWindow] = useState<CommitmentWindow>(30);

  const summary = useMemo(() => {
    const schedules = circles
      .map(scheduleFromCircle)
      .filter((schedule): schedule is CircleRoundSchedule => schedule !== null);
    return summarizeUpcomingCommitments(schedules);
  }, [circles]);

  const totals = summary.totals.filter((t) => t.due[90] > 0 || t.receive[90] > 0);
  const circlesInWindow = summary.circles.filter(
    (c) => c.due[selectedWindow] > 0 || c.receive[selectedWindow] > 0,
  );

  return (
    <section
      className="rounded-2xl border border-[var(--ov-10)] bg-[var(--content)] p-6"
      aria-labelledby="upcoming-commitments-title"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#4B6B76]/15 text-[#4B6B76]">
            <PiggyBank size={16} aria-hidden="true" />
          </div>
          <div>
            <h2 id="upcoming-commitments-title" className="text-sm font-bold font-sora text-[var(--text)]">
              Upcoming Commitments
            </h2>
            <p className="text-[11px] text-[var(--muted)]">What to set aside and what to expect back</p>
          </div>
        </div>
      </div>

      {totals.length === 0 ? (
        <p className="mt-6 text-sm text-[var(--muted)]">
          No contributions or payouts scheduled in the next 90 days.
        </p>
      ) : (
        <>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {COMMITMENT_WINDOWS.map((window) => (
              <div key={window} className="rounded-xl border border-[var(--ov-10)] bg-[var(--modal)] p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Next {window} days</p>
                <dl className="mt-3 space-y-2 text-sm">
                  <div>
                    <dt className="flex items-center gap-1.5 text-[11px] text-[var(--muted)]">
                      <ArrowUpCircle size={12} aria-hidden="true" />
                      Contributions due
                    </dt>
                    <dd className="font-semibold text-[var(--text)]">
                      {totals.map((t) => (
                        <SensitiveValue key={t.currency} as="p">
                          {formatCurrency(t.due[window], t.currency)}
                        </SensitiveValue>
                      ))}
                    </dd>
                  </div>
                  <div>
                    <dt className="flex items-center gap-1.5 text-[11px] text-[var(--muted)]">
                      <ArrowDownCircle size={12} aria-hidden="true" />
                      Expected payouts
                    </dt>
                    <dd className="font-semibold text-[var(--success)]">
                      {totals.map((t) => (
                        <SensitiveValue key={t.currency} as="p">
                          {formatCurrency(t.receive[window], t.currency)}
                        </SensitiveValue>
                      ))}
                    </dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>

          <div className="mt-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Per-circle breakdown</h3>
              <div className="inline-flex rounded-lg border border-[var(--ov-10)] p-0.5" role="group" aria-label="Breakdown period">
                {COMMITMENT_WINDOWS.map((window) => (
                  <button
                    key={window}
                    type="button"
                    aria-pressed={selectedWindow === window}
                    onClick={() => setSelectedWindow(window)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76] ${
                      selectedWindow === window
                        ? "bg-[#4B6B76] text-white"
                        : "text-[var(--muted)] hover:text-[var(--text)]"
                    }`}
                  >
                    {window}d
                  </button>
                ))}
              </div>
            </div>

            {circlesInWindow.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">Nothing scheduled in the next {selectedWindow} days.</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[var(--ov-10)]">
                <table className="w-full text-sm">
                  <caption className="sr-only">
                    Contributions due and expected payouts per circle in the next {selectedWindow} days
                  </caption>
                  <thead>
                    <tr className="border-b border-[var(--ov-10)] text-left text-xs text-[var(--muted)]">
                      <th scope="col" className="px-4 py-2 font-medium">Circle</th>
                      <th scope="col" className="px-4 py-2 font-medium">Due</th>
                      <th scope="col" className="px-4 py-2 font-medium">Payout</th>
                    </tr>
                  </thead>
                  <tbody>
                    {circlesInWindow.map((c) => (
                      <tr key={c.circleId} className="border-b border-[var(--ov-05)] last:border-0">
                        <th scope="row" className="px-4 py-2 text-left font-medium text-[var(--text)]">
                          <Link href={`/dashboard/circles/${c.circleId}`} className="hover:underline">
                            {c.circleName}
                          </Link>
                        </th>
                        <td className="px-4 py-2 text-[var(--text)]">
                          <SensitiveValue>{formatCurrency(c.due[selectedWindow], c.currency)}</SensitiveValue>
                        </td>
                        <td className="px-4 py-2 text-[var(--success)]">
                          {c.receive[selectedWindow] > 0 ? (
                            <SensitiveValue>{formatCurrency(c.receive[selectedWindow], c.currency)}</SensitiveValue>
                          ) : (
                            <span className="text-[var(--muted)]">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}

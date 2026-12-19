"use client";

import { useMemo } from "react";
import { ArrowDownCircle, ArrowUpCircle, Scale } from "lucide-react";
import { useContributions } from "@/lib/hooks/useContributions";
import { usePayouts } from "@/lib/hooks/usePayouts";
import { calculateNetPosition, CONTRIBUTION_TOKEN } from "@/lib/netPosition";
import { formatCurrency } from "@/lib/currencyFormat";
import { Skeleton } from "@/components/ui/Skeleton";

/**
 * Compares everything a wallet has contributed into its circles against
 * everything it has received back from completed payouts.
 */
export default function NetPositionWidget() {
  const { data: contributions, isLoading: contributionsLoading, isError: contributionsError } = useContributions();
  const { data: payouts, isLoading: payoutsLoading, isError: payoutsError } = usePayouts();
  const isLoading = contributionsLoading || payoutsLoading;
  const isError = contributionsError || payoutsError;

  const summary = useMemo(
    () => calculateNetPosition(contributions ?? [], payouts ?? []),
    [contributions, payouts]
  );

  if (isLoading) {
    return (
      <section className="rounded-2xl border border-[var(--ov-10)] bg-[var(--content)] p-6">
        <Skeleton className="h-4 w-40" />
        <div className="mt-6 grid grid-cols-2 gap-3">
          <Skeleton className="h-20 rounded-xl" />
          <Skeleton className="h-20 rounded-xl" />
        </div>
        <Skeleton className="mt-4 h-2 w-full rounded-full" />
      </section>
    );
  }

  if (isError) {
    return (
      <section className="rounded-2xl border border-[var(--ov-10)] bg-[var(--content)] p-6" role="alert">
        <p className="text-sm text-[var(--muted)]">Couldn&apos;t load your net position right now.</p>
      </section>
    );
  }

  const { totalContributed, totalReceived, net, byToken, circles } = summary;
  const hasActivity = totalContributed > 0 || totalReceived > 0;
  const isAhead = net >= 0;
  const largestSide = Math.max(totalContributed, totalReceived, 1);
  const contributedPct = Math.min((totalContributed / largestSide) * 100, 100);
  const receivedPct = Math.min((totalReceived / largestSide) * 100, 100);

  return (
    <section className="rounded-2xl border border-[var(--ov-10)] bg-[var(--content)] p-6" aria-labelledby="net-position-title">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-[#4B6B76]/15 text-[#4B6B76] flex items-center justify-center">
            <Scale size={16} aria-hidden="true" />
          </div>
          <div>
            <h2 id="net-position-title" className="text-sm font-bold font-sora text-[var(--text)]">Net Position</h2>
            <p className="text-[11px] text-[var(--muted)]">Contributed vs received, all time</p>
          </div>
        </div>
        {hasActivity && (
          <span
            className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
              isAhead ? "bg-[var(--success)]/10 text-[var(--success)]" : "bg-amber-500/10 text-amber-500"
            }`}
          >
            {isAhead ? "Ahead" : "Behind"} {formatCurrency(Math.abs(net), CONTRIBUTION_TOKEN)}
          </span>
        )}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-[var(--ov-10)] bg-[var(--modal)] p-4">
          <div className="flex items-center gap-1.5 text-[var(--muted)]">
            <ArrowUpCircle size={14} aria-hidden="true" />
            <p className="text-[11px] font-medium">Contributed</p>
          </div>
          <p className="mt-2 text-xl font-semibold font-sora text-[var(--text)]">
            {formatCurrency(totalContributed, CONTRIBUTION_TOKEN)}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--ov-10)] bg-[var(--modal)] p-4">
          <div className="flex items-center gap-1.5 text-[var(--muted)]">
            <ArrowDownCircle size={14} aria-hidden="true" />
            <p className="text-[11px] font-medium">Received</p>
          </div>
          <p className="mt-2 text-xl font-semibold font-sora text-[var(--text)]">
            {byToken.length > 1
              ? byToken
                  .filter((t) => t.received > 0)
                  .map((t) => formatCurrency(t.received, t.token, { showSymbol: true }))
                  .join(" + ")
              : formatCurrency(totalReceived, byToken[0]?.token ?? CONTRIBUTION_TOKEN)}
          </p>
        </div>
      </div>

      {!hasActivity ? (
        <p className="mt-4 text-sm text-[var(--muted)]">
          No recorded contributions or payouts yet. This will fill in once you join a circle.
        </p>
      ) : (
        <>
          <div className="mt-4 h-2 rounded-full bg-[var(--ov-0a)] overflow-hidden flex" aria-hidden="true">
            <div className="h-full bg-[#4B6B76]" style={{ width: `${contributedPct}%` }} />
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-[var(--ov-0a)] overflow-hidden flex" aria-hidden="true">
            <div className="h-full bg-[var(--success)]" style={{ width: `${receivedPct}%` }} />
          </div>

          {circles.length > 0 && (
            <ul className="mt-4 space-y-2">
              {circles.slice(0, 5).map((circle) => (
                <li
                  key={circle.circleId}
                  className="flex items-center justify-between text-sm px-3 py-2 rounded-lg bg-[var(--ov-05)]"
                >
                  <span className="text-[var(--text)] truncate pr-2">{circle.circleName}</span>
                  <span
                    className={`shrink-0 font-medium ${
                      circle.net >= 0 ? "text-[var(--success)]" : "text-amber-500"
                    }`}
                  >
                    {circle.net >= 0 ? "+" : "-"}
                    {formatCurrency(Math.abs(circle.net), circle.receivedToken && circle.receivedToken !== "mixed" ? circle.receivedToken : CONTRIBUTION_TOKEN)}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <p className="mt-4 text-[11px] text-[var(--muted)]">
            Totals combine each token at face value; circles paid out in a different token than they were
            contributed in aren&apos;t currency-converted.
          </p>
        </>
      )}
    </section>
  );
}

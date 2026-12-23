"use client";

import { useCallback } from "react";
import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";

/**
 * Mobile pull-to-refresh (#417): pulling down from the top of the page
 * refetches the given TanStack Query keys (plus any extra `onRefresh` work)
 * and shows a spinner until they settle. Renders nothing until a pull starts.
 */
export default function PullToRefresh({
  queries,
  onRefresh,
}: {
  /** Query keys to refetch; prefixes match, e.g. `queryKeys.circles.all()`. */
  queries: QueryKey[];
  onRefresh?: () => Promise<unknown> | unknown;
}) {
  const queryClient = useQueryClient();

  const handleRefresh = useCallback(async () => {
    await Promise.all([
      ...queries.map((queryKey) => queryClient.refetchQueries({ queryKey })),
      onRefresh?.(),
    ]);
  }, [queries, onRefresh, queryClient]);

  const { pullDistance, isRefreshing, threshold } = usePullToRefresh({ onRefresh: handleRefresh });

  if (pullDistance === 0 && !isRefreshing) return null;

  const progress = Math.min(1, pullDistance / threshold);
  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-50 flex justify-center"
      style={{ top: `calc(env(safe-area-inset-top, 0px) + ${pullDistance - 40}px)` }}
    >
      <div
        role="status"
        aria-live="polite"
        className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--ov-14)] bg-[var(--modal)] text-[var(--text)] shadow-lg shadow-black/20"
        style={{ opacity: isRefreshing ? 1 : progress }}
      >
        <RefreshCw
          size={18}
          aria-hidden="true"
          className={isRefreshing ? "animate-spin" : undefined}
          style={isRefreshing ? undefined : { transform: `rotate(${progress * 270}deg)` }}
        />
        <span className="sr-only">
          {isRefreshing ? "Refreshing…" : progress >= 1 ? "Release to refresh" : "Pull to refresh"}
        </span>
      </div>
    </div>
  );
}

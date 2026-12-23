"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { History, X } from "lucide-react";
import { useRecentlyViewedCircles } from "@/hooks/useRecentlyViewedCircles";
import { pruneRecentlyViewedCircles } from "@/lib/recentlyViewedCircles";
import type { DiscoverCircle } from "@/data/circles";

/**
 * The last few circles the user opened (#419), shown on the discovery page.
 * Once the circle list has loaded, entries for circles that no longer exist
 * are dropped from local history.
 */
export default function RecentlyViewedCircles({
  circles,
  ready,
}: {
  circles: DiscoverCircle[];
  /** True once `circles` is the complete, successfully loaded list. */
  ready: boolean;
}) {
  const { recentlyViewed, clearRecentlyViewed } = useRecentlyViewedCircles();

  useEffect(() => {
    if (!ready) return;
    pruneRecentlyViewedCircles(circles.map((c) => c.id));
  }, [ready, circles]);

  const entries = useMemo(() => {
    const byId = new Map(circles.map((c) => [c.id, c]));
    return recentlyViewed
      .filter((entry) => !ready || byId.has(entry.id))
      .map((entry) => ({ ...entry, circle: byId.get(entry.id) }));
  }, [recentlyViewed, circles, ready]);

  if (entries.length === 0) return null;

  return (
    <section aria-labelledby="recently-viewed-heading" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="recently-viewed-heading" className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text)]">
          <History size={15} aria-hidden="true" />
          Recently viewed
        </h2>
        <button
          type="button"
          onClick={clearRecentlyViewed}
          className="inline-flex items-center gap-1 text-xs text-[var(--muted)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76] rounded"
        >
          <X size={13} aria-hidden="true" />
          Clear history
        </button>
      </div>
      <ul className="flex gap-3 overflow-x-auto pb-1">
        {entries.map((entry) => (
          <li key={entry.id} className="shrink-0">
            <Link
              href={`/dashboard/circles/${entry.id}`}
              className="flex min-w-[160px] flex-col rounded-xl border border-[var(--ov-0f)] bg-[var(--modal)] px-4 py-3 hover:bg-[var(--content-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76]"
            >
              <span className="text-sm font-medium text-[var(--text)] truncate">{entry.circle?.name ?? entry.name}</span>
              {entry.circle && (
                <span className="mt-0.5 text-xs text-[var(--muted)] truncate">
                  {entry.circle.contribution} · {entry.circle.duration}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

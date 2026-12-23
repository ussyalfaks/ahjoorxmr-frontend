"use client";

import { useCallback, useEffect, useState } from "react";
import {
  RECENTLY_VIEWED_EVENT,
  clearRecentlyViewedCircles,
  getRecentlyViewedCircles,
  type RecentlyViewedCircle,
} from "@/lib/recentlyViewedCircles";

/**
 * Returns the user's recently viewed circles (most recent first) plus a
 * helper to clear them. Syncs across every component instance — same tab via
 * a custom event, other tabs via the native "storage" event — the same way
 * useRecentSearches does.
 */
export function useRecentlyViewedCircles() {
  const [recentlyViewed, setRecentlyViewed] = useState<RecentlyViewedCircle[]>([]);

  useEffect(() => {
    setRecentlyViewed(getRecentlyViewedCircles());
    const sync = () => setRecentlyViewed(getRecentlyViewedCircles());
    window.addEventListener(RECENTLY_VIEWED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(RECENTLY_VIEWED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const clearRecentlyViewed = useCallback(() => {
    clearRecentlyViewedCircles();
    setRecentlyViewed([]);
  }, []);

  return { recentlyViewed, clearRecentlyViewed };
}

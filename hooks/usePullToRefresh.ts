"use client";

import { useEffect, useRef, useState } from "react";

interface UsePullToRefreshOptions {
  /** Called once the user pulls past `threshold` and lets go. */
  onRefresh: () => Promise<unknown> | unknown;
  /** Pull distance (px, after resistance) needed to trigger a refresh. */
  threshold?: number;
  /** Maximum distance the indicator follows the finger. */
  maxPull?: number;
  enabled?: boolean;
}

/** Finger travel is damped so the indicator moves slower than the touch. */
const RESISTANCE = 0.5;

function isAtTop(): boolean {
  return (window.scrollY || document.documentElement.scrollTop) <= 0;
}

/**
 * Pull-to-refresh built on touch events (#417). A pull only starts when the
 * page is scrolled to the very top, and is abandoned if the page scrolls away
 * from the top mid-gesture, so normal scrolling is never hijacked.
 */
export function usePullToRefresh({
  onRefresh,
  threshold = 70,
  maxPull = 120,
  enabled = true,
}: UsePullToRefreshOptions) {
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const startYRef = useRef<number | null>(null);
  const distanceRef = useRef(0);
  const refreshingRef = useRef(false);
  const onRefreshRef = useRef(onRefresh);

  useEffect(() => {
    onRefreshRef.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    if (!enabled) return;

    const reset = () => {
      startYRef.current = null;
      distanceRef.current = 0;
      setPullDistance(0);
    };

    const handleTouchStart = (event: TouchEvent) => {
      if (refreshingRef.current || event.touches.length !== 1 || !isAtTop()) {
        startYRef.current = null;
        return;
      }
      startYRef.current = event.touches[0].clientY;
    };

    const handleTouchMove = (event: TouchEvent) => {
      if (startYRef.current === null) return;
      if (!isAtTop()) {
        reset();
        return;
      }
      const delta = event.touches[0].clientY - startYRef.current;
      if (delta <= 0) {
        if (distanceRef.current !== 0) {
          distanceRef.current = 0;
          setPullDistance(0);
        }
        return;
      }
      const distance = Math.min(maxPull, delta * RESISTANCE);
      distanceRef.current = distance;
      setPullDistance(distance);
      // Stop the browser's own overscroll / native pull-to-refresh.
      if (event.cancelable) event.preventDefault();
    };

    const handleTouchEnd = async () => {
      if (startYRef.current === null) return;
      const shouldRefresh = distanceRef.current >= threshold;
      startYRef.current = null;
      distanceRef.current = 0;
      if (!shouldRefresh) {
        setPullDistance(0);
        return;
      }
      refreshingRef.current = true;
      setIsRefreshing(true);
      setPullDistance(threshold);
      try {
        await onRefreshRef.current();
      } finally {
        refreshingRef.current = false;
        setIsRefreshing(false);
        setPullDistance(0);
      }
    };

    window.addEventListener("touchstart", handleTouchStart, { passive: true });
    window.addEventListener("touchmove", handleTouchMove, { passive: false });
    window.addEventListener("touchend", handleTouchEnd);
    window.addEventListener("touchcancel", reset);
    return () => {
      window.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleTouchEnd);
      window.removeEventListener("touchcancel", reset);
    };
  }, [enabled, threshold, maxPull]);

  return { pullDistance, isRefreshing, threshold };
}

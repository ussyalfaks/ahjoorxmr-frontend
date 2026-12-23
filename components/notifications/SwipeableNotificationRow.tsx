"use client";

import { useRef, useState } from "react";
import { MailOpen, Trash2 } from "lucide-react";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

// #418: how far (px) a finger must travel horizontally before the row
// treats the gesture as a swipe rather than a tap or vertical scroll.
const DRAG_START_PX = 10;
// Fraction of the row's width a swipe must cover to trigger its action.
const TRIGGER_RATIO = 0.3;
// Never require more than this many px, so wide rows stay easy to swipe.
const MAX_TRIGGER_PX = 120;

interface SwipeableNotificationRowProps {
  children: React.ReactNode;
  /** Swipe left. Should go through the undo-toast flow. */
  onSwipeDelete: () => void;
  /** Swipe right. Omit when there is nothing left to mark as read. */
  onSwipeMarkRead?: () => void;
  className?: string;
}

/**
 * #418: touch-only swipe actions for a notification row — swipe left to
 * delete, swipe right to mark as read. Only `pointerType === "touch"` starts
 * a drag, so mouse, pen and keyboard users keep using the row's buttons,
 * which stay rendered. `touch-action: pan-y` leaves vertical scrolling to the
 * browser. Under prefers-reduced-motion the row doesn't follow the finger
 * or animate back; the swipe still triggers its action once it passes the
 * threshold.
 */
export default function SwipeableNotificationRow({
  children,
  onSwipeDelete,
  onSwipeMarkRead,
  className = "",
}: SwipeableNotificationRowProps) {
  const reducedMotion = usePrefersReducedMotion();
  const rowRef = useRef<HTMLDivElement>(null);
  const gesture = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    dx: number;
    horizontal: boolean | null;
  } | null>(null);
  // Set after a horizontal drag so the click that follows pointerup doesn't
  // also open the notification link.
  const suppressClick = useRef(false);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);

  const triggerDistance = () => {
    const width = rowRef.current?.offsetWidth ?? 0;
    return Math.min(width * TRIGGER_RATIO || MAX_TRIGGER_PX, MAX_TRIGGER_PX);
  };

  const reset = () => {
    gesture.current = null;
    setDragging(false);
    setOffset(0);
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "touch") return;
    suppressClick.current = false;
    gesture.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      dx: 0,
      horizontal: null,
    };
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const dx = event.clientX - current.startX;
    const dy = event.clientY - current.startY;

    if (current.horizontal === null) {
      if (Math.abs(dx) < DRAG_START_PX && Math.abs(dy) < DRAG_START_PX) return;
      current.horizontal = Math.abs(dx) > Math.abs(dy);
      if (!current.horizontal) {
        // Vertical scroll: let the browser have it.
        gesture.current = null;
        return;
      }
      event.currentTarget.setPointerCapture?.(event.pointerId);
      setDragging(true);
    }

    // No mark-read action available: don't let the row move right.
    const clamped = !onSwipeMarkRead && dx > 0 ? 0 : dx;
    current.dx = clamped;
    if (!reducedMotion) setOffset(clamped);
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    if (current.horizontal) {
      suppressClick.current = true;
      const distance = triggerDistance();
      if (current.dx <= -distance) onSwipeDelete();
      else if (current.dx >= distance && onSwipeMarkRead) onSwipeMarkRead();
    }
    reset();
  };

  const handleClickCapture = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!suppressClick.current) return;
    suppressClick.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  const revealing = offset !== 0;
  const pastThreshold = revealing && Math.abs(offset) >= triggerDistance();

  return (
    <div ref={rowRef} className={`relative overflow-hidden ${className}`}>
      {revealing && (
        <div
          aria-hidden="true"
          className={`absolute inset-0 flex items-center px-6 text-sm font-medium text-white ${
            offset > 0
              ? "justify-start bg-[#4B6B76]"
              : "justify-end bg-[#FF5B5B]"
          } ${pastThreshold ? "opacity-100" : "opacity-70"}`}
        >
          {offset > 0 ? (
            <span className="inline-flex items-center gap-2">
              <MailOpen size={16} /> Mark as read
            </span>
          ) : (
            <span className="inline-flex items-center gap-2">
              Delete <Trash2 size={16} />
            </span>
          )}
        </div>
      )}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={reset}
        onClickCapture={handleClickCapture}
        style={{
          touchAction: "pan-y",
          transform: offset ? `translateX(${offset}px)` : undefined,
          transition: dragging || reducedMotion ? "none" : "transform 200ms ease-out",
        }}
        className="relative bg-[var(--content)]"
      >
        {children}
      </div>
    </div>
  );
}

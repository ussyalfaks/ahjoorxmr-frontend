"use client";

import { useEffect, useState } from "react";
import {
  PAYOUT_CONFIRMATIONS_EVENT,
  PAYOUT_CONFIRMATIONS_KEY,
  getCirclePayoutConfirmations,
  type PayoutConfirmation,
} from "@/lib/payoutConfirmations";

/**
 * Live view of a circle's payout receipt confirmations, keyed by round.
 * Re-reads when this tab or another tab records a confirmation/dispute.
 */
export function usePayoutConfirmations(circleId: string | undefined): Record<number, PayoutConfirmation> {
  const [confirmations, setConfirmations] = useState<Record<number, PayoutConfirmation>>({});

  useEffect(() => {
    if (!circleId) return;
    const sync = () => setConfirmations(getCirclePayoutConfirmations(circleId));
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === PAYOUT_CONFIRMATIONS_KEY) sync();
    };
    sync();
    window.addEventListener(PAYOUT_CONFIRMATIONS_EVENT, sync);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(PAYOUT_CONFIRMATIONS_EVENT, sync);
      window.removeEventListener("storage", onStorage);
    };
  }, [circleId]);

  return confirmations;
}

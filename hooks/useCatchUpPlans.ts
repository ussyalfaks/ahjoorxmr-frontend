"use client";

import { useEffect, useState } from "react";
import { CATCH_UP_PLANS_UPDATED_EVENT, getCatchUpPlans, type CatchUpPlan } from "@/lib/catchUpPlans";

/**
 * All locally stored catch-up plans, kept in sync across components (same
 * tab via a custom event) and across tabs (native "storage" event).
 */
export function useCatchUpPlans(): CatchUpPlan[] {
  const [plans, setPlans] = useState<CatchUpPlan[]>([]);

  useEffect(() => {
    const sync = () => setPlans(getCatchUpPlans());
    sync();
    window.addEventListener(CATCH_UP_PLANS_UPDATED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CATCH_UP_PLANS_UPDATED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return plans;
}

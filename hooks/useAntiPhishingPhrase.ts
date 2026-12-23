"use client";

import { useEffect, useState } from "react";
import {
  ANTI_PHISHING_STORAGE_KEY,
  ANTI_PHISHING_UPDATED_EVENT,
  getAntiPhishingPhrase,
} from "@/lib/antiPhishing";

/** Current anti-phishing phrase, kept in sync across components and tabs. */
export function useAntiPhishingPhrase(): string | null {
  const [phrase, setPhrase] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => setPhrase(getAntiPhishingPhrase());
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === ANTI_PHISHING_STORAGE_KEY) sync();
    };

    sync();
    window.addEventListener(ANTI_PHISHING_UPDATED_EVENT, sync);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(ANTI_PHISHING_UPDATED_EVENT, sync);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  return phrase;
}

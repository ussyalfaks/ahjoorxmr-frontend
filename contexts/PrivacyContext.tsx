"use client";

import { safeStorage } from "@/lib/safeStorage";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from "react";

interface PrivacyContextValue {
  isPrivacyMode: boolean;
  setPrivacyMode: (enabled: boolean) => void;
  togglePrivacyMode: () => void;
}

const PrivacyContext = createContext<PrivacyContextValue | null>(null);

export const PRIVACY_MODE_STORAGE_KEY = "ahjoor-privacy-mode";

export function PrivacyProvider({ children }: { children: ReactNode }) {
  const [isPrivacyMode, setIsPrivacyMode] = useState(false);

  useEffect(() => {
    const stored = safeStorage.getItem(PRIVACY_MODE_STORAGE_KEY);
    if (stored === "true") setIsPrivacyMode(true);
  }, []);

  const setPrivacyMode = useCallback((enabled: boolean) => {
    setIsPrivacyMode(enabled);
    safeStorage.setItem(PRIVACY_MODE_STORAGE_KEY, String(enabled));
  }, []);

  const togglePrivacyMode = useCallback(() => {
    setIsPrivacyMode((prev) => {
      const next = !prev;
      safeStorage.setItem(PRIVACY_MODE_STORAGE_KEY, String(next));
      return next;
    });
  }, []);

  return (
    <PrivacyContext.Provider value={{ isPrivacyMode, setPrivacyMode, togglePrivacyMode }}>
      {children}
    </PrivacyContext.Provider>
  );
}

export function usePrivacy() {
  const ctx = useContext(PrivacyContext);
  if (!ctx) throw new Error("usePrivacy must be used within a PrivacyProvider");
  return ctx;
}

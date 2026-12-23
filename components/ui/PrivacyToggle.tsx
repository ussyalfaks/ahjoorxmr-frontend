"use client";

import { Eye, EyeOff } from "lucide-react";
import { usePrivacy } from "@/contexts/PrivacyContext";

export default function PrivacyToggle() {
  const { isPrivacyMode, togglePrivacyMode } = usePrivacy();
  const Icon = isPrivacyMode ? EyeOff : Eye;

  return (
    <button
      type="button"
      onClick={togglePrivacyMode}
      aria-pressed={isPrivacyMode}
      aria-label={isPrivacyMode ? "Show balances" : "Hide balances"}
      title={isPrivacyMode ? "Show balances" : "Hide balances"}
      className="flex items-center justify-center w-9 h-9 rounded-lg bg-[var(--ov-05)] border border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--ov-0f)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76]"
    >
      <Icon size={18} aria-hidden="true" />
    </button>
  );
}

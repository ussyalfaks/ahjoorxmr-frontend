"use client";

import { EyeOff } from "lucide-react";
import { usePrivacy } from "@/contexts/PrivacyContext";
import { Toggle } from "@/components/ui/Toggle";

export default function PrivacyModeSettings() {
  const { isPrivacyMode, setPrivacyMode } = usePrivacy();

  return (
    <section className="p-6 rounded-2xl bg-[var(--content)] border border-[var(--ov-10)] space-y-4">
      <h2 className="text-base font-bold font-sora text-[var(--text)] flex items-center gap-2">
        <EyeOff size={18} className="text-[#4B6B76]" aria-hidden="true" />
        <span>Privacy Mode</span>
      </h2>
      <Toggle
        id="privacy-mode-enabled"
        checked={isPrivacyMode}
        onChange={setPrivacyMode}
        label="Hide balances"
        description="Mask wallet balances, contributions, and payout amounts across the app until you turn this off. Useful when screen-sharing or in public."
      />
    </section>
  );
}

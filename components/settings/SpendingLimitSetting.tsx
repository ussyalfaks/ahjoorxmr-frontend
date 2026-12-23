"use client";

import { useEffect, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { Toggle } from "@/components/ui/Toggle";
import {
  defaultSpendingLimitSettings,
  getSpendingLimitSettings,
  saveSpendingLimitSettings,
  type SpendingLimitSettings,
} from "@/lib/spendingLimit";

export default function SpendingLimitSetting() {
  const [settings, setSettings] = useState<SpendingLimitSettings>(defaultSpendingLimitSettings);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setSettings(getSpendingLimitSettings());
  }, []);

  const persist = (next: SpendingLimitSettings) => {
    setSettings(next);
    saveSpendingLimitSettings(next);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1500);
  };

  return (
    <section className="p-6 rounded-2xl bg-[var(--content)] border border-[var(--ov-10)] space-y-4">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-amber-500/10 p-2.5 text-amber-500">
          <ShieldAlert size={18} aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-base font-bold font-sora text-[var(--text)]">Per-transaction spending limit</h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
            Add an extra confirmation step when a send or contribution exceeds your limit. Default is off.
          </p>
        </div>
      </div>

      <Toggle
        id="spending-limit-enabled"
        checked={settings.enabled}
        onChange={(enabled) => persist({ ...settings, enabled })}
        label="Enable spending limit"
        description="Transactions above the limit will require an extra confirmation step."
      />

      <div>
        <label htmlFor="spending-limit-amount" className="block text-xs font-semibold text-[var(--muted)] mb-2">
          Maximum amount per transaction (USDT)
        </label>
        <input
          id="spending-limit-amount"
          type="number"
          min="0"
          step="0.01"
          inputMode="decimal"
          value={settings.maxAmount || ""}
          onChange={(e) => {
            const value = e.target.value === "" ? 0 : Number(e.target.value);
            setSettings((prev) => ({ ...prev, maxAmount: Number.isFinite(value) && value >= 0 ? value : 0 }));
          }}
          onBlur={() => persist(settings)}
          placeholder="e.g. 500"
          className="w-full max-w-xs rounded-lg border border-[var(--ov-10)] bg-[var(--modal)] px-3 py-2 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[#4B6B76]"
        />
        <p className="mt-2 text-[11px] text-[var(--muted)]">
          Applies to sends and contributions. {saved ? "Saved." : "Leave off or set to 0 to disable the limit."}
        </p>
      </div>
    </section>
  );
}

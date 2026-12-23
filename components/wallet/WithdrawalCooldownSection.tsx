"use client";

import { useEffect, useMemo, useState } from "react";
import { Clock3, ShieldCheck, XCircle } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { Toggle } from "@/components/ui/Toggle";
import { isTwoFactorEnabled, verifyTotpToken, getTwoFactorState } from "@/lib/twoFactor";
import {
  addPendingWithdrawalAddress,
  cancelPendingWithdrawalAddress,
  formatCooldownRemaining,
  getPendingWithdrawalAddresses,
  getWithdrawalCooldownSettings,
  getWithdrawalAddressStatus,
  isValidAddressFormat,
  saveWithdrawalCooldownSettings,
  type PendingWithdrawalAddress,
} from "@/lib/addressBook";

export default function WithdrawalCooldownSection() {
  const { showToast } = useToast();
  const [enabled, setEnabled] = useState(false);
  const [pending, setPending] = useState<PendingWithdrawalAddress[]>([]);
  const [address, setAddress] = useState("");
  const [label, setLabel] = useState("");
  const [disableCode, setDisableCode] = useState("");
  const [showDisableConfirm, setShowDisableConfirm] = useState(false);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    setEnabled(getWithdrawalCooldownSettings().enabled);
    setPending(getPendingWithdrawalAddresses());
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const pendingWithRemaining = useMemo(
    () =>
      pending.map((item) => ({
        ...item,
        msRemaining: Math.max(0, new Date(item.availableAt).getTime() - now),
      })),
    [pending, now]
  );

  const onToggle = (next: boolean) => {
    if (next) {
      saveWithdrawalCooldownSettings({ enabled: true });
      setEnabled(true);
      setShowDisableConfirm(false);
      setDisableCode("");
      showToast({ title: "Withdrawal address cooldown enabled", variant: "success" });
      return;
    }

    // Turning off requires 2FA.
    if (!isTwoFactorEnabled()) {
      showToast({
        title: "2FA required",
        message: "Enable two-factor authentication before turning off the withdrawal cooldown.",
        variant: "error",
      });
      return;
    }
    setShowDisableConfirm(true);
  };

  const confirmDisable = () => {
    const state = getTwoFactorState();
    if (!state?.secret) {
      showToast({ title: "2FA setup not found", variant: "error" });
      return;
    }
    if (!verifyTotpToken(state.secret, disableCode)) {
      showToast({ title: "Invalid 2FA code", message: "Enter a valid authenticator code to turn off cooldown.", variant: "error" });
      return;
    }
    saveWithdrawalCooldownSettings({ enabled: false });
    setEnabled(false);
    setShowDisableConfirm(false);
    setDisableCode("");
    showToast({ title: "Withdrawal address cooldown turned off", variant: "success" });
  };

  const handleAddPending = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = address.trim();
    if (!isValidAddressFormat(trimmed)) {
      showToast({ title: "Invalid address", message: "Enter a valid wallet address.", variant: "error" });
      return;
    }
    const status = getWithdrawalAddressStatus(trimmed);
    if (status.reason === "known") {
      showToast({ title: "Address already trusted", message: "This address is already in your address book.", variant: "info" });
      return;
    }
    if (!enabled) {
      showToast({ title: "Cooldown is off", message: "Enable cooldown to queue new withdrawal addresses for 24 hours.", variant: "info" });
      return;
    }
    addPendingWithdrawalAddress({ address: trimmed, label: label.trim() || undefined });
    setPending(getPendingWithdrawalAddresses());
    setAddress("");
    setLabel("");
    showToast({ title: "Address queued for cooldown", message: "This address will be available after 24 hours.", variant: "success" });
  };

  const handleCancel = (id: string) => {
    const next = cancelPendingWithdrawalAddress(id);
    setPending(next);
    showToast({ title: "Pending address canceled", variant: "success" });
  };

  return (
    <div className="bg-[var(--content)] p-6 md:p-8 rounded-3xl">
      <div className="flex items-center gap-2 mb-2">
        <Clock3 size={18} className="text-[var(--muted)]" aria-hidden="true" />
        <div>
          <p className="text-[var(--text)] text-lg font-bold font-sora">Withdrawal Address Cooldown</p>
          <p className="text-[var(--muted)] text-sm">
            Opt in to hold new withdrawal addresses for 24 hours before first use.
          </p>
        </div>
      </div>

      <div className="mt-4">
        <Toggle
          id="withdrawal-cooldown-enabled"
          checked={enabled}
          onChange={onToggle}
          label="Enable 24-hour cooldown for new addresses"
          description="Addresses not in your address book must wait 24 hours before first use. Turning off requires 2FA."
        />
      </div>

      {showDisableConfirm && (
        <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-3">
          <p className="text-xs text-amber-500 font-medium">Enter your 2FA code to turn off the cooldown.</p>
          <div className="flex gap-2">
            <input
              value={disableCode}
              onChange={(e) => setDisableCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              placeholder="6-digit code"
              className="w-40 rounded-lg border border-[var(--ov-10)] bg-[var(--modal)] px-3 py-2 text-sm text-[var(--text)]"
            />
            <button
              type="button"
              onClick={confirmDisable}
              className="rounded-lg bg-[#4B6B76] px-3 py-2 text-sm font-medium text-white"
            >
              Confirm
            </button>
            <button
              type="button"
              onClick={() => { setShowDisableConfirm(false); setDisableCode(""); }}
              className="rounded-lg border border-[var(--ov-14)] px-3 py-2 text-sm text-[var(--text)]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleAddPending} className="mt-6 grid gap-3 sm:grid-cols-[1fr_1fr_auto] items-end">
        <div>
          <label htmlFor="pending-withdrawal-label" className="block text-xs text-[var(--muted)] mb-1.5">Label (optional)</label>
          <input
            id="pending-withdrawal-label"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g. New exchange"
            className="w-full bg-[var(--ov-0a)] border border-[var(--ov-14)] rounded-xl px-3 py-2 text-sm text-[var(--text)]"
          />
        </div>
        <div>
          <label htmlFor="pending-withdrawal-address" className="block text-xs text-[var(--muted)] mb-1.5">Withdrawal address</label>
          <input
            id="pending-withdrawal-address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="0x…"
            className="w-full bg-[var(--ov-0a)] border border-[var(--ov-14)] rounded-xl px-3 py-2 text-sm font-mono text-[var(--text)]"
          />
        </div>
        <button type="submit" className="rounded-lg bg-[#4B6B76] px-4 py-2 text-sm font-medium text-white hover:bg-[#3D5A64]">
          Queue address
        </button>
      </form>
      <p className="mt-2 text-[11px] text-[var(--muted)]">
        New addresses not in your address book will be pending for 24 hours before first use when cooldown is enabled.
      </p>

      <div className="mt-6 space-y-3">
        <p className="text-sm font-semibold text-[var(--text)]">Pending addresses</p>
        {pendingWithRemaining.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">No pending withdrawal addresses.</p>
        ) : (
          pendingWithRemaining.map((item) => (
            <div key={item.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[var(--ov-10)] bg-[var(--ov-05)] px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-[var(--text)]">{item.label || "Withdrawal address"}</p>
                <p className="text-xs font-mono text-[var(--muted)] truncate">{item.address}</p>
                <p className="mt-1 text-xs text-[var(--muted)] flex items-center gap-1">
                  {item.msRemaining > 0 ? (
                    <>
                      <Clock3 size={12} aria-hidden="true" />
                      <span>Available in {formatCooldownRemaining(item.msRemaining)}</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck size={12} className="text-green-500" aria-hidden="true" />
                      <span className="text-green-500">Cooldown complete — ready for first use</span>
                    </>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCancel(item.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 px-3 py-2 text-xs font-medium text-red-500 hover:bg-red-500/10"
              >
                <XCircle size={14} aria-hidden="true" />
                Cancel
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

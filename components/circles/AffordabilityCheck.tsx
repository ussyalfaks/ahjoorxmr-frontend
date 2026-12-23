"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Pencil, Wallet } from "lucide-react";
import { useWallet } from "@/contexts/WalletContext";
import { formatCurrency, type Currency } from "@/lib/currencyFormat";
import {
  assessAffordability,
  getExistingCommitments,
  getMonthlyBudget,
  saveMonthlyBudget,
  toMonthlyAmount,
  type MonthlyCommitment,
} from "@/lib/affordability";

interface AffordabilityCheckProps {
  circleId: string;
  circleName: string;
  /** Per-cycle contribution for the circle being joined. */
  contribution: number;
  currency: string;
  /** Cycle length label, e.g. "5 Days". */
  duration: string;
  acknowledged: boolean;
  onAcknowledgedChange: (acknowledged: boolean) => void;
  /** Reports whether any warning is showing (joining then needs acknowledgement). */
  onWarningsChange: (hasWarnings: boolean) => void;
}

export default function AffordabilityCheck({
  circleId,
  circleName,
  contribution,
  currency,
  duration,
  acknowledged,
  onAcknowledgedChange,
  onWarningsChange,
}: AffordabilityCheckProps) {
  const { linkedWallets, activeWalletAddress } = useWallet();
  const activeWallet = linkedWallets.find((w) => w.address === activeWalletAddress) ?? null;
  const balance = activeWallet ? activeWallet.balance : null;

  const [{ existing, budget }, setStored] = useState<{ existing: MonthlyCommitment[]; budget: number | null }>({
    existing: [],
    budget: null,
  });
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState("");
  const budgetInputId = useId();
  const ackId = useId();

  // Commitments and budget come from client-side data/storage; load after mount.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStored({ existing: getExistingCommitments(circleId), budget: getMonthlyBudget() });
  }, [circleId]);

  const newMonthly = toMonthlyAmount(contribution, duration);
  const result = useMemo(
    () => assessAffordability({ existing, newMonthly, budget, balance, firstContribution: contribution }),
    [balance, budget, contribution, existing, newMonthly]
  );
  const hasWarnings = result.exceedsBudget || result.insufficientBalance;

  useEffect(() => {
    onWarningsChange(hasWarnings);
  }, [hasWarnings, onWarningsChange]);

  // A changed situation needs a fresh acknowledgement.
  useEffect(() => {
    onAcknowledgedChange(false);
  }, [result.exceedsBudget, result.insufficientBalance, onAcknowledgedChange]);

  const money = (value: number) => formatCurrency(value, currency as Currency);

  function startEditingBudget() {
    setBudgetInput(budget !== null ? String(budget) : "");
    setEditingBudget(true);
  }

  function submitBudget(event: React.FormEvent) {
    event.preventDefault();
    const value = Number(budgetInput);
    const next = budgetInput.trim() === "" || !Number.isFinite(value) || value <= 0 ? null : value;
    saveMonthlyBudget(next);
    setStored((current) => ({ ...current, budget: next }));
    setEditingBudget(false);
  }

  return (
    <section
      aria-labelledby="affordability-heading"
      className="bg-[var(--content)] rounded-2xl p-6 border border-[var(--ov-0f)] space-y-5"
    >
      <div>
        <h2 id="affordability-heading" className="text-lg font-bold text-[var(--text)]">
          Can you keep up?
        </h2>
        <p className="text-sm text-[var(--muted)] mt-1">
          Your monthly commitments if you join {circleName}, estimated over a 30-day month.
        </p>
      </div>

      <dl className="divide-y divide-[var(--ov-0f)] text-sm">
        {existing.map((c) => (
          <div key={c.circleId} className="flex items-center justify-between gap-3 py-2">
            <dt className="text-[var(--muted)]">{c.circleName}</dt>
            <dd className="tabular-nums text-[var(--text)]">{money(c.monthly)}/mo</dd>
          </div>
        ))}
        {existing.length === 0 && (
          <div className="flex items-center justify-between gap-3 py-2">
            <dt className="text-[var(--muted)]">Existing circles</dt>
            <dd className="text-[var(--muted)]">None</dd>
          </div>
        )}
        <div className="flex items-center justify-between gap-3 py-2">
          <dt className="text-[var(--text)] font-medium">{circleName} (this circle)</dt>
          <dd className="tabular-nums text-[var(--text)]">
            {money(result.newMonthly)}/mo
            <span className="ml-1 text-xs text-[var(--muted)]">
              ({money(contribution)} every {duration.toLowerCase()})
            </span>
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3 py-2">
          <dt className="font-semibold text-[var(--text)]">Total per month</dt>
          <dd className="tabular-nums font-semibold text-[var(--text)]">{money(result.totalMonthly)}/mo</dd>
        </div>
        <div className="flex items-center justify-between gap-3 py-2">
          <dt className="text-[var(--muted)]">Your monthly budget</dt>
          <dd className="flex items-center gap-2">
            {editingBudget ? (
              <form onSubmit={submitBudget} className="flex items-center gap-2">
                <label htmlFor={budgetInputId} className="sr-only">
                  Monthly budget ({currency})
                </label>
                <input
                  id={budgetInputId}
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={budgetInput}
                  onChange={(e) => setBudgetInput(e.target.value)}
                  placeholder="No budget"
                  className="w-28 rounded-lg border border-[var(--ov-14)] bg-[var(--ov-05)] px-2 py-1 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[#4B6B76]"
                />
                <button type="submit" className="rounded-lg bg-[#4B6B76] px-2.5 py-1 text-xs font-medium text-white">
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditingBudget(false)}
                  className="rounded-lg px-2 py-1 text-xs text-[var(--muted)] hover:text-[var(--text)]"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <>
                <span className="tabular-nums text-[var(--text)]">
                  {budget !== null ? `${money(budget)}/mo` : "Not set"}
                </span>
                <button
                  type="button"
                  onClick={startEditingBudget}
                  className="inline-flex items-center gap-1 rounded text-xs text-[#4B6B76] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76]"
                >
                  <Pencil size={12} aria-hidden="true" />
                  {budget !== null ? "Edit" : "Set budget"}
                </button>
              </>
            )}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3 py-2">
          <dt className="inline-flex items-center gap-1.5 text-[var(--muted)]">
            <Wallet size={14} aria-hidden="true" /> Wallet balance
          </dt>
          <dd className="tabular-nums text-[var(--text)]">{balance !== null ? money(balance) : "No wallet connected"}</dd>
        </div>
      </dl>

      <div role="status" aria-live="polite" className="space-y-3">
        {result.exceedsBudget && result.budget !== null && (
          <p className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-[var(--text)]">
            <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-500" aria-hidden="true" />
            Joining puts your commitments at {money(result.totalMonthly)}/mo, which is{" "}
            {money(result.totalMonthly - result.budget)} over your {money(result.budget)} monthly budget.
          </p>
        )}
        {result.insufficientBalance && balance !== null && (
          <p className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-[var(--text)]">
            <AlertTriangle size={16} className="mt-0.5 shrink-0 text-red-500" aria-hidden="true" />
            Your wallet balance ({money(balance)}) can&apos;t cover the first contribution of {money(contribution)}.
            Top up before the first round so you aren&apos;t marked late.
          </p>
        )}
        {!hasWarnings && (
          <p className="flex items-start gap-2 text-sm text-[var(--muted)]">
            <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-500" aria-hidden="true" />
            {result.balanceUnknown
              ? "Connect a wallet to check it can cover the first contribution."
              : budget === null
                ? "Your balance covers the first contribution. Set a monthly budget to check your total commitments."
                : "This circle fits your budget and your balance covers the first contribution."}
          </p>
        )}
      </div>

      {hasWarnings && (
        <label htmlFor={ackId} className="flex cursor-pointer items-start gap-2 text-sm text-[var(--text)]">
          <input
            id={ackId}
            type="checkbox"
            checked={acknowledged}
            onChange={(e) => onAcknowledgedChange(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[#4B6B76]"
          />
          I understand the risks above and still want to join this circle.
        </label>
      )}
    </section>
  );
}

import { safeStorage } from "@/lib/safeStorage";
import type { PenaltyConfig } from "@/types/circle";

/**
 * Catch-up payment plans for missed contributions (#415).
 *
 * A member who missed a round proposes splitting the missed amount over the
 * next N rounds; the circle organizer approves or rejects the plan and can
 * waive the late penalty as part of approval. Each installment is paid on top
 * of that round's regular contribution. Stored locally until the backend
 * exposes catch-up plans.
 */

const STORAGE_KEY = "ahjoor:catch-up-plans";
export const CATCH_UP_PLANS_UPDATED_EVENT = "ahjoor:catch-up-plans-updated";

export const MIN_CATCH_UP_INSTALLMENTS = 2;
export const MAX_CATCH_UP_INSTALLMENTS = 6;

export type CatchUpPlanStatus = "pending" | "approved" | "rejected" | "completed";

export interface CatchUpInstallment {
  /** Circle round this installment is paid alongside. */
  round: number;
  amount: number;
  paidAt?: string;
}

export interface CatchUpPlan {
  id: string;
  circleId: string;
  circleName: string;
  memberAddress: string;
  missedRound: number;
  missedAmount: number;
  currency: string;
  installmentCount: number;
  /** Member asked the organizer to waive the late penalty. */
  penaltyWaiverRequested: boolean;
  /** Late penalty added to the plan on approval (0 when waived or none). */
  penaltyAmount: number;
  penaltyWaived: boolean;
  installments: CatchUpInstallment[];
  status: CatchUpPlanStatus;
  note?: string;
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  rejectionReason?: string;
}

export interface ProposeCatchUpPlanInput {
  circleId: string;
  circleName: string;
  memberAddress: string;
  missedRound: number;
  missedAmount: number;
  currency?: string;
  installmentCount: number;
  /** First round the plan starts in. Defaults to the round after the missed one. */
  startRound?: number;
  penaltyWaiverRequested?: boolean;
  note?: string;
}

function roundCents(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Splits `total` into `count` installments starting at `startRound`. Amounts
 * are rounded to cents; the last installment absorbs the rounding remainder so
 * the installments always sum to the total exactly.
 */
export function splitIntoInstallments(
  total: number,
  count: number,
  startRound: number
): CatchUpInstallment[] {
  if (!Number.isFinite(total) || total <= 0) throw new Error("Amount to catch up must be positive.");
  if (!Number.isInteger(count) || count < 1) throw new Error("Installment count must be a positive whole number.");
  const base = Math.floor((total / count) * 100) / 100;
  const installments: CatchUpInstallment[] = [];
  let allocated = 0;
  for (let i = 0; i < count; i++) {
    const amount = i === count - 1 ? roundCents(total - allocated) : base;
    allocated = roundCents(allocated + amount);
    installments.push({ round: startRound + i, amount });
  }
  return installments;
}

/** Late penalty owed on a missed amount under the circle's penalty config. */
export function calculateLatePenalty(missedAmount: number, penalty?: PenaltyConfig): number {
  if (!penalty?.enabled) return 0;
  const value = Number(penalty.value);
  if (!Number.isFinite(value) || value <= 0) return 0;
  return roundCents(penalty.type === "percentage" ? (missedAmount * value) / 100 : value);
}

export function getCatchUpPlanTotal(plan: CatchUpPlan): number {
  return roundCents(plan.installments.reduce((sum, i) => sum + i.amount, 0));
}

export function getCatchUpProgress(plan: CatchUpPlan) {
  const total = getCatchUpPlanTotal(plan);
  const paid = roundCents(
    plan.installments.filter((i) => i.paidAt).reduce((sum, i) => sum + i.amount, 0)
  );
  const paidCount = plan.installments.filter((i) => i.paidAt).length;
  return {
    total,
    paid,
    remaining: roundCents(total - paid),
    paidCount,
    installmentCount: plan.installments.length,
    percent: total > 0 ? Math.round((paid / total) * 100) : 0,
    nextInstallment: plan.installments.find((i) => !i.paidAt) ?? null,
  };
}

// ---------------------------------------------------------------------------
// Storage
// ---------------------------------------------------------------------------

export function getCatchUpPlans(): CatchUpPlan[] {
  const parsed = safeStorage.getJSON<unknown>(STORAGE_KEY, []);
  return Array.isArray(parsed) ? (parsed as CatchUpPlan[]) : [];
}

function savePlans(plans: CatchUpPlan[]): void {
  if (!safeStorage.setJSON(STORAGE_KEY, plans)) {
    throw new Error("Unable to save catch-up plans in this browser.");
  }
  window.dispatchEvent(new Event(CATCH_UP_PLANS_UPDATED_EVENT));
}

function updatePlan(id: string, update: (plan: CatchUpPlan) => CatchUpPlan): CatchUpPlan {
  const plans = getCatchUpPlans();
  const index = plans.findIndex((p) => p.id === id);
  if (index === -1) throw new Error("Catch-up plan not found.");
  const next = update(plans[index]);
  plans[index] = next;
  savePlans(plans);
  return next;
}

export function getCatchUpPlansForMember(memberAddress: string): CatchUpPlan[] {
  const address = memberAddress.toLowerCase();
  return getCatchUpPlans().filter((p) => p.memberAddress.toLowerCase() === address);
}

export function getCatchUpPlansForCircle(circleId: string): CatchUpPlan[] {
  return getCatchUpPlans().filter((p) => p.circleId === circleId);
}

/** The plan currently covering a missed round, ignoring rejected proposals. */
export function getOpenPlanForMissedRound(
  plans: CatchUpPlan[],
  circleId: string,
  memberAddress: string,
  missedRound: number
): CatchUpPlan | undefined {
  const address = memberAddress.toLowerCase();
  return plans.find(
    (p) =>
      p.circleId === circleId &&
      p.memberAddress.toLowerCase() === address &&
      p.missedRound === missedRound &&
      p.status !== "rejected"
  );
}

export function proposeCatchUpPlan(input: ProposeCatchUpPlanInput): CatchUpPlan {
  const count = input.installmentCount;
  if (!Number.isInteger(count) || count < MIN_CATCH_UP_INSTALLMENTS || count > MAX_CATCH_UP_INSTALLMENTS) {
    throw new Error(
      `Split the missed amount over ${MIN_CATCH_UP_INSTALLMENTS}–${MAX_CATCH_UP_INSTALLMENTS} rounds.`
    );
  }
  const plans = getCatchUpPlans();
  if (getOpenPlanForMissedRound(plans, input.circleId, input.memberAddress, input.missedRound)) {
    throw new Error("A catch-up plan already exists for this missed round.");
  }

  const plan: CatchUpPlan = {
    id: crypto.randomUUID(),
    circleId: input.circleId,
    circleName: input.circleName,
    memberAddress: input.memberAddress,
    missedRound: input.missedRound,
    missedAmount: roundCents(input.missedAmount),
    currency: input.currency ?? "USDT",
    installmentCount: count,
    penaltyWaiverRequested: Boolean(input.penaltyWaiverRequested),
    penaltyAmount: 0,
    penaltyWaived: false,
    installments: splitIntoInstallments(
      input.missedAmount,
      count,
      input.startRound ?? input.missedRound + 1
    ),
    status: "pending",
    note: input.note?.trim() || undefined,
    createdAt: new Date().toISOString(),
  };
  savePlans([plan, ...plans]);
  return plan;
}

/**
 * Organizer approves a pending plan. Unless the penalty is waived, the late
 * penalty is added to the plan and spread over the same installments.
 */
export function approveCatchUpPlan(
  id: string,
  options: { reviewer: string; penalty?: PenaltyConfig; waivePenalty: boolean }
): CatchUpPlan {
  return updatePlan(id, (plan) => {
    if (plan.status !== "pending") throw new Error("Only pending plans can be approved.");
    const penaltyAmount = options.waivePenalty ? 0 : calculateLatePenalty(plan.missedAmount, options.penalty);
    return {
      ...plan,
      status: "approved",
      penaltyAmount,
      penaltyWaived: options.waivePenalty,
      installments: splitIntoInstallments(
        plan.missedAmount + penaltyAmount,
        plan.installmentCount,
        plan.installments[0]?.round ?? plan.missedRound + 1
      ),
      reviewedAt: new Date().toISOString(),
      reviewedBy: options.reviewer,
    };
  });
}

export function rejectCatchUpPlan(id: string, reviewer: string, reason?: string): CatchUpPlan {
  return updatePlan(id, (plan) => {
    if (plan.status !== "pending") throw new Error("Only pending plans can be rejected.");
    return {
      ...plan,
      status: "rejected",
      rejectionReason: reason?.trim() || undefined,
      reviewedAt: new Date().toISOString(),
      reviewedBy: reviewer,
    };
  });
}

/** Marks the next unpaid installment as paid; completes the plan on the last one. */
export function recordCatchUpInstallment(id: string): CatchUpPlan {
  return updatePlan(id, (plan) => {
    if (plan.status !== "approved") throw new Error("Only approved plans accept installments.");
    const index = plan.installments.findIndex((i) => !i.paidAt);
    if (index === -1) throw new Error("All installments are already paid.");
    const installments = plan.installments.map((i, idx) =>
      idx === index ? { ...i, paidAt: new Date().toISOString() } : i
    );
    return {
      ...plan,
      installments,
      status: installments.every((i) => i.paidAt) ? "completed" : "approved",
    };
  });
}

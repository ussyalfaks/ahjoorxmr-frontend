/**
 * Recipient confirmations for payouts ("I received it" / "I didn't").
 *
 * Stored client-side, keyed by circle + round, until a backend endpoint
 * exists — same pattern as the other localStorage-backed stores in lib/.
 * Organizers and members read the same record to see on the payout timeline
 * whether the recipient acknowledged the payout.
 */
import { safeStorage } from "@/lib/safeStorage";

export const PAYOUT_CONFIRMATIONS_KEY = "ahjoorxmr:payout-confirmations";
export const PAYOUT_CONFIRMATIONS_EVENT = "ahjoorxmr:payout-confirmations-changed";

/** Recipients are reminded if they haven't confirmed within this window. */
export const CONFIRMATION_REMINDER_MS = 3 * 24 * 60 * 60 * 1000;

export type PayoutConfirmationStatus = "confirmed" | "disputed";

export interface PayoutConfirmation {
  circleId: string;
  round: number;
  recipient: string;
  status: PayoutConfirmationStatus;
  /** ISO timestamp of when the recipient confirmed or disputed. */
  updatedAt: string;
  /** ISO timestamp of the last "please confirm" reminder, if any was sent. */
  remindedAt?: string;
}

type ConfirmationMap = Record<string, PayoutConfirmation | ReminderOnly>;

/** A reminder may be recorded before the recipient has responded. */
interface ReminderOnly {
  circleId: string;
  round: number;
  recipient: string;
  status?: undefined;
  updatedAt?: undefined;
  remindedAt: string;
}

function keyFor(circleId: string, round: number): string {
  return `${circleId}:${round}`;
}

function readAll(): ConfirmationMap {
  try {
    const parsed = JSON.parse(safeStorage.getItem(PAYOUT_CONFIRMATIONS_KEY) ?? "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function writeAll(map: ConfirmationMap) {
  safeStorage.setItem(PAYOUT_CONFIRMATIONS_KEY, JSON.stringify(map));
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(PAYOUT_CONFIRMATIONS_EVENT));
  }
}

/** The recipient's response for a round, or null if they haven't responded. */
export function getPayoutConfirmation(circleId: string, round: number): PayoutConfirmation | null {
  const entry = readAll()[keyFor(circleId, round)];
  return entry?.status ? (entry as PayoutConfirmation) : null;
}

/** All responses for a circle, keyed by round number. */
export function getCirclePayoutConfirmations(circleId: string): Record<number, PayoutConfirmation> {
  const result: Record<number, PayoutConfirmation> = {};
  for (const entry of Object.values(readAll())) {
    if (entry.circleId === circleId && entry.status) {
      result[entry.round] = entry as PayoutConfirmation;
    }
  }
  return result;
}

function setStatus(
  circleId: string,
  round: number,
  recipient: string,
  status: PayoutConfirmationStatus,
  now: Date,
): PayoutConfirmation {
  const map = readAll();
  const key = keyFor(circleId, round);
  const record: PayoutConfirmation = {
    circleId,
    round,
    recipient,
    status,
    updatedAt: now.toISOString(),
    remindedAt: map[key]?.remindedAt,
  };
  map[key] = record;
  writeAll(map);
  return record;
}

export function confirmPayoutReceived(circleId: string, round: number, recipient: string, now = new Date()) {
  return setStatus(circleId, round, recipient, "confirmed", now);
}

export function markPayoutDisputed(circleId: string, round: number, recipient: string, now = new Date()) {
  return setStatus(circleId, round, recipient, "disputed", now);
}

/**
 * True when a payout made at `paidAt` is still unconfirmed after the
 * reminder window. Disputed payouts don't need a reminder — they're
 * already in the dispute flow.
 */
export function isConfirmationOverdue(
  paidAt: Date | string,
  confirmation: PayoutConfirmation | null,
  now = new Date(),
): boolean {
  if (confirmation) return false;
  const paid = typeof paidAt === "string" ? new Date(paidAt) : paidAt;
  if (Number.isNaN(paid.getTime())) return false;
  return now.getTime() - paid.getTime() >= CONFIRMATION_REMINDER_MS;
}

/**
 * Records that a reminder was sent and returns true if this is the first
 * one for the round, so callers only notify the recipient once.
 */
export function claimConfirmationReminder(
  circleId: string,
  round: number,
  recipient: string,
  now = new Date(),
): boolean {
  const map = readAll();
  const key = keyFor(circleId, round);
  const existing = map[key];
  if (existing?.status || existing?.remindedAt) return false;
  map[key] = { circleId, round, recipient, remindedAt: now.toISOString() };
  writeAll(map);
  return true;
}

/**
 * Pure rules for direct messages, shared by the mock adapter and the UI.
 */
import {
  DIRECT_MESSAGE_MAX_LENGTH,
  DirectMessageError,
  type DirectMessage,
} from "@/types/message";

export interface CircleMembership {
  id: string;
  creator: string;
  members: string[];
}

function norm(address: string): string {
  return address.trim().toLowerCase();
}

export function sameAddress(a: string, b: string): boolean {
  return norm(a) === norm(b);
}

/** Stable id for the conversation between two members, regardless of order. */
export function conversationIdFor(a: string, b: string): string {
  return [norm(a), norm(b)].sort().join("__");
}

/** Ids of every circle both addresses belong to (as creator or member). */
export function getSharedCircleIds(a: string, b: string, circles: CircleMembership[]): string[] {
  const isIn = (circle: CircleMembership, address: string) =>
    sameAddress(circle.creator, address) || circle.members.some((m) => sameAddress(m, address));
  return circles.filter((circle) => isIn(circle, a) && isIn(circle, b)).map((circle) => circle.id);
}

function isBlockedBy(address: string, blocked: Iterable<string>): boolean {
  for (const entry of blocked) {
    if (sameAddress(entry, address)) return true;
  }
  return false;
}

/**
 * Throws a DirectMessageError when `from` may not message `to`: messaging
 * yourself, not sharing a circle, or either side having blocked the other.
 */
export function assertCanDirectMessage(
  from: string,
  to: string,
  circles: CircleMembership[],
  blockedByFrom: Iterable<string> = [],
  blockedByTo: Iterable<string> = [],
): string[] {
  if (sameAddress(from, to)) {
    throw new DirectMessageError("self", "You can't message yourself.");
  }
  if (isBlockedBy(to, blockedByFrom) || isBlockedBy(from, blockedByTo)) {
    throw new DirectMessageError("blocked", "You can't message this member.");
  }
  const shared = getSharedCircleIds(from, to, circles);
  if (shared.length === 0) {
    throw new DirectMessageError("no_shared_circle", "You can only message members who share a circle with you.");
  }
  return shared;
}

export function validateMessageBody(body: string): string {
  const trimmed = body.trim();
  if (!trimmed) throw new DirectMessageError("empty", "Message can't be empty.");
  if (trimmed.length > DIRECT_MESSAGE_MAX_LENGTH) {
    throw new DirectMessageError("too_long", `Messages are limited to ${DIRECT_MESSAGE_MAX_LENGTH} characters.`);
  }
  return trimmed;
}

/** Messages sent to `viewer` that they haven't read yet. */
export function countUnread(messages: DirectMessage[], viewer: string): number {
  return messages.filter((m) => sameAddress(m.recipientAddress, viewer) && !m.readAt).length;
}

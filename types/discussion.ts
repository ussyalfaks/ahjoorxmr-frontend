/**
 * Shapes mirror what a future `/api/circles/:id/comments` endpoint is
 * expected to return, so mock data can be replaced with a real fetch
 * (or a real-time subscription) without touching the components.
 */

export interface CommentAttachment {
  id: string;
  url: string;
  name: string;
  alt: string;
  size: number;
  type: string;
}

export interface Comment {
  id: string;
  circleId: string;
  /** Wallet address (or user id) of the author. */
  author: string;
  /** Optional display name; falls back to a truncated address. */
  displayName?: string;
  body: string;
  createdAt: Date;
  /** Optional parent id for single-level nested replies. */
  parentId?: string;
  /** Whether the comment is pinned by an organizer. */
  isPinned?: boolean;
  /** Timestamp when the comment was pinned. */
  pinnedAt?: Date;
  /** Address of the organizer who pinned the comment. */
  pinnedBy?: string;
  /** Whether the comment has been moderated/deleted. */
  isDeleted?: boolean;
  /** Whether the author deleted their own message. */
  deletedByAuthor?: boolean;
  /** Whether this message has been removed by an organizer */
  isRemoved?: boolean;
  /** Who removed this message (if removed) */
  removedBy?: string;
  /** Last edit timestamp. */
  editedAt?: Date;
  /** Optional image attachments (max 3). */
  attachments?: CommentAttachment[];
}

export interface PollOption {
  id: string;
  text: string;
  /** Wallet addresses that selected this option. */
  voterAddresses: string[];
}

export interface CirclePoll {
  id: string;
  circleId: string;
  question: string;
  options: PollOption[];
  createdBy: string;
  createdAt: string;
  closeAt?: string;
  /** Explicit close by the organizer, in addition to closeAt. */
  closed: boolean;
}

/** Max character length enforced by the composer. */
export const COMMENT_MAX_LENGTH = 500;

/** Maximum number of pinned messages allowed per circle. */
export const MAX_PINNED_COMMENTS = 3;
export type ReportReasonCategory =
  | "harassment"
  | "spam"
  | "impersonation"
  | "disruptive"
  | "other";

export const REPORT_REASON_LABELS: Record<ReportReasonCategory, string> = {
  harassment: "Harassment or abuse",
  spam: "Spam or scam",
  impersonation: "Impersonation",
  disruptive: "Off-topic or disruptive",
  other: "Other",
};

export interface BlockedUser {
  address: string;
  alias?: string;
  blockedAt: string;
}

export interface UserReport {
  id: string;
  circleId: string;
  reportedAddress: string;
  reportedAlias?: string;
  reporterAddress: string;
  reason: ReportReasonCategory;
  details?: string;
  messageId?: string;
  createdAt: string;
  status: "open" | "resolved";
}

/** Event emitted when a moderation action occurs */
export interface ModerationEvent {
  type:
    | "message_removed"
    | "participant_muted"
    | "user_blocked"
    | "user_unblocked"
    | "user_reported";
  targetAddress: string;
  targetMessageId?: string;
  actorAddress: string;
  circleId: string;
  timestamp: Date;
  reason?: string;
}

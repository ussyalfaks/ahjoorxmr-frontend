/**
 * Direct messages between circle members. Shapes mirror what the messages
 * endpoints (`/api/messages/...`) are expected to return so the mock adapter
 * can be swapped for the HTTP one without touching components.
 */

export const DIRECT_MESSAGE_MAX_LENGTH = 1000;

export interface DirectMessage {
  id: string;
  conversationId: string;
  senderAddress: string;
  recipientAddress: string;
  body: string;
  /** ISO timestamp. */
  createdAt: string;
  /** ISO timestamp of when the recipient read it, if they have. */
  readAt?: string;
}

export interface Conversation {
  id: string;
  /** The other member in the conversation (from the viewer's perspective). */
  otherAddress: string;
  /** Circles both members belong to — DMs require at least one. */
  sharedCircleIds: string[];
  lastMessage: DirectMessage | null;
  /** Messages sent to the viewer that they haven't read yet. */
  unreadCount: number;
  /** ISO timestamp of the latest activity. */
  updatedAt: string;
}

export type DirectMessageErrorCode = "no_shared_circle" | "blocked" | "empty" | "too_long" | "self";

export class DirectMessageError extends Error {
  constructor(public readonly code: DirectMessageErrorCode, message: string) {
    super(message);
    this.name = "DirectMessageError";
  }
}

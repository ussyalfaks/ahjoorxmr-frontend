/**
 * Messages adapter — direct messages between circle members.
 *
 * Follows the same adapter pattern as the rest of lib/api: a mock version
 * (localStorage-backed, seeded with a demo conversation, simulated latency)
 * and an HTTP version against `${NEXT_PUBLIC_API_URL}/api/messages/...`,
 * selected by NEXT_PUBLIC_API_ADAPTER.
 *
 * Rules (enforced by the mock here and expected of the backend):
 *  - only members who share at least one circle can DM each other;
 *  - a member who blocked (or was blocked by) the other can't send to them,
 *    and their conversations/messages are hidden by the UI.
 */
import { MOCK_CIRCLES, CURRENT_WALLET } from "@/data/circles";
import { publicEnv } from "@/lib/env";
import { safeStorage } from "@/lib/safeStorage";
import { getBlockedUsers } from "@/hooks/useCircleModeration";
import {
  assertCanDirectMessage,
  conversationIdFor,
  countUnread,
  getSharedCircleIds,
  sameAddress,
  validateMessageBody,
  type CircleMembership,
} from "@/lib/directMessages";
import { getAuthToken, notifyAuthRequired } from "./authToken";
import type { Conversation, DirectMessage } from "@/types/message";

export interface MessagesAdapter {
  /** The viewer's conversations, most recent first, with unread counts. */
  listConversations(viewer: string): Promise<Conversation[]>;
  /** Messages between the viewer and another member, oldest first. */
  getMessages(viewer: string, other: string): Promise<DirectMessage[]>;
  sendMessage(viewer: string, other: string, body: string): Promise<DirectMessage>;
  /** Marks every message sent to the viewer by `other` as read. */
  markConversationRead(viewer: string, other: string): Promise<void>;
  /** Circles shared with `other`; rejects if the viewer can't DM them. */
  checkCanMessage(viewer: string, other: string): Promise<{ sharedCircleIds: string[] }>;
}

// ---------------------------------------------------------------------------
// Mock adapter
// ---------------------------------------------------------------------------

export const DIRECT_MESSAGES_STORAGE_KEY = "ahjoorxmr:direct-messages";
export const DIRECT_MESSAGES_EVENT = "ahjoorxmr:direct-messages-changed";

const MOCK_LATENCY_MS = 250;
const delay = (ms = MOCK_LATENCY_MS) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const MEMBERSHIPS: CircleMembership[] = MOCK_CIRCLES.map((c) => ({ id: c.id, creator: c.creator, members: c.members }));

/** Demo conversation (seat swap) so the inbox and unread badge aren't empty. */
function seedMessages(): DirectMessage[] {
  const other = "0x111abc2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8";
  const id = conversationIdFor(CURRENT_WALLET, other);
  const now = Date.now();
  return [
    {
      id: "dm-seed-1",
      conversationId: id,
      senderAddress: other,
      recipientAddress: CURRENT_WALLET,
      body: "Hi! Would you be open to swapping seats in Family savings? I need the payout a round earlier.",
      createdAt: new Date(now - 3 * 60 * 60 * 1000).toISOString(),
    },
  ];
}

function readMessages(): DirectMessage[] {
  const raw = safeStorage.getItem(DIRECT_MESSAGES_STORAGE_KEY);
  if (raw === null) return seedMessages();
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeMessages(messages: DirectMessage[]) {
  safeStorage.setItem(DIRECT_MESSAGES_STORAGE_KEY, JSON.stringify(messages));
  if (typeof window !== "undefined") window.dispatchEvent(new Event(DIRECT_MESSAGES_EVENT));
}

function blockedAddresses(): string[] {
  return getBlockedUsers().map((u) => u.address);
}

function isBetween(message: DirectMessage, a: string, b: string): boolean {
  return message.conversationId === conversationIdFor(a, b);
}

export const mockMessagesAdapter: MessagesAdapter = {
  async listConversations(viewer) {
    await delay();
    const byOther = new Map<string, DirectMessage[]>();
    for (const message of readMessages()) {
      const isSender = sameAddress(message.senderAddress, viewer);
      if (!isSender && !sameAddress(message.recipientAddress, viewer)) continue;
      const other = (isSender ? message.recipientAddress : message.senderAddress).toLowerCase();
      byOther.set(other, [...(byOther.get(other) ?? []), message]);
    }

    const conversations: Conversation[] = [];
    for (const [other, messages] of byOther) {
      const sorted = [...messages].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      const last = sorted[sorted.length - 1] ?? null;
      conversations.push({
        id: conversationIdFor(viewer, other),
        otherAddress: last ? (sameAddress(last.senderAddress, viewer) ? last.recipientAddress : last.senderAddress) : other,
        sharedCircleIds: getSharedCircleIds(viewer, other, MEMBERSHIPS),
        lastMessage: last,
        unreadCount: countUnread(sorted, viewer),
        updatedAt: last?.createdAt ?? new Date(0).toISOString(),
      });
    }
    return conversations.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  async getMessages(viewer, other) {
    await delay();
    return readMessages()
      .filter((m) => isBetween(m, viewer, other))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  },

  async sendMessage(viewer, other, body) {
    await delay();
    // In this single-wallet demo only the viewer's own block list is known;
    // the backend checks both sides.
    assertCanDirectMessage(viewer, other, MEMBERSHIPS, blockedAddresses());
    const text = validateMessageBody(body);
    const message: DirectMessage = {
      id: `dm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      conversationId: conversationIdFor(viewer, other),
      senderAddress: viewer,
      recipientAddress: other,
      body: text,
      createdAt: new Date().toISOString(),
    };
    writeMessages([...readMessages(), message]);
    return message;
  },

  async markConversationRead(viewer, other) {
    const now = new Date().toISOString();
    let changed = false;
    const messages = readMessages().map((m) => {
      if (isBetween(m, viewer, other) && sameAddress(m.recipientAddress, viewer) && !m.readAt) {
        changed = true;
        return { ...m, readAt: now };
      }
      return m;
    });
    if (changed) writeMessages(messages);
  },

  async checkCanMessage(viewer, other) {
    await delay();
    return { sharedCircleIds: assertCanDirectMessage(viewer, other, MEMBERSHIPS, blockedAddresses()) };
  },
};

// ---------------------------------------------------------------------------
// HTTP adapter
// ---------------------------------------------------------------------------

async function request<T>(baseUrl: string, path: string, init?: RequestInit): Promise<T> {
  const token = getAuthToken();
  const headers = new Headers(init?.headers);
  headers.set("Accept", "application/json");
  if (init?.body) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const res = await fetch(`${baseUrl.replace(/\/$/, "")}${path}`, { ...init, headers, cache: "no-store" });
  if (!res.ok) {
    if (res.status === 401 && token) notifyAuthRequired();
    let message = `API error ${res.status} for ${path}`;
    try {
      const data = (await res.json()) as { message?: string };
      if (data?.message) message = data.message;
    } catch {
      // keep the generic message
    }
    throw new Error(message);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/**
 * The backend identifies the viewer from the bearer token; `viewer` is kept
 * in the signature so both adapters are interchangeable.
 */
export function createHttpMessagesAdapter(baseUrl: string): MessagesAdapter {
  const other = (address: string) => encodeURIComponent(address);
  return {
    listConversations() {
      return request<Conversation[]>(baseUrl, "/api/messages/conversations");
    },
    getMessages(_viewer, address) {
      return request<DirectMessage[]>(baseUrl, `/api/messages/conversations/${other(address)}`);
    },
    sendMessage(_viewer, address, body) {
      return request<DirectMessage>(baseUrl, `/api/messages/conversations/${other(address)}`, {
        method: "POST",
        body: JSON.stringify({ body }),
      });
    },
    async markConversationRead(_viewer, address) {
      await request<void>(baseUrl, `/api/messages/conversations/${other(address)}/read`, { method: "POST" });
    },
    checkCanMessage(_viewer, address) {
      return request<{ sharedCircleIds: string[] }>(baseUrl, `/api/messages/eligibility/${other(address)}`);
    },
  };
}

function resolveMessagesAdapter(): MessagesAdapter {
  return publicEnv.apiAdapter === "http" && publicEnv.apiUrl
    ? createHttpMessagesAdapter(publicEnv.apiUrl)
    : mockMessagesAdapter;
}

export const messagesApi: MessagesAdapter = resolveMessagesAdapter();

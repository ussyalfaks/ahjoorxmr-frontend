"use client";

import { Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Ban, MessageSquare, SendHorizonal } from "lucide-react";
import Identicon from "@/components/ui/Identicon";
import RelativeTime from "@/components/ui/RelativeTime";
import { CURRENT_WALLET } from "@/data/circles";
import { useUserSafety } from "@/hooks/useCircleModeration";
import {
  useCanMessage,
  useConversation,
  useConversations,
  useMarkConversationRead,
  useSendDirectMessage,
} from "@/hooks/useDirectMessages";
import { sameAddress } from "@/lib/directMessages";
import { DIRECT_MESSAGE_MAX_LENGTH } from "@/types/message";

function shortAddress(address: string) {
  return address.length <= 14 ? address : `${address.slice(0, 6)}...${address.slice(-4)}`;
}

function ConversationList({ selected, onSelect }: { selected: string | null; onSelect: (address: string) => void }) {
  const { conversations, isLoading, isError } = useConversations(CURRENT_WALLET);

  if (isLoading) {
    return <p className="px-4 py-6 text-sm text-[var(--muted)]">Loading conversations…</p>;
  }
  if (isError) {
    return <p className="px-4 py-6 text-sm text-[var(--muted)]" role="alert">Couldn&apos;t load your messages.</p>;
  }
  if (conversations.length === 0) {
    return (
      <p className="px-4 py-6 text-sm text-[var(--muted)]">
        No conversations yet. Start one from a member&apos;s profile or a circle&apos;s participant list.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-[var(--ov-0a)]" aria-label="Conversations">
      {conversations.map((conversation) => {
        const isActive = selected !== null && sameAddress(selected, conversation.otherAddress);
        return (
          <li key={conversation.id}>
            <button
              type="button"
              onClick={() => onSelect(conversation.otherAddress)}
              aria-current={isActive ? "true" : undefined}
              className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--ov-05)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#4B6B76] ${
                isActive ? "bg-[var(--ov-08)]" : ""
              }`}
            >
              <Identicon address={conversation.otherAddress} size={36} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-sm text-[var(--text)]">{shortAddress(conversation.otherAddress)}</span>
                  {conversation.lastMessage && (
                    <span className="shrink-0 text-[11px] text-[var(--muted)]">
                      <RelativeTime date={conversation.lastMessage.createdAt} />
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className={`truncate text-xs ${conversation.unreadCount > 0 ? "font-semibold text-[var(--text)]" : "text-[var(--muted)]"}`}>
                    {conversation.lastMessage
                      ? `${sameAddress(conversation.lastMessage.senderAddress, CURRENT_WALLET) ? "You: " : ""}${conversation.lastMessage.body}`
                      : "No messages yet"}
                  </span>
                  {conversation.unreadCount > 0 && (
                    <span
                      className="shrink-0 rounded-full bg-[#4B6B76] px-2 py-0.5 text-[10px] font-bold text-white"
                      aria-label={`${conversation.unreadCount} unread`}
                    >
                      {conversation.unreadCount}
                    </span>
                  )}
                </div>
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function ConversationThread({ other }: { other: string }) {
  const { isBlocked } = useUserSafety();
  const blocked = isBlocked(other);
  const eligibility = useCanMessage(CURRENT_WALLET, blocked ? null : other);
  const { messages, isLoading } = useConversation(CURRENT_WALLET, other);
  const sendMessage = useSendDirectMessage(CURRENT_WALLET, other);
  const markRead = useMarkConversationRead(CURRENT_WALLET);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const hasUnread = messages.some((m) => sameAddress(m.recipientAddress, CURRENT_WALLET) && !m.readAt);
  const { mutate: markConversationRead } = markRead;
  useEffect(() => {
    if (hasUnread) markConversationRead(other);
  }, [hasUnread, other, markConversationRead]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  useEffect(() => {
    setDraft("");
    setError(null);
  }, [other]);

  const canSend = !blocked && eligibility.isSuccess;
  const ineligibleReason = blocked
    ? "You've blocked this member. Unblock them in Settings to message them."
    : eligibility.isError
      ? (eligibility.error as Error).message
      : null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!draft.trim() || !canSend) return;
    setError(null);
    try {
      await sendMessage.mutateAsync(draft);
      setDraft("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send your message.");
    }
  }

  return (
    <div className="flex h-full min-h-[420px] flex-col">
      <div className="flex items-center gap-3 border-b border-[var(--ov-0a)] px-4 py-3">
        <Identicon address={other} size={32} />
        <div className="min-w-0">
          <Link
            href={`/dashboard/profile/${encodeURIComponent(other)}`}
            className="block truncate font-mono text-sm font-medium text-[var(--text)] hover:underline"
          >
            {shortAddress(other)}
          </Link>
          {eligibility.data && eligibility.data.sharedCircleIds.length > 0 && (
            <p className="text-[11px] text-[var(--muted)]">
              {eligibility.data.sharedCircleIds.length} shared{" "}
              {eligibility.data.sharedCircleIds.length === 1 ? "circle" : "circles"}
            </p>
          )}
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
        {isLoading ? (
          <p className="text-sm text-[var(--muted)]">Loading messages…</p>
        ) : messages.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">No messages yet. Say hello — only the two of you can see this conversation.</p>
        ) : (
          messages.map((message) => {
            const mine = sameAddress(message.senderAddress, CURRENT_WALLET);
            return (
              <div key={message.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm ${
                    mine ? "bg-[#4B6B76] text-white" : "bg-[var(--ov-0a)] text-[var(--text)]"
                  }`}
                >
                  <p className="whitespace-pre-wrap break-words">{message.body}</p>
                  <p className={`mt-1 text-[10px] ${mine ? "text-white/70" : "text-[var(--muted)]"}`}>
                    <RelativeTime date={message.createdAt} />
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {ineligibleReason ? (
        <p className="flex items-center gap-2 border-t border-[var(--ov-0a)] px-4 py-3 text-sm text-[var(--muted)]" role="status">
          <Ban size={14} aria-hidden="true" />
          {ineligibleReason}
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="border-t border-[var(--ov-0a)] px-4 py-3">
          <div className="flex items-end gap-2">
            <label htmlFor="dm-composer" className="sr-only">
              Message {shortAddress(other)}
            </label>
            <textarea
              id="dm-composer"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              maxLength={DIRECT_MESSAGE_MAX_LENGTH}
              rows={2}
              disabled={!canSend || sendMessage.isPending}
              placeholder="Write a private message…"
              className="min-h-[44px] flex-1 resize-none rounded-xl border border-[var(--ov-10)] bg-[var(--modal)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[#4B6B76] focus:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!canSend || !draft.trim() || sendMessage.isPending}
              className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#4B6B76] px-4 text-sm font-medium text-white hover:bg-[#3D5A64] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76]"
            >
              <SendHorizonal size={15} aria-hidden="true" />
              Send
            </button>
          </div>
          {error && (
            <p className="mt-2 text-xs text-[#FF5B5B]" role="alert">
              {error}
            </p>
          )}
        </form>
      )}
    </div>
  );
}

function MessagesInbox() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const selected = searchParams.get("to");

  const select = (address: string | null) => {
    router.replace(address ? `/dashboard/messages?to=${encodeURIComponent(address)}` : "/dashboard/messages");
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-20 md:pb-0">
      <div className="flex items-center gap-2">
        <MessageSquare size={20} className="text-[#4B6B76]" aria-hidden="true" />
        <h1 className="text-2xl font-bold font-sora text-[var(--text)]">Messages</h1>
      </div>
      <p className="text-sm text-[var(--muted)]">
        Private conversations with members you share a circle with — for things like seat swaps that don&apos;t belong in the
        public discussion.
      </p>

      <div className="grid overflow-hidden rounded-2xl border border-[var(--ov-10)] bg-[var(--content)] md:grid-cols-[300px_1fr]">
        <aside className={`border-[var(--ov-0a)] md:border-e ${selected ? "hidden md:block" : "block"}`}>
          <ConversationList selected={selected} onSelect={select} />
        </aside>
        <section className={selected ? "block" : "hidden md:block"} aria-label="Conversation">
          {selected ? (
            <>
              <button
                type="button"
                onClick={() => select(null)}
                className="m-3 inline-flex items-center gap-1 text-xs text-[var(--muted)] hover:text-[var(--text)] md:hidden"
              >
                <ArrowLeft size={14} aria-hidden="true" />
                All conversations
              </button>
              <ConversationThread other={selected} />
            </>
          ) : (
            <div className="flex h-full min-h-[420px] items-center justify-center px-6 text-center text-sm text-[var(--muted)]">
              Select a conversation to read it.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default function MessagesPage() {
  return (
    <Suspense fallback={null}>
      <MessagesInbox />
    </Suspense>
  );
}

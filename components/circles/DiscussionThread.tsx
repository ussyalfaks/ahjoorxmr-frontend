"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Ban,
  ChevronDown,
  ChevronUp,
  CornerDownRight,
  Flag,
  MessageSquare,
  Pencil,
  Pin,
  PinOff,
  Reply,
  SendHorizonal,
  Trash2,
  X,
} from "lucide-react";
import {
  type Comment,
  type ModerationEvent,
  COMMENT_MAX_LENGTH,
  MAX_PINNED_COMMENTS,
} from "@/types/discussion";
import { useCircleModeration } from "@/hooks/useCircleModeration";
import RelativeTime from "@/components/ui/RelativeTime";
import { SearchInput } from "@/components/ui/SearchInput";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { ModerationMenu, RemovedMessagePlaceholder } from "./ModerationMenu";
import MessageContent from "./MessageContent";

function truncateAddress(address: string): string {
  return address.length <= 12 ? address : `${address.slice(0, 6)}...${address.slice(-4)}`;
}

function Avatar({ address, small = false }: { address: string; small?: boolean }) {
  let hash = 0;
  for (let index = 0; index < address.length; index++) {
    hash = address.charCodeAt(index) + ((hash << 5) - hash);
  }
  const hue = Math.abs(hash) % 360;
  return (
    <div
      aria-hidden="true"
      className={`${small ? "h-6 w-6 text-[9px]" : "h-8 w-8 text-[11px]"} shrink-0 rounded-full flex items-center justify-center font-bold text-white`}
      style={{ backgroundColor: `hsl(${hue}, 55%, 48%)` }}
    >
      {address.slice(2, 4).toUpperCase()}
    </div>
  );
}

interface DiscussionThreadProps {
  comments: Comment[];
  currentAddress: string;
  circleId: string;
  organizerAddress: string;
  canModerate?: boolean;
  canPin?: boolean;
  disabled?: boolean;
  onReply?: (body: string, parentId: string) => Promise<void> | void;
  onEditComment?: (commentId: string, body: string) => Promise<void> | void;
  onPin?: (commentId: string) => Promise<void> | void;
  onUnpin?: (commentId: string) => Promise<void> | void;
  onDeleteComment?: (commentId: string) => Promise<void> | void;
  onModerationAction?: (action: ModerationEvent) => void;
}

const EDIT_WINDOW_MS = 15 * 60 * 1000;

function canEditComment(comment: Comment, currentAddress: string): boolean {
  if (comment.author.toLowerCase() !== currentAddress.toLowerCase()) return false;
  if (comment.isDeleted || comment.isRemoved) return false;
  return Date.now() - new Date(comment.createdAt).getTime() <= EDIT_WINDOW_MS;
}

interface ReplyComposerProps {
  parent: Comment;
  disabled: boolean;
  onSubmit: (body: string, parentId: string) => Promise<void> | void;
  onCancel: () => void;
}

interface EditComposerProps {
  comment: Comment;
  disabled: boolean;
  onSubmit: (commentId: string, body: string) => Promise<void> | void;
  onCancel: () => void;
}

function EditComposer({ comment, disabled, onSubmit, onCancel }: EditComposerProps) {
  const [body, setBody] = useState(comment.body);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const remaining = COMMENT_MAX_LENGTH - body.trim().length;
  const canSubmit = body.trim().length > 0 && remaining >= 0 && !busy && !disabled && body.trim() !== comment.body;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit(comment.id, body.trim());
      onCancel();
    } catch {
      setError("Failed to save edit. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-3 rounded-xl border border-[#4B6B76]/40 bg-[var(--content)] p-3" aria-label="Edit message">
      <div className="flex items-center justify-between pb-2 text-xs text-[var(--muted)]">
        <span className="inline-flex items-center gap-1.5"><Pencil size={13} />Editing message</span>
        <button type="button" onClick={onCancel} aria-label="Cancel edit" className="p-0.5"><X size={14} /></button>
      </div>
      <textarea
        rows={3}
        autoFocus
        value={body}
        disabled={disabled || busy}
        onChange={(event) => { setBody(event.target.value); setError(null); }}
        onKeyDown={(event) => {
          if ((event.ctrlKey || event.metaKey) && event.key === "Enter") submit(event as unknown as React.FormEvent);
          if (event.key === "Escape") onCancel();
        }}
        className="w-full resize-none rounded-lg border border-[var(--ov-0f)] bg-[var(--ov-05)] p-2.5 text-sm text-[var(--text)]"
      />
      <div className="flex items-center justify-between pt-2">
        <span className={`text-[11px] ${remaining < 0 ? "text-[#FF5B5B]" : "text-[var(--faint)]"}`}>{remaining} remaining</span>
        <button type="submit" disabled={!canSubmit} className="inline-flex items-center gap-1 rounded-lg bg-[#4B6B76] px-3 py-1 text-xs font-semibold text-white disabled:opacity-40">
          <SendHorizonal size={12} />{busy ? "Saving..." : "Save"}
        </button>
      </div>
      {error && <p role="alert" className="mt-1 text-xs text-[#FF5B5B]">{error}</p>}
    </form>
  );
}

function ReplyComposer({ parent, disabled, onSubmit, onCancel }: ReplyComposerProps) {
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const parentLabel = parent.displayName ?? truncateAddress(parent.author);
  const remaining = COMMENT_MAX_LENGTH - body.trim().length;
  const canSubmit = body.trim().length > 0 && remaining >= 0 && !busy && !disabled;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit(body.trim(), parent.id);
      setBody("");
      onCancel();
    } catch {
      setError("Failed to send reply. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-3 rounded-xl border border-[#4B6B76]/40 bg-[var(--content)] p-3" aria-label={`Reply to ${parentLabel}`}>
      <div className="flex items-center justify-between pb-2 text-xs text-[var(--muted)]">
        <span className="inline-flex items-center gap-1.5"><CornerDownRight size={13} />Replying to <b>@{parentLabel}</b></span>
        <button type="button" onClick={onCancel} aria-label="Cancel reply" className="p-0.5"><X size={14} /></button>
      </div>
      <textarea
        rows={2}
        autoFocus
        value={body}
        disabled={disabled || busy}
        onChange={(event) => { setBody(event.target.value); setError(null); }}
        onKeyDown={(event) => {
          if ((event.ctrlKey || event.metaKey) && event.key === "Enter") submit(event as unknown as React.FormEvent);
          if (event.key === "Escape") onCancel();
        }}
        placeholder={`Write your reply to ${parentLabel}...`}
        className="w-full resize-none rounded-lg border border-[var(--ov-0f)] bg-[var(--ov-05)] p-2.5 text-sm text-[var(--text)]"
      />
      <div className="flex items-center justify-between pt-2">
        <span className={`text-[11px] ${remaining < 0 ? "text-[#FF5B5B]" : "text-[var(--faint)]"}`}>{remaining} remaining</span>
        <button type="submit" disabled={!canSubmit} className="inline-flex items-center gap-1 rounded-lg bg-[#4B6B76] px-3 py-1 text-xs font-semibold text-white disabled:opacity-40">
          <SendHorizonal size={12} />{busy ? "Sending..." : "Reply"}
        </button>
      </div>
      {error && <p role="alert" className="mt-1 text-xs text-[#FF5B5B]">{error}</p>}
    </form>
  );
}

interface CommentRowProps {
  comment: Comment;
  currentAddress: string;
  canModerate: boolean;
  canPin: boolean;
  pinnedCount: number;
  disabled: boolean;
  isReply?: boolean;
  onStartReply?: (comment: Comment) => void;
  onStartEdit?: (comment: Comment) => void;
  onPin?: (commentId: string) => void;
  onUnpin?: (commentId: string) => void;
  onDelete?: (commentId: string) => void;
  isOrganizer: boolean;
  isMuted: boolean;
  onRemoveMessage: (id: string, author: string, reason?: string) => void;
  onMuteParticipant: (address: string, reason?: string) => void;
  onBlockUser?: (address: string, alias?: string) => void;
  onReportUser?: (comment: Comment) => void;
}

function CommentRow({
  comment,
  currentAddress,
  canModerate,
  canPin,
  pinnedCount,
  disabled,
  isReply,
  onStartReply,
  onStartEdit,
  onPin,
  onUnpin,
  onDelete,
  isOrganizer,
  isMuted,
  onRemoveMessage,
  onMuteParticipant,
  onBlockUser,
  onReportUser,
}: CommentRowProps) {
  const own = comment.author.toLowerCase() === currentAddress.toLowerCase();
  const label = comment.displayName ?? truncateAddress(comment.author);
  if (comment.isRemoved) {
    return (
      <div className="flex gap-3">
        <Avatar address="0x0000000000000000000000000000000000000000" small={isReply} />
        <div className="min-w-0 flex-1"><RemovedMessagePlaceholder removedBy={comment.removedBy} /></div>
      </div>
    );
  }
  if (comment.isDeleted && comment.deletedByAuthor) {
    return (
      <div className="flex gap-3">
        <Avatar address="0x0000000000000000000000000000000000000000" small={isReply} />
        <div className="min-w-0 flex-1 rounded-lg border border-dashed border-[var(--border)] bg-[var(--ov-05)] px-4 py-2">
          <p className="text-xs italic text-[var(--faint)]">Message deleted</p>
        </div>
      </div>
    );
  }

  const editable = canEditComment(comment, currentAddress);

  return (
    <div id={`comment-${comment.id}`} className={`group relative flex gap-3 rounded-xl p-2 -mx-2 ${comment.isPinned ? "border border-amber-500/20 bg-amber-500/[0.04]" : ""}`}>
      <Avatar address={comment.author} small={isReply} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-sm font-semibold text-[var(--text)] font-mono">{label}</span>
          {own && <span className="rounded-full bg-[#4B6B7620] px-2 py-0.5 text-[10px] text-[#4B6B76]">you</span>}
          {comment.isPinned && <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-600"><Pin size={10} />Pinned</span>}
          <span className="ml-auto shrink-0 inline-flex items-center gap-1.5 text-xs text-[var(--faint)]">
            {comment.editedAt && <span className="italic">(edited)</span>}
            <RelativeTime date={comment.createdAt} />
          </span>
        </div>
        {comment.body && <MessageContent body={comment.body} />}
        {comment.attachments && comment.attachments.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {comment.attachments.map((att) => (
              <button
                key={att.id}
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent("discussion-image-open", { detail: att }))}
                className="block overflow-hidden rounded-lg border border-[var(--ov-0f)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76]"
                aria-label={`Open image ${att.alt || att.name}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={att.url} alt={att.alt} className="h-24 w-24 object-cover sm:h-28 sm:w-28" loading="lazy" />
              </button>
            ))}
          </div>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[var(--faint)]">
          {onStartReply && !disabled && !comment.isDeleted && (
            <button type="button" onClick={() => onStartReply(comment)} className="inline-flex items-center gap-1 font-medium hover:text-[var(--text)]"><Reply size={13} />Reply</button>
          )}
          {own && editable && onStartEdit && !disabled && (
            <button type="button" onClick={() => onStartEdit(comment)} className="inline-flex items-center gap-1 font-medium hover:text-[var(--text)]"><Pencil size={12} />Edit</button>
          )}
          {canPin && (
            comment.isPinned ? (
              <button type="button" onClick={() => onUnpin?.(comment.id)} className="inline-flex items-center gap-1 font-medium text-amber-600"><PinOff size={13} />Unpin</button>
            ) : (
              <button type="button" onClick={() => onPin?.(comment.id)} disabled={pinnedCount >= MAX_PINNED_COMMENTS} className="inline-flex items-center gap-1 font-medium disabled:opacity-40"><Pin size={13} />Pin</button>
            )
          )}
          {own && onDelete && !comment.isDeleted && (
            <button type="button" onClick={() => onDelete(comment.id)} className="ml-auto inline-flex items-center gap-1 font-medium hover:text-[#FF5B5B]"><Trash2 size={12} />Delete</button>
          )}
          {!own && onReportUser && (
            <button
              type="button"
              onClick={() => onReportUser(comment)}
              className="inline-flex items-center gap-1 font-medium hover:text-amber-500"
            >
              <Flag size={12} aria-hidden="true" />Report
            </button>
          )}
          {!own && onBlockUser && (
            <button
              type="button"
              onClick={() => onBlockUser(comment.author, comment.displayName)}
              className="inline-flex items-center gap-1 font-medium hover:text-[#FF5B5B]"
            >
              <Ban size={12} aria-hidden="true" />Block
            </button>
          )}
          {isOrganizer && !own && (
            <ModerationMenu
              isOrganizer={isOrganizer}
              isMuted={isMuted}
              messageId={comment.id}
              authorAddress={comment.author}
              onRemoveMessage={onRemoveMessage}
              onMuteParticipant={onMuteParticipant}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function PinnedMessages({ comments, canPin, onUnpin }: { comments: Comment[]; canPin: boolean; onUnpin?: (id: string) => void }) {
  if (comments.length === 0) return null;
  function jump(id: string) {
    const element = document.getElementById(`comment-${id}`);
    element?.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  return (
    <section className="rounded-2xl border border-amber-500/25 bg-amber-500/[0.06] p-4" aria-label="Pinned messages">
      <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase text-amber-700"><Pin size={13} />Pinned Messages <span>{comments.length}/{MAX_PINNED_COMMENTS}</span></div>
      <div className="space-y-2">
        {comments.map((comment) => (
          <div key={comment.id} className="flex items-center justify-between gap-3 rounded-xl border border-[var(--ov-0a)] bg-[var(--content)] p-3">
            <p className="line-clamp-2 text-xs text-[var(--text)]">{comment.body}</p>
            <div className="flex shrink-0 gap-2">
              <button type="button" onClick={() => jump(comment.id)} className="rounded-lg bg-[var(--ov-0a)] px-2 py-1 text-[11px]">Jump to</button>
              {canPin && <button type="button" onClick={() => onUnpin?.(comment.id)} className="text-[11px] text-amber-600">Unpin</button>}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function DiscussionThread({
  comments,
  currentAddress,
  circleId,
  organizerAddress,
  canModerate = false,
  canPin = false,
  disabled = false,
  onReply,
  onEditComment,
  onPin,
  onUnpin,
  onDeleteComment,
  onModerationAction,
}: DiscussionThreadProps) {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 250);
  const [activeReply, setActiveReply] = useState<Comment | null>(null);
  const [activeEdit, setActiveEdit] = useState<Comment | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [lightbox, setLightbox] = useState<import("@/types/discussion").CommentAttachment | null>(null);
  const moderation = useCircleModeration({ circleId, organizerAddress, onModerationAction });

  useEffect(() => {
    function onOpen(e: Event) {
      const detail = (e as CustomEvent<import("@/types/discussion").CommentAttachment>).detail;
      if (detail?.url) setLightbox(detail);
    }
    window.addEventListener("discussion-image-open", onOpen as EventListener);
    return () => window.removeEventListener("discussion-image-open", onOpen as EventListener);
  }, []);

  useEffect(() => {
    if (!lightbox) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setLightbox(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox]);


  const { roots, replies, pinned } = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase();
    const matches = (comment: Comment) =>
      !query ||
      comment.body.toLowerCase().includes(query) ||
      (comment.displayName ?? "").toLowerCase().includes(query) ||
      comment.author.toLowerCase().includes(query);
    // Keep author-deleted messages visible as placeholders; hide other hard-deleted items.
    const visible = comments.filter((comment) => (!comment.isDeleted || comment.deletedByAuthor) && matches(comment));
    const map = new Map(visible.map((comment) => [comment.id, comment]));
    const roots: Comment[] = [];
    const replies = new Map<string, Comment[]>();
    const pinned = visible.filter((comment) => comment.isPinned).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    visible.forEach((comment) => {
      if (!comment.parentId || !map.has(comment.parentId)) {
        roots.push(comment);
      } else {
        const list = replies.get(comment.parentId) ?? [];
        list.push(comment);
        replies.set(comment.parentId, list);
      }
    });
    roots.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    replies.forEach((list) => list.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()));
    return { roots, replies, pinned: pinned.slice(0, MAX_PINNED_COMMENTS) };
  }, [comments, debouncedSearch, moderation]);

  function toggle(threadId: string) {
    setCollapsed((current) => {
      const next = new Set(current);
      next.has(threadId) ? next.delete(threadId) : next.add(threadId);
      return next;
    });
  }

  return (
    <div className="space-y-6" aria-label="Discussion thread">
      <SearchInput value={search} onChange={setSearch} placeholder="Search discussion..." />
      {reportSubmitted && (
        <div
          role="status"
          className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-500"
        >
          Report submitted to the circle organizer.
        </div>
      )}
      <PinnedMessages comments={pinned} canPin={canPin} onUnpin={onUnpin} />
      {roots.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--ov-1a)] bg-[var(--ov-05)] px-6 py-12 text-center">
          <MessageSquare size={24} className="mx-auto mb-3 text-[var(--faint)]" />
          <p className="text-sm font-medium text-[var(--muted)]">No messages found</p>
        </div>
      ) : (
        <ul className="space-y-6 list-none p-0">
          {roots.map((root) => {
            const threadReplies = replies.get(root.id) ?? [];
            const isCollapsed = collapsed.has(root.id);
            return (
              <li key={root.id} className="border-b border-[var(--ov-0a)] pb-6 last:border-b-0">
                {activeEdit?.id === root.id && onEditComment ? (
                  <EditComposer comment={root} disabled={disabled} onSubmit={onEditComment} onCancel={() => setActiveEdit(null)} />
                ) : (
                  <CommentRow
                    comment={root}
                    currentAddress={currentAddress}
                    canModerate={canModerate}
                    canPin={canPin}
                    pinnedCount={pinned.length}
                    disabled={disabled}
                    onStartReply={onReply && !disabled ? (c) => { setActiveEdit(null); setActiveReply(c); } : undefined}
                    onStartEdit={onEditComment && !disabled ? (c) => { setActiveReply(null); setActiveEdit(c); } : undefined}
                    onPin={onPin}
                    onUnpin={onUnpin}
                    onDelete={onDeleteComment}
                    isOrganizer={moderation.isOrganizer(root.author)}
                    isMuted={moderation.isMuted(root.author)}
                    onRemoveMessage={(id, author, reason) => moderation.removeMessage(id, author, reason)}
                    onMuteParticipant={(address, reason) => moderation.muteParticipant(address, reason)}
                  />
                )}
                {threadReplies.length > 0 && (
                  <div className="ml-6 mt-2 sm:ml-11">
                    <button type="button" onClick={() => toggle(root.id)} className="inline-flex items-center gap-1 text-xs font-medium text-[#4B6B76]">
                      {isCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                      {isCollapsed ? `Show ${threadReplies.length} replies` : `Hide ${threadReplies.length} replies`}
                    </button>
                    {!isCollapsed && (
                      <div id={`replies-${root.id}`} className="mt-3 space-y-3 border-l border-[var(--ov-0f)] pl-4">
                        {threadReplies.map((reply) => (
                          activeEdit?.id === reply.id && onEditComment ? (
                            <EditComposer key={reply.id} comment={reply} disabled={disabled} onSubmit={onEditComment} onCancel={() => setActiveEdit(null)} />
                          ) : (
                            <CommentRow
                              key={reply.id}
                              comment={reply}
                              currentAddress={currentAddress}
                              canModerate={canModerate}
                              canPin={canPin}
                              pinnedCount={pinned.length}
                              disabled={disabled}
                              isReply
                              onStartReply={onReply && !disabled ? (c) => { setActiveEdit(null); setActiveReply(c); } : undefined}
                              onStartEdit={onEditComment && !disabled ? (c) => { setActiveReply(null); setActiveEdit(c); } : undefined}
                              onPin={onPin}
                              onUnpin={onUnpin}
                              onDelete={onDeleteComment}
                              isOrganizer={moderation.isOrganizer(reply.author)}
                              isMuted={moderation.isMuted(reply.author)}
                              onRemoveMessage={(id, author, reason) => moderation.removeMessage(id, author, reason)}
                              onMuteParticipant={(address, reason) => moderation.muteParticipant(address, reason)}
                            />
                          )
                        ))}
                      </div>
                    )}
                  </div>
                )}
                {activeReply?.id === root.id && onReply && (
                  <ReplyComposer parent={root} disabled={disabled} onSubmit={onReply} onCancel={() => setActiveReply(null)} />
                )}
              </li>
            );
          })}
        </ul>
      )}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.alt || "Image preview"}
          onClick={() => setLightbox(null)}
        >
          <div className="relative max-h-full max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightbox(null)}
              className="absolute -top-3 -right-3 rounded-full bg-white p-1.5 text-black shadow"
              aria-label="Close image"
            >
              <X size={16} />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={lightbox.url} alt={lightbox.alt} className="max-h-[80vh] w-auto max-w-full rounded-lg object-contain" />
            {lightbox.alt && <p className="mt-2 text-center text-sm text-white/80">{lightbox.alt}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useRef, useState } from "react";
import { CircleHelp, ImagePlus, SendHorizonal, X } from "lucide-react";
import { COMMENT_MAX_LENGTH, type CommentAttachment } from "@/types/discussion";

interface CommentComposerProps {
  /** Called with the trimmed body text when the user submits. */
  onSubmit: (body: string, attachments?: CommentAttachment[]) => Promise<void> | void;
  /** Disable the entire form (e.g. user is not a circle member). */
  disabled?: boolean;
  /** Show when user is muted */
  isMuted?: boolean;
  placeholder?: string;
}

const MAX_IMAGES = 3;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"];

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

export default function CommentComposer({
  onSubmit,
  disabled = false,
  isMuted = false,
  placeholder = "Write a message…",
}: CommentComposerProps) {
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<CommentAttachment[]>([]);
  const [showHelp, setShowHelp] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const trimmed = body.trim();
  const remaining = COMMENT_MAX_LENGTH - trimmed.length;
  const isOverLimit = remaining < 0;
  const isEmpty = trimmed.length === 0 && attachments.length === 0;
  const missingAlt = attachments.some((a) => !a.alt.trim());
  const canSubmit = !isEmpty && !isOverLimit && !busy && !disabled && !missingAlt;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (trimmed.length === 0 && attachments.length === 0) {
      setError("Add a message or an image.");
      textareaRef.current?.focus();
      return;
    }
    if (isOverLimit) {
      setError(`Message must be ${COMMENT_MAX_LENGTH} characters or fewer.`);
      textareaRef.current?.focus();
      return;
    }
    if (missingAlt) {
      setError("Please add alt text for each image.");
      return;
    }

    setBusy(true);
    try {
      await onSubmit(trimmed, attachments);
      setBody("");
      setAttachments([]);
    } catch {
      setError("Failed to post message. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      handleSubmit(e as unknown as React.FormEvent);
    }
  }

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);
    const remainingSlots = MAX_IMAGES - attachments.length;
    const selected = Array.from(files).slice(0, remainingSlots);
    if (files.length > remainingSlots) {
      setError(`You can attach up to ${MAX_IMAGES} images per message.`);
    }

    const next: CommentAttachment[] = [];
    for (const file of selected) {
      if (!ACCEPTED_TYPES.includes(file.type)) {
        setError("Only JPG, PNG, GIF, or WebP images are supported.");
        continue;
      }
      if (file.size > MAX_IMAGE_SIZE) {
        setError("Each image must be 5 MB or smaller.");
        continue;
      }
      try {
        const url = await readFileAsDataUrl(file);
        next.push({
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          url,
          name: file.name,
          alt: "",
          size: file.size,
          type: file.type,
        });
      } catch {
        setError("Could not read one of the selected images.");
      }
    }
    if (next.length > 0) setAttachments((prev) => [...prev, ...next].slice(0, MAX_IMAGES));
    if (fileRef.current) fileRef.current.value = "";
  }

  function updateAlt(id: string, alt: string) {
    setAttachments((prev) => prev.map((a) => (a.id === id ? { ...a, alt } : a)));
  }

  function removeAttachment(id: string) {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  }

  return (
    <form onSubmit={handleSubmit} noValidate aria-label="Post a comment">
      <div
        className={`rounded-2xl border transition-colors ${
          error
            ? "border-[#FF5B5B55]"
            : "border-[var(--ov-0f)] focus-within:border-[#4B6B76]"
        } bg-[var(--content)]`}
      >
        <textarea
          ref={textareaRef}
          id="comment-body"
          rows={3}
          value={body}
          onChange={(e) => {
            setBody(e.target.value);
            if (error) setError(null);
          }}
          onKeyDown={handleKeyDown}
          disabled={disabled || busy || isMuted}
          placeholder={disabled ? "Only circle members can post." : isMuted ? "You have been muted by the organizer." : placeholder}
          aria-label="Comment body"
          aria-describedby={error ? "composer-error" : "composer-hint"}
          maxLength={COMMENT_MAX_LENGTH + 50}
          className="w-full resize-none rounded-t-2xl bg-transparent px-4 pt-4 pb-2 text-sm text-[var(--text)] placeholder:text-[var(--faint)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
        />

        {attachments.length > 0 && (
          <div className="px-4 pb-2 space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {attachments.map((att) => (
                <div key={att.id} className="rounded-lg border border-[var(--ov-0f)] bg-[var(--ov-05)] p-2">
                  <div className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={att.url} alt={att.alt || "Attachment preview"} className="h-24 w-full rounded object-cover" />
                    <button
                      type="button"
                      onClick={() => removeAttachment(att.id)}
                      className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
                      aria-label={`Remove ${att.name}`}
                    >
                      <X size={12} />
                    </button>
                  </div>
                  <label className="mt-2 block">
                    <span className="sr-only">Alt text for {att.name}</span>
                    <input
                      type="text"
                      value={att.alt}
                      onChange={(e) => updateAlt(att.id, e.target.value)}
                      placeholder="Alt text (required)"
                      className="w-full rounded border border-[var(--ov-0f)] bg-transparent px-2 py-1 text-[11px] text-[var(--text)] placeholder:text-[var(--faint)]"
                      maxLength={120}
                    />
                  </label>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-[var(--faint)]">Add alt text so images are accessible.</p>
          </div>
        )}

        <div className="flex items-center justify-between px-4 pb-3 pt-1 gap-3">
          <div className="flex items-center gap-3">
            <span
              id="composer-hint"
              className={`text-xs tabular-nums ${
                isOverLimit
                  ? "text-[#FF5B5B]"
                  : remaining <= 50
                  ? "text-amber-500 dark:text-amber-400"
                  : "text-[var(--faint)]"
              }`}
              aria-live="polite"
            >
              {remaining < COMMENT_MAX_LENGTH
                ? `${remaining} remaining`
                : `${COMMENT_MAX_LENGTH} max`}
            </span>
            <input
              ref={fileRef}
              type="file"
              accept={ACCEPTED_TYPES.join(",")}
              multiple
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
              disabled={disabled || busy || isMuted || attachments.length >= MAX_IMAGES}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={disabled || busy || isMuted || attachments.length >= MAX_IMAGES}
              className="inline-flex items-center gap-1 text-xs text-[var(--muted)] hover:text-[var(--text)] disabled:opacity-40"
              aria-label="Attach images"
              title="Attach images (max 3)"
            >
              <ImagePlus size={15} />
              <span className="hidden sm:inline">Image</span>
              <span className="text-[10px] text-[var(--faint)]">{attachments.length}/{MAX_IMAGES}</span>
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowHelp((v) => !v)}
                className="inline-flex items-center gap-1 text-xs text-[var(--muted)] hover:text-[var(--text)]"
                aria-label="Formatting help"
                aria-expanded={showHelp}
                title="Formatting help"
              >
                <CircleHelp size={15} />
                <span className="hidden sm:inline">Format</span>
              </button>
              {showHelp && (
                <div className="absolute left-0 top-7 z-20 w-64 rounded-lg border border-[var(--ov-0f)] bg-[var(--content)] p-3 text-[11px] text-[var(--muted)] shadow-lg">
                  <p className="mb-1 font-semibold text-[var(--text)]">Formatting</p>
                  <p><code>**bold**</code> · <code>*italic*</code></p>
                  <p><code>`code`</code> · <code>[link](url)</code></p>
                  <p><code>- item</code> or <code>1. item</code> for lists</p>
                </div>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={!canSubmit || isMuted}
            className="inline-flex items-center gap-2 rounded-lg bg-[#4B6B76] px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-[#3D5A64] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <SendHorizonal size={14} aria-hidden="true" />
            {isMuted ? "Muted" : busy ? "Posting…" : "Post"}
          </button>
        </div>
      </div>

      {error && (
        <p
          id="composer-error"
          role="alert"
          className="mt-2 text-xs text-[#FF5B5B]"
        >
          {error}
        </p>
      )}

      <p className="mt-1.5 text-[11px] text-[var(--faint)]">
        Tip: press{" "}
        <kbd className="rounded border border-[var(--ov-0f)] bg-[var(--ov-05)] px-1 py-0.5 font-mono text-[10px]">
          Ctrl
        </kbd>{" "}
        +{" "}
        <kbd className="rounded border border-[var(--ov-0f)] bg-[var(--ov-05)] px-1 py-0.5 font-mono text-[10px]">
          Enter
        </kbd>{" "}
        to post
      </p>
    </form>
  );
}

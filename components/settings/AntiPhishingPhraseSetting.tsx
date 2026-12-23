"use client";

import { useState } from "react";
import { CheckCircle2, Fingerprint, Trash2 } from "lucide-react";
import { useAntiPhishingPhrase } from "@/hooks/useAntiPhishingPhrase";
import {
  ANTI_PHISHING_MAX_LENGTH,
  clearAntiPhishingPhrase,
  saveAntiPhishingPhrase,
  validateAntiPhishingPhrase,
} from "@/lib/antiPhishing";

export default function AntiPhishingPhraseSetting() {
  const phrase = useAntiPhishingPhrase();
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const showForm = editing || !phrase;

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validationError = validateAntiPhishingPhrase(draft);
    if (validationError) {
      setError(validationError);
      setSuccess(null);
      return;
    }
    saveAntiPhishingPhrase(draft);
    setSuccess(phrase ? "Anti-phishing phrase updated." : "Anti-phishing phrase saved.");
    setError(null);
    setDraft("");
    setEditing(false);
  }

  function handleRemove() {
    clearAntiPhishingPhrase();
    setSuccess("Anti-phishing phrase removed.");
    setError(null);
    setDraft("");
    setEditing(false);
  }

  return (
    <section
      aria-labelledby="anti-phishing-heading"
      className="p-6 rounded-2xl bg-[var(--content)] border border-[var(--ov-10)] space-y-4"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-[#4B6B76]/15 p-2.5 text-[#4B6B76]">
            <Fingerprint size={18} aria-hidden="true" />
          </div>
          <div>
            <h2 id="anti-phishing-heading" className="text-base font-bold font-sora text-[var(--text)]">
              Anti-phishing phrase
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
              Choose a personal phrase that only you know. We show it at the top of every email we send
              you and in the app header menu.
            </p>
          </div>
        </div>
        {phrase && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-1 text-[10px] font-semibold text-emerald-500">
            <CheckCircle2 size={12} aria-hidden="true" /> Active
          </span>
        )}
      </div>

      <div className="rounded-xl border border-[var(--ov-10)] bg-[var(--ov-05)] p-4 text-xs leading-relaxed text-[var(--muted)] space-y-1.5">
        <p className="font-semibold text-[var(--text)]">How it works</p>
        <ul className="list-disc ps-4 space-y-1">
          <li>Every genuine Ahjoor email shows your phrase above the message.</li>
          <li>
            If an email claiming to be from Ahjoor has no phrase, or the wrong one, don&apos;t click its links
            or share anything. It is likely a phishing copy.
          </li>
          <li>Never share your phrase with anyone. Ahjoor staff will never ask for it.</li>
          <li>Change it at any time, for example if you think someone else has seen it.</li>
        </ul>
      </div>

      {phrase && !editing && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">Your phrase</p>
            <p className="mt-1 font-mono text-sm font-semibold text-[var(--text)] break-all">{phrase}</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setDraft(phrase);
                setEditing(true);
                setSuccess(null);
              }}
              className="px-4 py-2 rounded-lg border border-[var(--ov-10)] text-sm font-semibold text-[var(--text)] hover:bg-[var(--ov-05)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76]"
            >
              Change phrase
            </button>
            <button
              type="button"
              onClick={handleRemove}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-red-500/40 text-sm font-semibold text-red-500 hover:bg-red-500/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
            >
              <Trash2 size={14} aria-hidden="true" />
              Remove
            </button>
          </div>
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="space-y-2" noValidate>
          <label htmlFor="anti-phishing-phrase" className="block text-xs font-semibold text-[var(--muted)]">
            {phrase ? "New anti-phishing phrase" : "Anti-phishing phrase"}
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              id="anti-phishing-phrase"
              type="text"
              autoComplete="off"
              maxLength={ANTI_PHISHING_MAX_LENGTH}
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value);
                setError(null);
              }}
              placeholder="e.g. purple-otter-42"
              aria-invalid={error ? true : undefined}
              aria-describedby="anti-phishing-hint"
              className="w-full max-w-xs rounded-lg border border-[var(--ov-10)] bg-[var(--modal)] px-3 py-2 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[#4B6B76]"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#4B6B76] text-white text-sm font-semibold hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76] focus-visible:ring-offset-2"
            >
              {phrase ? "Update phrase" : "Save phrase"}
            </button>
            {editing && phrase && (
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setDraft("");
                  setError(null);
                }}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-[var(--muted)] hover:text-[var(--text)]"
              >
                Cancel
              </button>
            )}
          </div>
          <p id="anti-phishing-hint" className="text-[11px] text-[var(--muted)]">
            4–{ANTI_PHISHING_MAX_LENGTH} characters. Pick something memorable that isn&apos;t a password.
          </p>
        </form>
      )}

      {error && (
        <p role="alert" className="text-xs text-red-500">
          {error}
        </p>
      )}
      {success && (
        <p role="status" className="text-xs text-emerald-500">
          {success}
        </p>
      )}
    </section>
  );
}

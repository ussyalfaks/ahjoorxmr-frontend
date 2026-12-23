"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { useAntiPhishingPhrase } from "@/hooks/useAntiPhishingPhrase";

/** Header menu that shows the user's anti-phishing phrase (issue #406). */
export default function AntiPhishingMenu() {
  const phrase = useAntiPhishingPhrase();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const Icon = phrase ? ShieldCheck : ShieldAlert;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="anti-phishing-menu"
        aria-label="Anti-phishing phrase"
        title="Anti-phishing phrase"
        className={`flex items-center justify-center w-9 h-9 rounded-lg bg-[var(--ov-05)] border border-[var(--border)] hover:bg-[var(--ov-0f)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76] ${
          phrase ? "text-emerald-500" : "text-amber-500"
        }`}
      >
        <Icon size={18} aria-hidden="true" />
      </button>

      {open && (
        <div
          id="anti-phishing-menu"
          role="dialog"
          aria-label="Anti-phishing phrase"
          className="absolute end-0 top-11 z-50 w-72 rounded-xl border border-[var(--ov-10)] bg-[var(--modal)] p-4 shadow-xl text-sm"
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            Anti-phishing phrase
          </p>
          {phrase ? (
            <>
              <p className="mt-1 font-mono font-semibold text-[var(--text)] break-all">{phrase}</p>
              <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
                Genuine Ahjoor emails always show this phrase. If one doesn&apos;t, don&apos;t trust it.
              </p>
            </>
          ) : (
            <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
              You haven&apos;t set a phrase yet. Set one so you can tell real Ahjoor emails from phishing copies.
            </p>
          )}
          <Link
            href="/dashboard/settings?tab=security"
            onClick={() => setOpen(false)}
            className="mt-3 inline-block text-xs font-semibold text-[#4B6B76] hover:underline"
          >
            {phrase ? "Change phrase" : "Set a phrase"}
          </Link>
        </div>
      )}
    </div>
  );
}

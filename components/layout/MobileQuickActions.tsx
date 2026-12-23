"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { HandCoins, Plus, QrCode, Send, UserPlus, X, type LucideIcon } from "lucide-react";
import { useFocusTrap } from "@/hooks/useFocusTrap";
import { isValidAddressFormat } from "@/lib/addressBook";

// Clears the fixed MobileBottomNav (~4.5rem tall) plus the device's bottom
// safe-area inset, so the button never sits on top of the nav bar.
const FAB_BOTTOM = "calc(6rem + env(safe-area-inset-bottom, 0px))";
const FAB_START = "calc(1rem + env(safe-area-inset-left, 0px))";

interface QuickAction {
  id: "contribute" | "join" | "send" | "scan";
  label: string;
  icon: LucideIcon;
  href?: string;
}

const QUICK_ACTIONS: QuickAction[] = [
  { id: "contribute", label: "Contribute", icon: HandCoins, href: "/dashboard/circles?tab=my" },
  { id: "join", label: "Join circle", icon: UserPlus, href: "/dashboard/circles?tab=discover" },
  { id: "send", label: "Send", icon: Send, href: "/dashboard/wallet?action=send" },
  { id: "scan", label: "Scan QR", icon: QrCode },
];

// Minimal typing for the Barcode Detection API (not yet in lib.dom).
interface DetectedBarcode {
  rawValue: string;
}
interface BarcodeDetectorLike {
  detect(source: CanvasImageSource): Promise<DetectedBarcode[]>;
}
type BarcodeDetectorCtor = new (options?: { formats?: string[] }) => BarcodeDetectorLike;

function getBarcodeDetector(): BarcodeDetectorCtor | null {
  if (typeof window === "undefined") return null;
  return (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector ?? null;
}

/** Maps a scanned QR value to an in-app destination, or null if unsupported. */
function resolveScannedValue(value: string): string | null {
  const trimmed = value.trim();
  // Wallet addresses, optionally with a payment URI scheme ("ethereum:0x…").
  const address = trimmed.replace(/^[a-z]+:/i, "").split(/[?@]/)[0];
  if (isValidAddressFormat(address)) {
    return `/dashboard/wallet?action=send&to=${encodeURIComponent(address)}`;
  }
  // Same-origin links, e.g. circle invites or circle pages.
  try {
    const url = new URL(trimmed, window.location.origin);
    if (url.origin === window.location.origin) return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    // not a URL
  }
  return null;
}

function QrScanner({ onResult, onClose }: { onResult: (href: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(() =>
    getBarcodeDetector() ? null : "QR scanning isn't supported in this browser."
  );

  useFocusTrap(dialogRef, true, onClose);

  useEffect(() => {
    const Detector = getBarcodeDetector();
    if (!Detector || !navigator.mediaDevices?.getUserMedia) return;
    let stream: MediaStream | null = null;
    let frame = 0;
    let cancelled = false;
    const detector = new Detector({ formats: ["qr_code"] });

    const scan = async () => {
      if (cancelled || !videoRef.current) return;
      try {
        const codes = await detector.detect(videoRef.current);
        const value = codes[0]?.rawValue;
        if (value) {
          const href = resolveScannedValue(value);
          if (href) {
            onResult(href);
            return;
          }
          setError("That QR code isn't an Ahjoor link or wallet address.");
        }
      } catch {
        // frame not ready yet — keep scanning
      }
      frame = window.setTimeout(scan, 300);
    };

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .then((media) => {
        if (cancelled) {
          media.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = media;
        if (videoRef.current) {
          videoRef.current.srcObject = media;
          void videoRef.current.play().catch(() => undefined);
        }
        scan();
      })
      .catch(() => setError("Camera access was denied or is unavailable."));

    return () => {
      cancelled = true;
      window.clearTimeout(frame);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onResult]);

  return (
    <div className="fixed inset-0 z-200 flex items-end justify-center bg-black/70 backdrop-blur-sm px-4 sm:items-center" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="qr-scan-title"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-sm rounded-2xl border border-[var(--ov-14)] bg-[var(--modal)] p-5"
        style={{ marginBottom: "calc(1rem + env(safe-area-inset-bottom, 0px))" }}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="qr-scan-title" className="font-semibold text-[var(--text)]">Scan QR code</h2>
          <button type="button" onClick={onClose} aria-label="Close scanner" className="rounded-lg p-1 text-[var(--muted)] hover:bg-[var(--ov-0a)] hover:text-[var(--text)]">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="aspect-square w-full overflow-hidden rounded-xl bg-black">
          <video ref={videoRef} className="h-full w-full object-cover" muted playsInline aria-label="Camera preview" />
        </div>
        <p className={`mt-3 text-xs ${error ? "text-[var(--status-missed)]" : "text-[var(--muted)]"}`} role="status" aria-live="polite">
          {error ?? "Point your camera at a circle invite or wallet address QR code."}
        </p>
      </div>
    </div>
  );
}

/**
 * Floating quick-actions button for the mobile dashboard (#416). Hidden on
 * desktop (md+), positioned above the bottom navigation and safe-area inset.
 */
export default function MobileQuickActions() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => setOpen(false), []);
  useFocusTrap(menuRef, open, close);

  const handleScanResult = useCallback(
    (href: string) => {
      setScanning(false);
      router.push(href);
    },
    [router]
  );

  function handleAction(action: QuickAction) {
    setOpen(false);
    if (action.id === "scan") {
      setScanning(true);
      return;
    }
    if (action.href) router.push(action.href);
  }

  return (
    <div className="md:hidden print:hidden">
      {open && <div className="fixed inset-0 z-40 bg-black/40" onClick={close} aria-hidden="true" />}

      <div ref={menuRef} className="fixed z-40 flex flex-col items-start gap-3" style={{ bottom: FAB_BOTTOM, insetInlineStart: FAB_START }}>
        {open && (
          <ul id="mobile-quick-actions" aria-label="Quick actions" className="flex flex-col items-start gap-2">
            {QUICK_ACTIONS.map((action) => {
              const Icon = action.icon;
              return (
                <li key={action.id}>
                  <button
                    type="button"
                    onClick={() => handleAction(action)}
                    className="inline-flex items-center gap-3 rounded-full border border-[var(--ov-14)] bg-[var(--modal)] py-2 pe-4 ps-2 text-sm font-medium text-[var(--text)] shadow-lg shadow-black/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76]"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--ov-0a)]">
                      <Icon size={16} aria-hidden="true" />
                    </span>
                    {action.label}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="mobile-quick-actions"
          aria-label={open ? "Close quick actions" : "Open quick actions"}
          className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#4B6B76] text-white shadow-lg shadow-black/20 transition-transform hover:bg-[#3D5A64] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]"
        >
          {open ? <X size={22} aria-hidden="true" /> : <Plus size={22} aria-hidden="true" />}
        </button>
      </div>

      {scanning && <QrScanner onResult={handleScanResult} onClose={() => setScanning(false)} />}
    </div>
  );
}

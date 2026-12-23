"use client";

import { useMemo } from "react";
import { identiconDataUri } from "@/lib/identicon";

interface IdenticonProps {
  /** Wallet address / public key the avatar is derived from. */
  address: string;
  /** Rendered size in pixels. */
  size?: number;
  /** Custom avatar URL. When set it is shown instead of the identicon. */
  src?: string | null;
  className?: string;
}

/**
 * Avatar for a wallet. Shows the user's custom avatar when one is provided,
 * otherwise a deterministic identicon generated locally from the address
 * (no network request).
 */
export default function Identicon({ address, size = 32, src, className = "" }: IdenticonProps) {
  const generated = useMemo(() => identiconDataUri(address, size), [address, size]);

  return (
    // eslint-disable-next-line @next/next/no-img-element -- inline data URI / user avatar, nothing for next/image to optimise
    <img
      src={src || generated}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      className={`shrink-0 rounded-full bg-[var(--ov-0a)] ring-1 ring-[var(--ov-10)] ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

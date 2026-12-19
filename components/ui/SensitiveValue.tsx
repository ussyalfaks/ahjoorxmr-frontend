"use client";

import type { ReactNode } from "react";
import { usePrivacy } from "@/contexts/PrivacyContext";

interface SensitiveValueProps {
  children: ReactNode;
  className?: string;
  /** Rendered in place of children while privacy mode is on. */
  mask?: string;
  /** Wrapper element tag; defaults to a span so it can sit inline. */
  as?: "span" | "p" | "div" | "h3";
}

/**
 * Wraps a balance/amount so Privacy Mode can hide it without each call site
 * needing to know about the setting.
 */
export default function SensitiveValue({
  children,
  className,
  mask = "••••••",
  as: Tag = "span",
}: SensitiveValueProps) {
  const { isPrivacyMode } = usePrivacy();

  if (!isPrivacyMode) {
    return <Tag className={className}>{children}</Tag>;
  }

  return (
    <Tag className={className} aria-label="Hidden by Privacy Mode">
      {mask}
    </Tag>
  );
}

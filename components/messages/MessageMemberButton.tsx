"use client";

import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { CURRENT_WALLET } from "@/data/circles";
import { useUserSafety } from "@/hooks/useCircleModeration";
import { useCanMessage } from "@/hooks/useDirectMessages";
import { sameAddress } from "@/lib/directMessages";

interface MessageMemberButtonProps {
  address: string;
  /** Smaller inline variant for table rows. */
  compact?: boolean;
}

/**
 * Starts (or reopens) a direct message with a member. Only rendered when the
 * viewer shares a circle with them and neither has blocked the other.
 */
export default function MessageMemberButton({ address, compact = false }: MessageMemberButtonProps) {
  const { isBlocked } = useUserSafety();
  const isSelf = sameAddress(address, CURRENT_WALLET);
  const blocked = isBlocked(address);
  const eligibility = useCanMessage(CURRENT_WALLET, isSelf || blocked ? null : address);

  if (isSelf || blocked || !eligibility.isSuccess) return null;

  const href = `/dashboard/messages?to=${encodeURIComponent(address)}`;

  if (compact) {
    return (
      <Link
        href={href}
        aria-label={`Message ${address}`}
        title="Send a private message"
        className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-[#4B6B76] hover:bg-[var(--ov-07)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76]"
      >
        <MessageSquare size={14} aria-hidden="true" />
        <span className="hidden sm:inline">Message</span>
      </Link>
    );
  }

  return (
    <Link
      href={href}
      className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#4B6B76] px-4 py-2 text-sm font-medium text-white hover:bg-[#3D5A64] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76]"
    >
      <MessageSquare size={15} aria-hidden="true" />
      Message
    </Link>
  );
}
